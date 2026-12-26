import { useEffect, useRef, useState, type FormEvent } from "react";
import { Outlet } from "react-router-dom";
import { isLocalTestingPreview, testingAuth } from "@/lib/testingBackend";

type Access = "checking" | "allowed" | "login";

export default function AdminTestingGate() {
  return isLocalTestingPreview ? <Outlet /> : <AdminSignInGate />;
}

function AdminSignInGate() {
  const [access, setAccess] = useState<Access>("checking");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const revision = useRef(0);

  async function verify(token?: string) {
    const current = ++revision.current;
    setAccess("checking");
    if (!token) { setAccess("login"); return; }
    try {
      const response = await fetch("/api/testing-page-access", {
        headers: { Authorization: "Bearer " + token }, cache: "no-store",
      });
      if (current !== revision.current) return;
      if (response.ok) { setError(""); setAccess("allowed"); }
      else {
        setError(response.status === 403 ? "An admin account is required for these pages." : "Please sign in again.");
        setAccess("login");
      }
    } catch {
      if (current === revision.current) {
        setError("Admin access could not be verified. Please try again.");
        setAccess("login");
      }
    }
  }

  useEffect(() => {
    let active = true;
    try {
      const auth = testingAuth().auth;
      const { data: listener } = auth.onAuthStateChange((_event, session) => {
        if (active) void verify(session?.access_token);
      });
      void auth.getSession().then(({ data }) => {
        if (active) void verify(data.session?.access_token);
      }).catch(() => { if (active) setAccess("login"); });
      return () => { active = false; revision.current++; listener.subscription.unsubscribe(); };
    } catch {
      setError("Sign-in is currently unavailable.");
      setAccess("login");
    }
    return () => { active = false; revision.current++; };
  }, []);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const { data, error: authError } = await testingAuth().auth.signInWithPassword({ email: email.trim(), password });
      if (authError || !data.session) throw new Error("Incorrect email or password.");
      setPassword("");
      await verify(data.session.access_token);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed.");
      setAccess("login");
    } finally { setBusy(false); }
  }

  if (access === "allowed") return <Outlet />;
  return <main className="flex min-h-dvh items-center justify-center bg-[#101111] px-5 text-white">
    {access === "checking" ? <p role="status">Checking admin access…</p> :
      <form onSubmit={login} className="w-full max-w-sm space-y-4 rounded-lg border border-white/15 bg-[#191a1a] p-6">
        <h1 className="text-2xl font-semibold">Admin sign in</h1>
        <p className="text-sm text-neutral-400">Sign in to view the testing pages.</p>
        <label className="block text-sm">Email
          <input required type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)}
            className="mt-1 w-full rounded border border-white/25 bg-transparent px-3 py-2" />
        </label>
        <label className="block text-sm">Password
          <input required type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}
            className="mt-1 w-full rounded border border-white/25 bg-transparent px-3 py-2" />
        </label>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <button disabled={busy} className="w-full rounded bg-white px-4 py-2 font-semibold text-black disabled:opacity-50">{busy ? "Signing in…" : "Sign in"}</button>
      </form>}
  </main>;
}

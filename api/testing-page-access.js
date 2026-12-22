// server/testingWorkspaceAuth.ts
import { createClient } from "@supabase/supabase-js";
function serverSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase server configuration");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
async function workspaceIdentity(req) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const { data, error } = await serverSupabase().auth.getUser(token);
  if (error || !data.user) return null;
  const role = data.user.app_metadata?.workspace_role;
  if (role === "admin") return { role: "admin", id: data.user.id };
  if (role === "employee") {
    return {
      role: "employee",
      id: data.user.id,
      email: data.user.email ?? "",
      name: String(data.user.app_metadata?.employee_name ?? data.user.user_metadata?.full_name ?? "Employee"),
      legacyHaris: data.user.app_metadata?.employee_name === "Haris"
    };
  }
  return null;
}

// server/entries/testing-page-access.ts
async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  try {
    const identity = await workspaceIdentity(req);
    if (!identity) return res.status(401).json({ error: "Please sign in as an admin." });
    if (identity.role !== "admin") return res.status(403).json({ error: "Admin access is required." });
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(503).json({ error: "Admin access could not be verified." });
  }
}
export {
  handler as default
};

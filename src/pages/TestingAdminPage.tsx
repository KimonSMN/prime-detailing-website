import StudioManager from "@/components/testing-admin/StudioManager";
import { useEffect, useRef, useState } from "react";
import { testingAuth, workspaceRequest } from "@/lib/testingBackend";
import { type AdminData, type ChangeCoating, type ChangeCoatingPreset, type QuickCompletedEntry, type BookingVisibilityAction, type ClientArchiveAction } from "@/lib/testingAdminData";
import { type EmployeeData, type EmployeeProfile } from "@/lib/testingEmployeeData";
import { BarChart3, CalendarDays, Layers, LogOut, PlusCircle, ShieldCheck, Users, UserRoundCog } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { loadAdminData, saveAdminData } from "@/lib/testingAdminData";
import { AdminBookingFlow } from "@/components/testing-admin/AdminBookingFlow";
import { BookingsView, CatalogView, ClientsView, Dashboard } from "@/components/testing-admin/AdminViews";
import { control, Field, panel, primary } from "@/components/testing-admin/AdminUI";
import EmployeeWorkspace from "@/components/testing-admin/EmployeeWorkspace";
import DayBlocksView from "@/components/testing-admin/DayBlocksView";
import EmployeeManagement from "@/components/testing-admin/EmployeeManagement";
import { verifyHarisPassword } from "@/lib/testingEmployeeData";
import { type ClientReviewAction } from "@/components/testing-admin/ClientReviewQueue";
import type { VehicleDelete, VehicleMerge } from "@/lib/vehicleNames";
import type { MergeClients } from "@/lib/clientMerge";
import { CoatingsView } from "@/components/testing-admin/VehicleCoatings";
import { coatedVehicles, localCoatingChange, nextCoatingAction } from "@/lib/vehicleCoatings";
import { useCoatingToday } from "@/components/testing-admin/useCoatingToday";
import { addDays, format, parseISO } from "date-fns";
import { MobileNavigation } from "@/components/testing-admin/MobileNavigation";

type Section = "dashboard" | "bookings" | "clients" | "coatings" | "catalog" | "blocks" | "new" | "employees";
const navigation = [
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "bookings", label: "Bookings & Revenue Hub", icon: CalendarDays },
  { id: "clients", label: "Clients", icon: Users },
  { id: "employees", label: "Employees", icon: UserRoundCog },
  { id: "coatings", label: "Coating Maintenance", icon: ShieldCheck },
  { id: "catalog", label: "Services & Pricing", icon: Layers },
  { id: "blocks", label: "Blocked Dates", icon: CalendarDays },
  { id: "new", label: "New Admin Booking", icon: PlusCircle },
] as const;
const authKey = "prime-testing-admin-session-v1";
type Role = "admin" | "employee";
function getSignedInRole(): Role | null {
  try {
    const stored = sessionStorage.getItem(authKey);
    return stored === "yes" ? "admin" : stored === "employee" ? "employee" : null;
  } catch { return null; }
}

function DemoWorkspace() {
  const [role, setRole] = useState<Role | null>(getSignedInRole);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [section, setSection] = useState<Section>("dashboard");
  const [data, setData] = useState(loadAdminData);
  useEffect(() => { saveAdminData(data); }, [data]);
  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = username.trim().toLowerCase();
    const nextRole: Role | null = name === "admin" && password === "admin" ? "admin" :
      name === "haris" && await verifyHarisPassword(password) ? "employee" : null;
    if (!nextRole) {
      setError("Incorrect username or password.");
      return;
    }
    try { sessionStorage.setItem(authKey, nextRole === "admin" ? "yes" : "employee"); } catch { /* Session storage may be disabled. */ }
    setRole(nextRole); setError(""); setPassword(""); setSection("dashboard");
  }
  function logout() {
    try { sessionStorage.removeItem(authKey); } catch { /* Session storage may be disabled. */ }
    setRole(null); setUsername(""); setPassword(""); setError(""); setSection("dashboard");
  }
  return <div className="testing-workspace min-h-dvh bg-[#111212] text-[#f5f5f5]">
    <Helmet><title>Testing Admin | Prime Detailing</title><meta name="robots" content="noindex, nofollow" /></Helmet>
    {!role ? <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className={panel + " w-full max-w-sm p-7 sm:p-9"}>
        <p className="text-sm text-[#aaa]">Prime Detailing</p>
        <h1 className="mt-2 text-3xl font-semibold">Workspace login</h1>
        <form onSubmit={login} className="mt-7 space-y-4">
          <Field label="Username"><input autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)} className={control} /></Field>
          <Field label="Password"><input autoComplete="current-password" required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={control} /></Field>
          {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
          <button className={primary + " w-full"}>Sign in</button>
        </form>
        <p className="mt-5 text-xs text-[#999]">Testing only · Sign in as an admin or employee.</p>
      </div>
    </main> : <WorkspaceView role={role} data={data} setData={setData} logout={logout} onChangePreset={async action => {
      setData(d => ({ ...d, coatingPresets: action.action === "delete"
        ? (d.coatingPresets ?? []).filter(p => p.id !== action.id)
        : [...(d.coatingPresets ?? []).filter(p => p.id !== action.id),
          { id: action.id, name: action.name, longevityMonths: action.longevityMonths }] }));
    }} />}
  </div>;
}

type DataSetter = React.Dispatch<React.SetStateAction<AdminData>>;
type EmployeeSetter = React.Dispatch<React.SetStateAction<EmployeeData>>;
function WorkspaceView({ refresh, role, data, setData, logout, employee, setEmployee, onChangePassword, profile, onReview, onQuickEntry, onVisibility, onClientArchive, onDeleteCompleted, onMergeClients, onMergeVehicles, onDeleteVehicle, onChangeCoating, onChangePreset }: {
  refresh?: () => void; role: Role; data: AdminData; setData: DataSetter; logout: () => void;
  employee?: EmployeeData; setEmployee?: EmployeeSetter; onChangePassword?: (current: string, next: string) => Promise<boolean>;
  profile?: EmployeeProfile;
  onReview?: (action: ClientReviewAction, source: string, target: string) => Promise<void>;
  onQuickEntry?: (entry: QuickCompletedEntry) => Promise<void>;
  onVisibility?: (action: BookingVisibilityAction) => Promise<void>;
  onClientArchive?: (action: ClientArchiveAction) => Promise<void>;
  onDeleteCompleted?: (id: string) => Promise<void>;
  onMergeVehicles?: VehicleMerge;
  onMergeClients?: MergeClients;
  onDeleteVehicle?: VehicleDelete;
  onChangeCoating?: ChangeCoating;
  onChangePreset: ChangeCoatingPreset;
}) {
  const [section, setSection] = useState<Section>("dashboard");
  const [revenueVisible, setRevenueVisible] = useState(false);
  const [bookingsInitialFilter, setBookingsInitialFilter] = useState<"All" | "Pending">("All");
  const [bookingsScrollToFirstPending, setBookingsScrollToFirstPending] = useState(false);
  const today = useCoatingToday();
  const dueLimit = format(addDays(parseISO(today), 30), "yyyy-MM-dd");
  const coatingDue = coatedVehicles(data.coatings ?? [], today).filter(v => nextCoatingAction(v) && nextCoatingAction(v)! <= dueLimit).length;
  const changeCoating: ChangeCoating = onChangeCoating ?? (async (action) => setData(d => localCoatingChange(d, action)));
  function navigate(next: Section, filter: "All" | "Pending" = "All") {
    if (next === "bookings") {
      setBookingsInitialFilter(filter);
      setBookingsScrollToFirstPending(filter === "Pending");
    }
    setSection(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return role === "employee" ? <EmployeeWorkspace data={data} onLogout={logout} employee={employee} setEmployee={setEmployee} onChangePassword={onChangePassword} profile={profile} /> : <div className="min-h-dvh lg:flex">
      <MobileNavigation items={navigation.map(({ id, label, icon: Icon }) => ({ id, label, icon: <Icon size={18} />, badge: id === "coatings" && coatingDue > 0 ? <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-xs text-black">{coatingDue}</span> : undefined }))} current={section} onNavigate={navigate}
        footer={<button onClick={logout} className="inline-flex min-h-11 items-center gap-2 text-sm text-[#ccc]"><LogOut size={17} /> Sign out</button>} />
      <aside className="hidden border-b border-[#303030] bg-[#111212] p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r lg:p-5">
        <div className="flex items-center justify-between gap-3 lg:block">
          <p className="text-lg font-medium">Prime Detailing</p>
          <button onClick={logout} className="inline-flex items-center gap-2 text-sm text-[#aaa] hover:text-white lg:hidden"><LogOut size={16} /> Sign out</button>
        </div>
        <nav aria-label="Admin navigation" className="mt-10 flex flex-col gap-2">
          {navigation.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => navigate(id)} aria-current={section === id ? "page" : undefined}
            className={"flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-sm transition-colors " + (section === id ? "bg-white font-medium text-[#111]" : "text-[#ddd] hover:bg-[#262626]")}>
            <Icon size={16} className="hidden lg:block" />{label}
            {id === "coatings" && coatingDue > 0 && <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-semibold text-black">{coatingDue}</span>}
          </button>)}
        </nav>
        <div className="mt-auto hidden pt-6 lg:block">
          <p className="mb-3 text-xs text-[#888]">Testing workspace</p>
          <button onClick={logout} className="inline-flex items-center gap-2 text-sm text-[#aaa] hover:text-white"><LogOut size={16} /> Sign out</button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-12 lg:py-8 2xl:px-16">
        {section === "dashboard" && <><Dashboard data={data} onBookings={() => navigate("bookings")}
          onPendingBookings={() => navigate("bookings", "Pending")}
          revenueVisible={revenueVisible} onToggleRevenue={() => setRevenueVisible(visible => !visible)} />
          {coatingDue > 0 && <button onClick={() => navigate("coatings")} className={panel + " mt-6 flex w-full max-w-xl items-center gap-3 p-4 text-left hover:bg-[#262626]"}>
            <ShieldCheck className="text-amber-300" size={22} /><span><span className="block font-semibold">Coating maintenance</span>
              <span className="text-sm text-[#bbb]">{coatingDue} vehicle{coatingDue === 1 ? "" : "s"} with maintenance or reapplication due within 30 days</span></span></button>}
          <button onClick={() => navigate("employees")} className={panel + " mt-5 p-4 text-left text-sm hover:bg-[#262626]"}>Manage employees and time corrections</button></>}
        {section === "bookings" && <BookingsView data={data} setData={setData} onNew={() => navigate("new")} onQuickEntry={onQuickEntry} onVisibility={onVisibility} onDeleteCompleted={onDeleteCompleted} initialFilter={bookingsInitialFilter} scrollToFirstPending={bookingsScrollToFirstPending} />}
        {section === "employees" && <EmployeeManagement connected={Boolean(employee)} legacyEmployee={employee} setLegacyEmployee={setEmployee} />}
        {section === "clients" && <ClientsView data={data} setData={setData} onClientArchive={onClientArchive} onDeleteCompleted={onDeleteCompleted} onMergeClients={onMergeClients} onMergeVehicles={onMergeVehicles} onDeleteVehicle={onDeleteVehicle} onChangeCoating={changeCoating} />}
        {section === "coatings" && <CoatingsView data={data} onChange={changeCoating} onChangePreset={onChangePreset} />}
        {section === "blocks" && <DayBlocksView />}
        {section === "catalog" && (refresh ? <StudioManager refresh={refresh}><CatalogView data={data} setData={setData} onReview={onReview} /></StudioManager> : <CatalogView data={data} setData={setData} onReview={onReview} />)}
        {section === "new" && refresh && <a className="mb-5 inline-block rounded-md border border-neutral-600 px-4 py-2 text-sm" href="/testing-booking">New studio service or quotation request →</a>}
        {section === "new" && <AdminBookingFlow data={data} setData={setData} connected={Boolean(employee)} onDone={() => navigate("bookings")} />}
      </main>
    </div>;
}

type Snapshot = { role: Role; data: AdminData; employee: EmployeeData; profile?: EmployeeProfile };
type Change = { kind: "client" | "booking" | "catalog"; op: "create" | "update" | "delete"; id: string; value: unknown };
function changesBetween(before: AdminData, after: AdminData): Change[] {
  const changes: Change[] = [];
  for (const [key, kind] of [["clients", "client"], ["catalog", "catalog"], ["bookings", "booking"]] as const) {
    const old = new Map<string, unknown>(before[key].map((item) => [item.id, item] as const));
    for (const item of after[key]) {
      const prior = old.get(item.id);
      if (key === "clients" && "deleted" in item && item.deleted && !(prior as { deleted?: boolean } | undefined)?.deleted) {
        changes.push({ kind, op: "delete", id: item.id, value: prior ?? item });
        old.delete(item.id);
        continue;
      }
      if (!prior || JSON.stringify(prior) !== JSON.stringify(item)) changes.push({ kind, op: prior ? "update" : "create", id: item.id, value: item });
      old.delete(item.id);
    }
    for (const [id, value] of old) changes.unshift({ kind, op: "delete", id, value });
  }
  return changes;
}
function ConnectedWorkspace() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const current = useRef<Snapshot | null>(null);
  const revision = useRef(0);
  const busy = useRef(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  function accept(value: Snapshot | null) { current.current = value; setSnapshot(value); }
  async function load() {
    const value = await workspaceRequest<Snapshot>();
    accept(value);
  }
  useEffect(() => {
    let active = true;
    async function initialize() {
      try {
        const { data } = await testingAuth().auth.getSession();
        if (data.session) {
          const value = await workspaceRequest<Snapshot>();
          if (active) accept(value);
        }
      } catch (e) { if (active) setError(e instanceof Error ? e.message : "Could not load workspace."); }
      finally { if (active) setLoading(false); }
    }
    void initialize();
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!snapshot?.role) return;
    let active = true;
    async function refresh() {
      if (busy.current) return;
      const version = revision.current;
      try {
        const value = await workspaceRequest<Snapshot>();
        if (active && !busy.current && revision.current === version) accept(value);
      } catch (e) {
        if (active && e instanceof Error && e.message.includes("employee workspace is inactive")) {
          await testingAuth().auth.signOut();
          accept(null); setError(e.message);
        }
      }
    }
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => { active = false; window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [snapshot?.role]);
  async function login(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setLoading(true); setError("");
    try {
      const loginName = email.trim();
      const authEmail = loginName.toLowerCase() === "employee01" ? "employee01@staff.prime-detailing.invalid" : loginName;
      const { error: authError } = await testingAuth().auth.signInWithPassword({ email: authEmail, password });
      if (authError) throw new Error("Incorrect email or password.");
      try { await load(); } catch (e) { await testingAuth().auth.signOut(); throw e; }
      setPassword("");
    } catch (e) { setError(e instanceof Error ? e.message : "Sign-in failed."); }
    finally { setLoading(false); }
  }
  function logout() {
    void testingAuth().auth.signOut();
    accept(null); setPassword(""); setEmail(""); setError("");
  }
  async function persist(body: unknown, next: Snapshot, previous: Snapshot) {
    busy.current = true; revision.current++; setSaving(true); setError(""); accept(next);
    try {
      const result = await workspaceRequest<{ emailSent?: boolean }>(body);
      if (typeof body === "object" && body !== null && "employee" in body) await load();
      if (result.emailSent === false) setError("Changes were saved, but confirmation emails could not be sent. Check the email configuration.");
      if (typeof body === "object" && body !== null && "changes" in body &&
        (body.changes as Change[]).some((c) => c.kind === "client" ||
          (c.kind === "booking" && !!(c.value as { coatingTypesToLog?: string[] })?.coatingTypesToLog?.length))) {
        try { await load(); } catch { setError("Changes were saved. Refresh the workspace to see the latest client details."); }
      }
    }
    catch (e) {
      accept(previous);
      setError(e instanceof Error ? e.message : "Could not save changes.");
      try { await load(); } catch { setError("Save failed and the workspace could not be refreshed. Sign out and back in."); }
    } finally { busy.current = false; setSaving(false); }
  }
  const setData: DataSetter = (update) => {
    const previous = current.current;
    if (!previous || previous.role !== "admin" || busy.current) return;
    const data = typeof update === "function" ? update(previous.data) : update;
    const changes = changesBetween(previous.data, data);
    if (changes.length) void persist({ changes }, { ...previous, data }, previous);
  };
  const setEmployee: EmployeeSetter = (update) => {
    const previous = current.current;
    if (!previous || busy.current) return;
    const employee = typeof update === "function" ? update(previous.employee) : update;
    void persist({ employee, previousEmployee: previous.employee }, { ...previous, employee }, previous);
  };
  async function reviewClient(action: ClientReviewAction, source: string, target: string) {
    if (busy.current) throw new Error("Please wait for the current save to finish.");
    busy.current = true; revision.current++; setSaving(true); setError("");
    try { await workspaceRequest({ review: { action, source, target } }); await load(); }
    finally { busy.current = false; setSaving(false); }
  }
  async function archiveRequest(body: unknown) {
    if (busy.current) throw new Error("Please wait for the current save to finish.");
    busy.current = true; revision.current++; setSaving(true); setError("");
    try { await workspaceRequest(body); await load(); }
    finally { busy.current = false; setSaving(false); }
  }
  async function changePassword(currentPassword: string, next: string) {
    try {
      const auth = testingAuth();
      const { data } = await auth.auth.getUser();
      if (!data.user?.email) return false;
      const { error: signInError } = await auth.auth.signInWithPassword({ email: data.user.email, password: currentPassword });
      if (signInError) return false;
      const { error } = await auth.auth.updateUser({ password: next });
      if (error) throw new Error(error.message);
      return true;
    } catch (e) { throw e instanceof Error ? e : new Error("Could not change your password."); }
  }
  return <div className="testing-workspace min-h-dvh bg-[#111212] text-[#f5f5f5]">
    <Helmet><title>Testing Admin | Prime Detailing</title><meta name="robots" content="noindex,nofollow" /></Helmet>
    {snapshot ? <>
      {error && <div role="alert" className="flex items-center justify-between bg-red-950 px-5 py-3 text-sm text-red-200">{error}<button onClick={() => setError("")}>Dismiss</button></div>}
      {saving && <div role="status" className="fixed right-4 top-4 z-[100] bg-[#333] px-4 py-2 text-sm">Saving…</div>}
      <div aria-busy={saving} className={saving ? "pointer-events-none select-none" : ""}><WorkspaceView refresh={() => {void load().catch(e => setError(e.message));}} role={snapshot.role} data={snapshot.data} setData={setData} logout={logout} onReview={reviewClient}
        onQuickEntry={(quickEntry) => archiveRequest({ quickEntry })} onVisibility={(visibility) => archiveRequest({ visibility })}
        onClientArchive={(clientArchive) => archiveRequest({ clientArchive })} onDeleteCompleted={(deleteCompleted) => archiveRequest({ deleteCompleted })}
        onMergeClients={(mergeClients) => archiveRequest({ mergeClients })}
        onMergeVehicles={(clientId, vehicleIds, name) => archiveRequest({ mergeVehicles: { clientId, vehicleIds, name } })}
        onDeleteVehicle={(clientId, vehicleId) => archiveRequest({ deleteVehicle: { clientId, vehicleId } })}
        onChangeCoating={(coating) => archiveRequest({ coating })}
        onChangePreset={(coatingPreset) => archiveRequest({ coatingPreset })}
        employee={snapshot.employee} setEmployee={setEmployee} onChangePassword={changePassword} profile={snapshot.profile} /></div>
    </> : <main className="flex min-h-dvh items-center justify-center px-5 py-10"><div className={panel + " w-full max-w-sm p-7 sm:p-9"}>
      <p className="text-sm text-[#aaa]">Prime Detailing</p><h1 className="mt-2 text-3xl font-semibold">Workspace login</h1>
      <form onSubmit={login} className="mt-7 space-y-4">
        <Field label="Email or username"><input type="text" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} className={control} /></Field>
        <Field label="Password"><input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={control} /></Field>
        {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
        <button disabled={loading} className={primary + " w-full"}>{loading ? "Loading…" : "Sign in"}</button>
      </form>
    </div></main>}
  </div>;
}
export default function TestingAdminPage() {
  return <ConnectedWorkspace />;
}

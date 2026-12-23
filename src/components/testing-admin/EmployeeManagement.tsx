import { useEffect, useRef, useState } from "react";
import { format, parseISO } from "date-fns";
import { adminTestingRequest, workspaceRequest } from "@/lib/testingBackend";
import { makeId } from "@/lib/testingAdminData";
import { defaultEmployeeProfile, loadEmployeeData, saveEmployeeData, skillOptions, weekDays, employeeDate, clockLabel, durationLabel, durationMinutes,
  type EmployeeData, type EmployeeProfile } from "@/lib/testingEmployeeData";
import { control, Empty, Field, heading, Modal, panel, primary, secondary } from "./AdminUI";
import { employeeTitles, hasApprovedSkill, missingTitleSkills, unassignedTitle, validTitleUpdate } from "@/lib/employeeTitles";
import { LockKeyhole, Check } from "lucide-react";

type Record = { profile: EmployeeProfile; employee: EmployeeData };
type ManagementAction =
  | { action: "create"; name: string; title: string; email: string; password: string }
  | { action: "profile"; id: string; previous: EmployeeProfile; profile: EmployeeProfile }
  | { action: "correction"; id: string; requestId: string; status: "Approved" | "Rejected" };

function ProfileEditor({ profile, onClose, onSave }: {
  profile: EmployeeProfile; onClose: () => void; onSave: (profile: EmployeeProfile) => Promise<void>;
}) {
  const [draft, setDraft] = useState(profile);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const patch = (value: Partial<EmployeeProfile>) => setDraft(p => ({ ...p, ...value }));
  const skills = [...skillOptions, ...draft.skills, ...draft.skillRequests].filter((skill, i, all) =>
    all.findIndex(s => s.trim().toLowerCase() === skill.trim().toLowerCase()) === i);
  const legacyTitle = profile.title !== unassignedTitle && missingTitleSkills(profile.title, draft.skills) === null;
  return <Modal title="Manage employee" onClose={onClose}><form className="space-y-5" onSubmit={async e => {
    e.preventDefault();
    if (draft.endTime <= draft.startTime) { setError("End time must be after start time."); return; }
    if (!validTitleUpdate(profile.title, draft.title, draft.skills)) { setError("Choose an unlocked title or Unassigned."); return; }
    setBusy(true); setError("");
    try { await onSave(draft); onClose(); } catch (e) { setError(e instanceof Error ? e.message : "Could not save employee."); }
    finally { setBusy(false); }
  }}>
    <Field label="Name"><input className={control} required maxLength={100} value={draft.name} onChange={e => patch({ name: e.target.value })} /></Field>
    <p className="break-all text-sm text-[#aaa]">{profile.email}</p>
    <Field label="Account status"><select className={control} value={draft.status} onChange={e => patch({ status: e.target.value as EmployeeProfile["status"] })}>
      <option>Active</option><option>Inactive</option>
    </select></Field>
    <fieldset><legend className="mb-2 font-semibold">Work schedule</legend>
      <p className="mb-3 text-sm text-[#aaa]">{draft.workDays.length} days per week</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{weekDays.map((day, i) => <label key={day} className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={draft.workDays.includes(i)} onChange={e => patch({ workDays: e.target.checked
          ? [...draft.workDays, i].sort((a,b) => a-b) : draft.workDays.filter(d => d !== i) })} />{day}
      </label>)}</div>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Field label="Start time"><input type="time" required className={control} value={draft.startTime} onChange={e => patch({ startTime: e.target.value })} /></Field>
        <Field label="End time"><input type="time" required className={control} value={draft.endTime} onChange={e => patch({ endTime: e.target.value })} /></Field>
      </div>
    </fieldset>
    {draft.skillRequests.length > 0 && <fieldset><legend className="mb-2 font-semibold">Skill requests</legend>
      {draft.skillRequests.map(skill => <div key={skill} className="mb-2 flex flex-wrap items-center gap-2 rounded-md border border-[#393939] p-3 text-sm">
        <span className="flex-1">{skill}</span>
        <button type="button" className={secondary} onClick={() => patch({ skills: [...new Set([...draft.skills, skill])], skillRequests: draft.skillRequests.filter(s => s !== skill) })}>Approve</button>
        <button type="button" className={secondary} onClick={() => patch({ skillRequests: draft.skillRequests.filter(s => s !== skill) })}>Reject</button>
      </div>)}
    </fieldset>}
    <fieldset><legend className="mb-2 font-semibold">Approved skills</legend>
      <div className="grid gap-2 sm:grid-cols-2">{skills.map(skill => <label key={skill} className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={hasApprovedSkill(draft.skills, skill)} onChange={e => patch({
          skills: e.target.checked ? [...draft.skills, skill] : draft.skills.filter(s => s.trim().toLowerCase() !== skill.trim().toLowerCase()),
          skillRequests: e.target.checked ? draft.skillRequests.filter(s => s !== skill) : draft.skillRequests,
        })} />{skill}
      </label>)}</div>
    </fieldset>
    <fieldset className="space-y-2"><legend className="mb-2 font-semibold">Job title</legend>
      <p className="text-sm text-[#aaa]">Approve the required skills to unlock each title.</p>
      {!validTitleUpdate(profile.title, draft.title, draft.skills) && <p className="text-sm text-amber-400">
        The selected title needs more approved skills. Approve them or choose another title.
      </p>}
      {[unassignedTitle, ...(legacyTitle ? [profile.title] : [])].map(title => <label key={title} className="flex items-center gap-2 text-sm">
        <input type="radio" name="employee-title" checked={draft.title === title} onChange={() => patch({ title })} />
        {title}{title === profile.title && legacyTitle ? " (existing title)" : ""}
      </label>)}
      {employeeTitles.map(({ title, skills: required }) => {
        const missing = missingTitleSkills(title, draft.skills) ?? [];
        const unlocked = missing.length === 0;
        return <div key={title} className="rounded-md border border-[#393939] p-3">
          <label className={"flex items-start gap-2 text-sm " + (unlocked ? "cursor-pointer text-white" : "text-[#999]")}>
            <input type="radio" name="employee-title" className="mt-1" disabled={!unlocked}
              checked={draft.title === title && unlocked} onChange={() => patch({ title })} />
            <span className="flex-1 font-medium">{title}</span>
            {unlocked ? <Check size={16} className="text-green-400" /> : <LockKeyhole size={16} />}
          </label>
          <details className="mt-2 text-xs text-[#aaa]">
            <summary className="cursor-pointer">{required.length - missing.length}/{required.length} skills approved</summary>
            <ul className="mt-2 space-y-1">{required.map(skill => <li key={skill} className={hasApprovedSkill(draft.skills, skill) ? "text-green-400" : "text-[#aaa]"}>
              {hasApprovedSkill(draft.skills, skill) ? "✓ " : "○ "}{skill}
            </li>)}</ul>
          </details>
        </div>;
      })}
    </fieldset>
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    <button className={primary} disabled={busy}>Save employee</button>
  </form></Modal>;
}

function CreateEmployee({ onClose, onCreate }: { onClose: () => void; onCreate: (action: Extract<ManagementAction, { action: "create" }>) => Promise<void> }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return <Modal title="Add employee" onClose={onClose}><form className="space-y-4" onSubmit={async e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try {
      await onCreate({ action: "create", name: String(f.get("name")).trim(), title: unassignedTitle,
        email: String(f.get("email")).trim(), password: String(f.get("password")) });
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not create employee."); }
    finally { setBusy(false); }
  }}>
    <Field label="Name"><input name="name" required maxLength={100} className={control} /></Field>
    <p className="text-sm text-[#aaa]">The title can be assigned after approving the employee’s skills.</p>
    <Field label="Login email"><input name="email" type="email" required autoComplete="off" className={control} /></Field>
    <Field label="Initial password"><input name="password" type="password" minLength={8} maxLength={128} required autoComplete="new-password" className={control} /></Field>
    <p className="text-xs text-[#aaa]">Share the login securely with the employee. They can change the password in My Profile.</p>
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    <button className={primary} disabled={busy}>Create account</button>
  </form></Modal>;
}

function AttendanceRecords({ employee }: { employee: EmployeeData }) {
  const [limit, setLimit] = useState(20);
  const entries = [...employee.attendance].sort((a, b) => b.clockIn.localeCompare(a.clockIn));
  return <details className="mt-4 border-t border-[#303030] pt-3">
    <summary className="cursor-pointer text-sm text-[#ccc]">Attendance history</summary>
    {!entries.length ? <p className="mt-3 text-sm text-[#aaa]">No shifts recorded.</p> :
      <div className="mt-3 divide-y divide-[#303030]">{entries.slice(0, limit).map(entry => <div key={entry.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm">
        <span>{employeeDate(entry.clockIn, "dd MMM yyyy")}</span>
        <span className="text-[#aaa]">{clockLabel(entry.clockIn)}–{entry.clockOut ? clockLabel(entry.clockOut) : "Active"}</span>
        <span>{durationLabel(durationMinutes(entry, Date.now()))}</span>
      </div>)}</div>}
    {entries.length > limit && <button className={secondary + " mt-3"} onClick={() => setLimit(n => n + 20)}>Show more</button>}
  </details>;
}

export default function EmployeeManagement({ connected, legacyEmployee, setLegacyEmployee }: {
  connected: boolean; legacyEmployee?: EmployeeData; setLegacyEmployee?: React.Dispatch<React.SetStateAction<EmployeeData>>;
}) {
  const [records, setRecords] = useState<Record[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<EmployeeProfile | null>(null);
  const [creating, setCreating] = useState(false);
  const loadVersion = useRef(0);
  async function load() {
    if (connected) {
      const version = ++loadVersion.current;
      const result = await adminTestingRequest<{ employees: Record[] }>("/api/testing-workspace?view=employees");
      if (version === loadVersion.current) setRecords(result.employees);
    } else {
      let profiles: EmployeeProfile[] = [];
      try { profiles = JSON.parse(sessionStorage.getItem("prime-demo-employee-profiles") ?? "[]"); } catch { /* Start with the demo employee. */ }
      if (!profiles.length) profiles = [{ ...defaultEmployeeProfile("demo", "Haris", ""), skills: skillOptions.slice(0, 3) }];
      setRecords(profiles.map(profile => ({ profile, employee: legacyEmployee ?? loadEmployeeData() })));
    }
  }
  useEffect(() => {
    void load().catch(e => setError(e.message)).finally(() => setLoading(false));
    return () => { loadVersion.current++; };
  }, [connected]);
  useEffect(() => {
    if (!connected || editing || creating || busy) return;
    const refresh = () => { void load().catch(e => setError(e.message)); };
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", refresh); };
  }, [connected, editing, creating, busy]);
  async function act(action: ManagementAction) {
    if (connected) {
      await workspaceRequest({ employeeManagement: action });
      await load();
      return;
    }
    if (action.action === "create") throw new Error("Account creation requires the connected workspace.");
    if (action.action === "profile") {
      const next = records.map(r => r.profile.id === action.id ? { ...r, profile: action.profile } : r);
      sessionStorage.setItem("prime-demo-employee-profiles", JSON.stringify(next.map(r => r.profile)));
      setRecords(next);
    } else {
      const { reviewCorrection } = await import("@/lib/testingEmployeeReview");
      const next = reviewCorrection(legacyEmployee ?? loadEmployeeData(), action.requestId, action.status);
      if (setLegacyEmployee) setLegacyEmployee(next); else saveEmployeeData(next);
      setRecords(r => r.map(item => ({ ...item, employee: next })));
    }
  }
  async function review(id: string, requestId: string, status: "Approved" | "Rejected") {
    setBusy(true); setError("");
    try { await act({ action: "correction", id, requestId, status }); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not review request."); }
    finally { setBusy(false); }
  }
  const pending = records.flatMap(r => r.employee.corrections.filter(c => !c.status).map(c => ({ profile: r.profile, request: c })));
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className={heading}>Employees</h1>
      {connected && <button className={primary} onClick={() => setCreating(true)}>+ Add employee</button>}
    </div>
    <p className="mt-2 text-sm text-[#aaa]">Manage accounts, work schedules, skills and time corrections.</p>
    {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
    <section className={panel + " mt-6 p-4 sm:p-5"}>
      <h2 className="font-semibold">Time correction requests</h2>
      {loading ? <p className="mt-3 text-sm text-[#aaa]">Loading…</p> : !pending.length ? <Empty>No pending time corrections.</Empty> :
        <div className="mt-3 divide-y divide-[#333]">{pending.map(({ profile, request }) => <article key={profile.id + request.id} className="py-4">
          <p className="font-medium">{profile.name} · {format(parseISO(request.date), "dd MMM yyyy")}</p>
          <p className="mt-1 text-sm text-[#ccc]">{request.clockIn}–{request.clockOut}</p>
          <p className="mt-1 break-words text-sm text-[#aaa]">{request.reason}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button disabled={busy} className={primary} onClick={() => void review(profile.id, request.id, "Approved")}>Approve</button>
            <button disabled={busy} className={secondary} onClick={() => void review(profile.id, request.id, "Rejected")}>Reject</button>
          </div>
        </article>)}</div>}
    </section>
    <section className="mt-6"><h2 className="mb-3 font-semibold">Employee accounts</h2>
      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{records.map(({ profile, employee }) => <article key={profile.id} className={panel + " p-4 sm:p-5"}>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div><h3 className="break-words text-lg font-semibold">{profile.name}</h3><p className="text-sm text-[#aaa]">{profile.title}</p></div>
          <span className={profile.status === "Active" ? "text-sm text-green-400" : "text-sm text-[#aaa]"}>{profile.status}</span>
        </div>
        <p className="mt-3 break-all text-sm text-[#aaa]">{profile.email || "No email recorded"}</p>
        <p className="mt-3 text-sm">{profile.workDays.length} days / week · {profile.startTime}–{profile.endTime}</p>
        <p className="mt-1 text-sm text-[#aaa]">{profile.workDays.map(d => weekDays[d]?.slice(0, 3)).join(", ") || "No work days"}</p>
        <p className="mt-3 text-sm text-[#aaa]">{profile.skills.length} approved skills{profile.skillRequests.length ? ` · ${profile.skillRequests.length} awaiting approval` : ""}</p>
        <p className="mt-1 text-sm text-[#aaa]">{employee.attendance.some(a => !a.clockOut) ? "Clocked in" : "Clocked out"}</p>
        <button className={secondary + " mt-4"} onClick={() => setEditing(profile)}>Manage employee</button>
        <AttendanceRecords employee={employee} />
      </article>)}</div>
      {!loading && !records.length && <Empty>No employee accounts found.</Empty>}
    </section>
    {editing && <ProfileEditor profile={editing} onClose={() => setEditing(null)} onSave={profile => act({ action: "profile", id: editing.id, previous: editing, profile })} />}
    {creating && <CreateEmployee onClose={() => setCreating(false)} onCreate={act} />}
  </>;
}

import { useEffect, useState } from "react";
import { addDays, format, isSameMonth, parseISO, startOfWeek } from "date-fns";
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, UserRound } from "lucide-react";
import { type AdminData, type AdminBooking, type WorkStatus, dateKey, makeId, todayKey } from "@/lib/testingAdminData";
import { type EmployeeData, changeHarisPassword, clockLabel, durationLabel, durationMinutes, loadEmployeeData, saveEmployeeData } from "@/lib/testingEmployeeData";
import { control, Empty, Field, heading, Modal, panel, primary, secondary } from "./AdminUI";
import { MobileNavigation } from "./MobileNavigation";

type EmployeeSection = "dashboard" | "schedule" | "attendance" | "profile";
const nav = [
  { id: "dashboard", label: "Dashboard" },
  { id: "schedule", label: "Schedule" },
  { id: "attendance", label: "Time & Attendance" },
] as const;
const workStatus = (b: AdminBooking): WorkStatus => b.status === "Completed" ? "Completed" : b.workStatus ?? "Scheduled";
const vehicle = (data: AdminData, b: AdminBooking) => data.clients.find((c) => c.id === b.clientId)?.vehicle || "Vehicle not set";
const timeText = (date: Date) => format(date, "HH:mm:ss");
const statusColor = (status: WorkStatus) => status === "Completed" ? "text-green-400" : status === "In progress" ? "text-amber-400" : "text-[#aaa]";

function Metric({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return <div className={panel + " p-4 sm:p-5"}>
    <p className="text-xs uppercase text-[#aaa]">{label}</p>
    <p className="mt-2 text-2xl font-semibold">{value}</p>
    {note && <p className="mt-1 text-xs text-[#999]">{note}</p>}
  </div>;
}

function ShiftCard({ active, now, onToggle, compact = false }: { active: EmployeeData["attendance"][number] | undefined; now: number; onToggle: () => void; compact?: boolean }) {
  const seconds = active ? Math.max(0, Math.floor((now - new Date(active.clockIn).getTime()) / 1000)) : 0;
  const timer = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
  return <section className={panel + " flex flex-wrap items-center justify-between gap-4 p-5"}>
    <div>
      <h2 className={compact ? "text-sm uppercase text-[#aaa]" : "font-semibold"}>Current shift</h2>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        {compact && <span className="text-3xl font-semibold tabular-nums">{timer}</span>}
        <p className={active ? "text-sm text-green-400" : "text-sm text-[#aaa]"}>{active ? "Clocked in at " + clockLabel(active.clockIn) + (compact ? "" : " · " + timer + " elapsed") : "Clocked out"}</p>
      </div>
    </div>
    <button onClick={onToggle} className={primary}>{active ? "Clock out" : "Clock in"}</button>
  </section>;
}

function ScheduleTable({ data }: { data: AdminData }) {
  const jobs = data.bookings.filter((b) => b.assignedTo && b.date === todayKey() && b.status !== "Pending").sort((a, b) => a.time.localeCompare(b.time));
  return <section className={panel + " mt-5 overflow-hidden p-4 sm:p-5"}>
    <h2 className="mb-3 font-semibold">Today’s studio schedule</h2>
    <div className="divide-y divide-[#303030] sm:hidden">{jobs.map(b => <article key={b.id} className="py-3 text-sm">
      <div className="flex justify-between gap-2"><strong>{vehicle(data, b)}</strong><span>{b.time}</span></div>
      <p className="mt-1 text-[#aaa]">{b.service} · {b.assignedTo === "Haris" ? "You" : b.assignedTo}</p>
      <p className={statusColor(workStatus(b))}>{workStatus(b)}</p>
    </article>)}</div>
    <div className="hidden sm:block"><table className="w-full text-left text-sm">
      <thead><tr className="text-xs uppercase text-[#aaa]">{["Time", "Vehicle", "Service", "Assigned to", "Status"].map((s) => <th key={s} className="pb-2 font-normal">{s}</th>)}</tr></thead>
      <tbody>{jobs.map((b) => <tr key={b.id} className="border-t border-[#303030]">
        <td className="py-3">{b.time}</td><td>{vehicle(data, b)}</td>
        <td>{b.service}</td><td>{b.assignedTo === "Haris" ? "You" : b.assignedTo}</td>
        <td className={statusColor(workStatus(b))}>{workStatus(b)}</td>
      </tr>)}</tbody>
    </table>{!jobs.length && <Empty>No assignments scheduled today.</Empty>}</div>
  </section>;
}

function WeeklySchedule({ data }: { data: AdminData }) {
  const [week, setWeek] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [dayIndex, setDayIndex] = useState(() => Math.min(5, (new Date().getDay() + 6) % 7));
  const days = Array.from({ length: 6 }, (_, i) => addDays(week, i));
  function moveWeek(amount: number) { setWeek(addDays(week, amount)); setDayIndex(0); }
  return <>
    <h1 className={heading}>Schedule</h1>
    <div className="my-4 flex flex-wrap items-center justify-end gap-3">
      <button className={primary} onClick={() => { setWeek(startOfWeek(new Date(), { weekStartsOn: 1 })); setDayIndex(Math.min(5, (new Date().getDay() + 6) % 7)); }}>Today</button>
      <button aria-label="Previous week" className={secondary} onClick={() => moveWeek(-7)}><ChevronLeft size={16} /></button>
      <span className="text-sm">{format(week, "dd MMM")} – {format(addDays(week, 5), "dd MMM yyyy")}</span>
      <button aria-label="Next week" className={secondary} onClick={() => moveWeek(7)}><ChevronRight size={16} /></button>
    </div>
    <section className={panel + " p-4 sm:p-5"}>
      <h2 className="mb-4 font-semibold">Weekly schedule</h2>
      <div className="xl:hidden">
        <div className="grid grid-cols-6 gap-1">{days.map((day, i) => <button key={dateKey(day)} onClick={() => setDayIndex(i)}
          aria-pressed={i === dayIndex} className={`rounded-md px-1 py-2 text-xs ${i === dayIndex ? "bg-white text-black" : "bg-[#292929] text-[#ccc]"}`}>
          <span className="block">{format(day, "EEE")}</span><span className="block">{format(day, "d")}</span>
        </button>)}</div>
        <div className="mt-4 divide-y divide-[#303030]">
          {data.bookings.filter(b => b.assignedTo && b.date === dateKey(days[dayIndex]) && b.status !== "Pending")
            .sort((a, b) => a.time.localeCompare(b.time)).map(b => <article key={b.id} className="py-3 text-sm">
              <div className="flex justify-between gap-2"><strong>{vehicle(data, b)}</strong><span>{b.time}</span></div>
              <p className="mt-1 text-[#aaa]">{b.service} · {b.assignedTo === "Haris" ? "You" : b.assignedTo}</p>
            </article>)}
          {!data.bookings.some(b => b.assignedTo && b.date === dateKey(days[dayIndex]) && b.status !== "Pending") && <Empty>No assignments for this day.</Empty>}
        </div>
      </div>
      <div className="hidden xl:block">
        <div>
          <div className="grid grid-cols-[52px_repeat(6,minmax(0,1fr))] gap-0">
            <div />{days.map((day) => <div key={dateKey(day)} className={"px-2 pb-3 text-xs " + (dateKey(day) === todayKey() ? "text-green-400" : "text-[#ddd]")}>{format(day, "EEE d")}</div>)}
            <div className="relative h-[400px]">
              {[8, 10, 12, 14, 16, 18].map((hour) => <span key={hour} className="absolute text-xs text-[#999]" style={{ top: (hour - 8) * 40 - 7 }}>{String(hour).padStart(2, "0")}:00</span>)}
            </div>
            {days.map((day) => <div key={dateKey(day)} className="relative h-[400px] border-l border-[#303030]">
              {[0, 80, 160, 240, 320, 399].map((top) => <div key={top} className="absolute inset-x-0 border-t border-[#303030]" style={{ top }} />)}
              {data.bookings.filter((b) => b.assignedTo && b.date === dateKey(day) && b.status !== "Pending").map((b) => {
                const [h, m] = b.time.split(":").map(Number);
                const top = Math.max(0, (h - 8) * 40 + m / 60 * 40);
                if (top >= 400) return null;
                const height = Math.min(400 - top, Math.max(34, (b.estimatedMinutes ?? 120) / 60 * 40 - 3));
                return <div key={b.id} className="absolute left-1 right-1 overflow-hidden rounded-md border border-[#393939] bg-[#252525] p-2 text-left" style={{ top, height }}>
                  <span className="block truncate text-xs font-medium">{vehicle(data, b)}</span><span className="mt-1 block truncate text-[11px] text-[#aaa]">{b.service}</span>
                </div>;
              })}
            </div>)}
          </div>
        </div>
      </div>
    </section>
  </>;
}

function CorrectionModal({ onClose, onSave }: { onClose: () => void; onSave: (request: EmployeeData["corrections"][number]) => void }) {
  const [error, setError] = useState("");
  return <Modal title="Request time correction" onClose={onClose}><form className="space-y-4" onSubmit={(event) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    if (String(f.get("out")) <= String(f.get("in"))) { setError("Clock out must be after clock in."); return; }
    onSave({ id: makeId(), date: String(f.get("date")), clockIn: String(f.get("in")), clockOut: String(f.get("out")), reason: String(f.get("reason")).trim() });
  }}>
    <Field label="Date"><input name="date" type="date" required max={todayKey()} defaultValue={todayKey()} className={control} /></Field>
    <div className="grid grid-cols-2 gap-3">
      <Field label="Correct clock in"><input name="in" type="time" required className={control} /></Field>
      <Field label="Correct clock out"><input name="out" type="time" required className={control} /></Field>
    </div>
    <Field label="Reason"><textarea name="reason" required rows={3} className={control} /></Field>
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    <button className={primary}>Submit request</button>
  </form></Modal>;
}

function AttendanceView({ employee, now, active, onToggle, onRequest }: { employee: EmployeeData; now: number; active: EmployeeData["attendance"][number] | undefined; onToggle: () => void; onRequest: () => void }) {
  const monthEntries = employee.attendance.filter((e) => isSameMonth(new Date(e.clockIn), new Date(now)));
  const total = monthEntries.reduce((sum, e) => sum + durationMinutes(e, now), 0);
  const overtime = monthEntries.reduce((sum, e) => sum + Math.max(0, durationMinutes(e, now) - 480), 0);
  const days = new Set(monthEntries.map((e) => dateKey(new Date(e.clockIn)))).size;
  return <>
    <h1 className={heading}>Time &amp; Attendance</h1>
    <div className="my-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Metric label="Hours worked" value={durationLabel(total)} note="This month" />
      <Metric label="Overtime recorded" value={durationLabel(overtime)} note="Above 8 hours per shift" />
      <Metric label="Days attended" value={days} note="This month" />
      <Metric label="Average shift" value={durationLabel(days ? Math.floor(total / days) : 0)} note="This month" />
    </div>
    <ShiftCard active={active} now={now} onToggle={onToggle} />
    <section className={panel + " mt-5 p-4 sm:p-5"}>
      <h2 className="mb-3 font-semibold">Attendance history</h2>
      <div className="divide-y divide-[#303030] sm:hidden">{[...employee.attendance].sort((a, b) => b.clockIn.localeCompare(a.clockIn)).map(e =>
        <article key={e.id} className="py-3 text-sm"><div className="flex justify-between"><strong>{format(new Date(e.clockIn), "dd MMM yyyy")}</strong><span>{durationLabel(durationMinutes(e, now))}</span></div>
          <p className="mt-1 text-[#aaa]">{clockLabel(e.clockIn)} – {e.clockOut ? clockLabel(e.clockOut) : "Active"}</p></article>)}</div>
      <div className="hidden max-h-80 overflow-y-auto sm:block" data-lenis-prevent><table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-[#1b1b1b] text-xs uppercase text-[#999]"><tr>{["Date", "Clock in", "Clock out", "Total", "Status"].map((s) => <th key={s} className="py-2 font-normal">{s}</th>)}</tr></thead>
        <tbody>{[...employee.attendance].sort((a, b) => b.clockIn.localeCompare(a.clockIn)).map((e) => <tr key={e.id} className="border-t border-[#303030]">
          <td className="py-3">{format(new Date(e.clockIn), "dd MMM")}</td><td>{clockLabel(e.clockIn)}</td><td>{e.clockOut ? clockLabel(e.clockOut) : "—"}</td>
          <td>{durationLabel(durationMinutes(e, now))}</td><td className={e.clockOut ? "text-[#999]" : "text-green-400"}>{e.clockOut ? "Recorded" : "Active"}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <button className={primary + " mt-5"} onClick={onRequest}>Request time correction</button>
    {employee.corrections.length > 0 && <section className={panel + " mt-5 p-5"}><h2 className="font-semibold">Correction requests</h2>
      {employee.corrections.map((r) => <p key={r.id} className="mt-3 text-sm text-[#aaa]">{format(parseISO(r.date), "dd MMM yyyy")} · {r.clockIn}–{r.clockOut} · {r.status ?? "Pending approval"}</p>)}
    </section>}
  </>;
}

function PasswordModal({ onClose, onChangePassword }: { onClose: () => void; onChangePassword?: (current: string, next: string) => Promise<boolean> }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return <Modal title="Change password" onClose={onClose}><form className="space-y-4" onSubmit={async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = String(form.get("next"));
    if (next !== String(form.get("confirm"))) { setMessage("New passwords do not match."); return; }
    setBusy(true);
    const changed = await (onChangePassword ?? changeHarisPassword)(String(form.get("current")), next);
    setBusy(false);
    if (changed) onClose(); else setMessage("Current password is incorrect or browser storage is unavailable.");
  }}>
    <Field label="Current password"><input name="current" type="password" autoComplete="current-password" required className={control} /></Field>
    <Field label="New password"><input name="next" type="password" autoComplete="new-password" minLength={6} required className={control} /></Field>
    <Field label="Confirm new password"><input name="confirm" type="password" autoComplete="new-password" required className={control} /></Field>
    {message && <p role="alert" className="text-sm text-red-400">{message}</p>}
    <p className="text-xs text-[#999]">{onChangePassword ? "Changes apply to your account." : "Changes apply to this testing session only."}</p>
    <button disabled={busy} className={primary}>Save password</button>
  </form></Modal>;
}

function ProfileView({ employee, data, now, onPassword, onNotifications }: { employee: EmployeeData; data: AdminData; now: number; onPassword: () => void; onNotifications: () => void }) {
  const minutes = employee.attendance.reduce((sum, e) => sum + durationMinutes(e, now), 0);
  const completed = data.bookings.filter((b) => b.assignedTo === "Haris" && workStatus(b) === "Completed").length;
  return <>
    <h1 className={heading}>My Profile</h1>
    <section className={panel + " mt-6 p-5"}>
      <h2 className="text-2xl font-semibold">Haris</h2>
      <p className="mt-1 text-sm text-[#aaa]">Detailing Technician</p>
      <p className="mt-4 text-sm text-green-400">Active account</p>
    </section>
    <div className="my-5 grid gap-4 sm:grid-cols-3">
      <Metric label="Total hours" value={durationLabel(minutes)} note="Personal record" />
      <Metric label="Completed jobs" value={completed} note="Owner-confirmed" />
      <Metric label="Working schedule" value="40h / week" note="Full-time" />
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      <section className={panel + " p-5"}><h2 className="font-semibold">Approved skills</h2>
        {["Maintenance wash", "Exterior detailing", "Interior detailing"].map((skill) => <p key={skill} className="mt-3 text-sm text-[#ddd]">{skill}</p>)}
      </section>
      <section className={panel + " p-5"}><h2 className="font-semibold">Account settings</h2>
        <button onClick={onPassword} className="mt-3 block text-sm hover:underline">Change password</button>
        <button onClick={onNotifications} className="mt-3 block text-sm hover:underline">Notification preferences</button>
      </section>
    </div>
  </>;
}

export default function EmployeeWorkspace({ data, onLogout, employee: connectedEmployee, setEmployee: connectedSetEmployee, onChangePassword }: {
  data: AdminData; onLogout: () => void; employee?: EmployeeData;
  setEmployee?: React.Dispatch<React.SetStateAction<EmployeeData>>; onChangePassword?: (current: string, next: string) => Promise<boolean>;
}) {
  const [localEmployee, setLocalEmployee] = useState(loadEmployeeData);
  const employee = connectedEmployee ?? localEmployee;
  const setEmployee = connectedSetEmployee ?? setLocalEmployee;
  const [section, setSection] = useState<EmployeeSection>("dashboard");
  const [accountOpen, setAccountOpen] = useState(false);
  const [modal, setModal] = useState<"correction" | "password" | "notifications" | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { if (!connectedEmployee) saveEmployeeData(localEmployee); }, [localEmployee, connectedEmployee]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const active = employee.attendance.find((e) => !e.clockOut);
  const todayJobs = data.bookings.filter((b) => b.assignedTo === "Haris" && b.date === todayKey() && b.status !== "Pending");
  const monthJobs = data.bookings.filter((b) => b.assignedTo === "Haris" && workStatus(b) === "Completed" && isSameMonth(parseISO(b.date), new Date(now)));
  const monthMinutes = employee.attendance.filter((e) => isSameMonth(new Date(e.clockIn), new Date(now))).reduce((sum, e) => sum + durationMinutes(e, now), 0);
  function toggleShift() {
    const timestamp = new Date().toISOString();
    setEmployee((e) => ({ ...e, attendance: active ? e.attendance.map((a) => a.id === active.id ? { ...a, clockOut: timestamp } : a) :
      [{ id: makeId(), clockIn: timestamp, clockOut: null }, ...e.attendance] }));
    setNow(Date.now());
  }
  function navigate(next: EmployeeSection) {
    setSection(next); setAccountOpen(false);
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  return <div className="min-h-dvh bg-[#111212] text-[#f5f5f5] lg:flex">
    <MobileNavigation<EmployeeSection> items={[...nav, { id: "profile", label: "Profile" }]} current={section} onNavigate={navigate}
      footer={<button onClick={onLogout} className="inline-flex min-h-11 items-center gap-2 text-sm text-[#ccc]"><LogOut size={17} /> Log out</button>} />
    <aside className="hidden border-b border-[#303030] bg-[#111212] p-4 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-60 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r lg:p-5">
      <p className="text-lg font-medium">Prime Detailing</p>
      <p className="mt-3 hidden text-[10px] uppercase text-[#888] lg:block">Employee workspace</p>
      <nav aria-label="Employee navigation" className="mt-3 flex flex-col gap-2">
        {nav.map(({ id, label }) => <button key={id} onClick={() => navigate(id)} aria-current={section === id ? "page" : undefined}
          className={"flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-left text-sm " + (section === id ? "bg-white font-medium text-[#111]" : "text-[#ddd] hover:bg-[#262626]")}>
          {label}
        </button>)}
      </nav>
      <div className="relative mt-4 lg:mt-auto">
        {accountOpen && <div className={panel + " mb-2 space-y-1 p-2"}>
          <p className="px-2 py-1 text-xs uppercase text-[#999]">Account</p>
          <button onClick={() => navigate("profile")} className={"flex w-full items-center gap-2 rounded px-2 py-2 text-left text-sm " + (section === "profile" ? "bg-white text-black" : "hover:bg-[#303030]")}><UserRound size={15} /> View profile</button>
          <button onClick={onLogout} className="flex w-full items-center gap-2 px-2 py-2 text-left text-sm text-red-400"><LogOut size={15} /> Log out</button>
        </div>}
        <button onClick={() => setAccountOpen(!accountOpen)} aria-expanded={accountOpen} className={(accountOpen ? panel + " p-2" : "p-1") + " flex w-full items-center gap-2 text-left"}>
          <span className="flex size-8 items-center justify-center rounded-full bg-[#b94343] text-xs font-semibold">HS</span>
          <span className="flex-1"><span className="block text-sm">Haris</span><span className="block text-xs text-[#aaa]">Detailing Technician</span></span>
          <ChevronDown size={16} className={accountOpen ? "rotate-180" : ""} />
        </button>
      </div>
    </aside>
    <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-12 lg:py-8 2xl:px-16">
      {section === "dashboard" && <>
        <h1 className={heading}>Dashboard</h1>
        <div className="my-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Metric label="Today’s assignments" value={todayJobs.length} />
          <Metric label="Completed today" value={todayJobs.filter((b) => workStatus(b) === "Completed").length} />
          <Metric label="Attendance this month" value={durationLabel(monthMinutes)} />
          <Metric label="Jobs completed this month" value={monthJobs.length} />
        </div>
        <ShiftCard active={active} now={now} onToggle={toggleShift} compact />
        <ScheduleTable data={data} />
        <section className={panel + " mt-5 p-5"}><h2 className="font-semibold">Studio announcements</h2>
          <p className="mt-3 text-sm text-[#aaa]">Clean and organize polishing equipment before closing.</p>
        </section>
      </>}
      {section === "schedule" && <WeeklySchedule data={data} />}
      {section === "attendance" && <AttendanceView employee={employee} now={now} active={active} onToggle={toggleShift} onRequest={() => setModal("correction")} />}
      {section === "profile" && <ProfileView employee={employee} data={data} now={now} onPassword={() => setModal("password")} onNotifications={() => setModal("notifications")} />}
    </main>
    {modal === "correction" && <CorrectionModal onClose={() => setModal(null)} onSave={(request) => { setEmployee((e) => ({ ...e, corrections: [request, ...e.corrections] })); setModal(null); }} />}
    {modal === "password" && <PasswordModal onClose={() => setModal(null)} onChangePassword={onChangePassword} />}
    {modal === "notifications" && <Modal title="Notification preferences" onClose={() => setModal(null)}>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={employee.notifications} onChange={(e) => setEmployee({ ...employee, notifications: e.target.checked })} /> Enable assignment notifications</label>
      <p className="mt-3 text-xs text-[#999]">{connectedEmployee ? "Preference saved to your workspace account." : "Preference saved for this demo session. No notifications are sent."}</p>
      <button onClick={() => setModal(null)} className={primary + " mt-5"}>Done</button>
    </Modal>}
  </div>;
}

import { useEffect, useState } from "react";
import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { utcToZonedTime } from "date-fns-tz";
import { ChevronDown, ChevronLeft, ChevronRight, LogOut, UserRound } from "lucide-react";
import { type AdminData, type AdminBooking, type WorkStatus, dateKey, makeId } from "@/lib/testingAdminData";
import { type EmployeeData, type EmployeeProfile, defaultEmployeeProfile, employeeDate, employeeZone, skillOptions, weekDays, changeHarisPassword, clockLabel, durationLabel, durationMinutes, loadEmployeeData, saveEmployeeData } from "@/lib/testingEmployeeData";
import { control, Empty, Field, heading, Modal, panel, primary, secondary } from "./AdminUI";
import { MobileNavigation } from "./MobileNavigation";
import { AppointmentCalendar } from "./AppointmentCalendar";
import { activeAppointments, appointmentDuration, employeeCalendarDayState, layoutAppointments, scheduleBounds } from "@/lib/employeeSchedule";

type EmployeeSection = "dashboard" | "schedule" | "attendance" | "profile";
const nav = [
  { id: "dashboard", label: "Dashboard" },
  { id: "schedule", label: "Schedule" },
  { id: "attendance", label: "Time & Attendance" },
] as const;
const workStatus = (b: AdminBooking): WorkStatus => b.status === "Completed" ? "Completed" : b.workStatus ?? "Scheduled";
const vehicle = (data: AdminData, b: AdminBooking) => data.clients.find((c) => c.id === b.clientId)?.vehicle || "Vehicle not set";
const clientName = (data: AdminData, b: AdminBooking) => data.clients.find(c => c.id === b.clientId)?.name || b.clientName || "Client";
const addonNames = (data: AdminData, b: AdminBooking) => {
  const names = b.addonNames ?? b.addonDetails?.map(a => a.name) ?? b.addons.map(id => data.catalog.find(a => a.id === id)?.name).filter((name): name is string => !!name);
  return names.join(", ") || "—";
};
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
  return <section className={panel + " grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 sm:p-5"}>
    <div className="min-w-0">
      <h2 className={compact ? "text-sm uppercase text-[#aaa]" : "font-semibold"}>Current shift</h2>
      <div className="mt-2 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-4">
        {compact && <span className="text-3xl font-semibold tabular-nums">{timer}</span>}
        <p className={active ? "text-sm text-green-400" : "text-sm text-[#aaa]"}>{active ? "Clocked in at " + clockLabel(active.clockIn) + (compact ? "" : " · " + timer + " elapsed") : "Clocked out"}</p>
      </div>
    </div>
    <button onClick={onToggle} className={primary + " min-h-11 whitespace-nowrap"}>{active ? "Clock out" : "Clock in"}</button>
  </section>;
}

function ScheduleTable({ data }: { data: AdminData }) {
  const jobs = data.bookings.filter(b => !b.hidden && b.date === employeeDate(new Date()) &&
    (b.status === "Pending" || b.status === "Confirmed" || b.status === "Completed")).sort((a, b) => a.time.localeCompare(b.time));
  return <section className={panel + " mt-5 overflow-hidden p-4 sm:p-5"}>
    <h2 className="mb-3 font-semibold">Today’s studio schedule</h2>
    <table className="w-full text-left text-sm">
      <thead><tr className="text-xs uppercase text-[#aaa]">{["Time", "Client", "Service"].map(s => <th key={s} className="pb-2 font-normal">{s}</th>)}</tr></thead>
      <tbody>{jobs.map(b => <tr key={b.id} className="border-t border-[#303030]">
        <td className="py-3">{b.time}</td><td>{clientName(data, b)}</td><td>{b.service}</td>
      </tr>)}</tbody>
    </table>
    {!jobs.length && <Empty>No appointments scheduled today.</Empty>}
  </section>;
}

function MobileDashboardCalendar({ data }: { data: AdminData }) {
  const today = employeeDate(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(() =>
    employeeCalendarDayState(today, today, data.employeeBlockedDates ?? []) === "closed" ? null : today);
  const [openId, setOpenId] = useState<string | null>(null);
  const bookings = data.bookings.filter(b => !b.hidden &&
    (b.status === "Pending" || b.status === "Confirmed" || b.status === "Completed"));
  const selected = bookings.find(b => b.id === openId);
  return <div className="mt-5 sm:hidden">
    <AppointmentCalendar compactAgenda employeeBlockedDates={data.employeeBlockedDates ?? []} bookings={bookings} data={data} selectedDate={selectedDate}
      onSelectDate={setSelectedDate} onOpenBooking={setOpenId} />
    {selected && <Modal title="Appointment details" onClose={() => setOpenId(null)}>
      <h3 className="text-lg font-semibold">{clientName(data, selected)}</h3>
      <dl className="mt-4 space-y-3 text-sm">
        {[
          ["Date", format(parseISO(selected.date), "EEEE, dd MMM yyyy")],
          ["Time", selected.time], ["Vehicle", vehicle(data, selected)], ["Service", selected.service],
          ["Add-ons", addonNames(data, selected)], ["Duration", appointmentDuration(selected)], ["Status", selected.status],
        ].map(([label, value]) => <div key={label} className="flex justify-between gap-4">
          <dt className="text-[#aaa]">{label}</dt><dd className="break-words text-right">{value}</dd>
        </div>)}
      </dl>
    </Modal>}
  </div>;
}

function WeeklySchedule({ data }: { data: AdminData }) {
  const [week, setWeek] = useState(() => startOfWeek(utcToZonedTime(new Date(), employeeZone), { weekStartsOn: 1 }));
  const [dayIndex, setDayIndex] = useState<number | null>(() => {
    const now = utcToZonedTime(new Date(), employeeZone);
    return now.getDay() === 0 ? null : (now.getDay() + 6) % 7;
  });
  const [showDayDetails, setShowDayDetails] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const dayState = (day: Date) => employeeCalendarDayState(dateKey(day), employeeDate(new Date()), data.employeeBlockedDates ?? []);
  const isMutedDay = (day: Date) => ["past", "closed"].includes(dayState(day));
  const dayStyle = (day: Date, selected = false) => {
    const state = dayState(day);
    if (state === "blocked") return "border border-red-500/60 bg-red-500/20 text-red-300" + (selected ? " ring-1 ring-red-300" : "");
    return selected ? "bg-white text-black" : "bg-[#292929] text-[#ccc]";
  };
  const numberStyle = (day: Date, selected = false) => {
    const state = dayState(day);
    return state === "past" || state === "closed" ? selected ? "text-[#666]" : "text-[#888]" : "";
  };
  const weekBookings = activeAppointments(data.bookings).filter(b => days.some(d => dateKey(d) === b.date));
  const bounds = scheduleBounds(weekBookings);
  const scale = 0.8;
  const height = (bounds.end - bounds.start) * scale;
  const ticks = Array.from({ length: (bounds.end - bounds.start) / 120 + 1 }, (_, i) => bounds.start + i * 120);
  const dayBookings = data.bookings.filter(b => dayIndex !== null && !b.hidden && b.date === dateKey(days[dayIndex]) &&
    (b.status === "Pending" || b.status === "Confirmed" || b.status === "Completed"))
    .sort((a, b) => a.time.localeCompare(b.time));
  function moveWeek(amount: number) {
    const nextWeek = addDays(week, amount);
    const firstSelectable = Array.from({ length: 7 }, (_, i) => i).find(i => !isMutedDay(addDays(nextWeek, i)));
    setWeek(nextWeek); setDayIndex(firstSelectable ?? null); setShowDayDetails(false);
  }
  return <>
    <h1 className={heading}>Schedule</h1>
    <div className="my-4 flex flex-wrap items-center justify-end gap-3">
      <button className={primary} onClick={() => {
        const now = utcToZonedTime(new Date(), employeeZone);
        setWeek(startOfWeek(now, { weekStartsOn: 1 })); setDayIndex(now.getDay() === 0 ? null : (now.getDay() + 6) % 7); setShowDayDetails(false);
      }}>Today</button>
      <button aria-label="Previous week" className={secondary} onClick={() => moveWeek(-7)}><ChevronLeft size={16} /></button>
      <span className="text-sm">{format(week, "dd MMM")} – {format(addDays(week, 6), "dd MMM yyyy")}</span>
      <button aria-label="Next week" className={secondary} onClick={() => moveWeek(7)}><ChevronRight size={16} /></button>
    </div>
    <section className={panel + " p-4 sm:p-5"}>
      <h2 className="mb-4 font-semibold">Weekly schedule</h2>
      <div className="xl:hidden">
        <div className="grid grid-cols-7 gap-1">{days.map((day, i) => <button key={dateKey(day)} type="button" disabled={isMutedDay(day)} onClick={() => setDayIndex(i)}
          aria-pressed={i === dayIndex} className={"rounded-md px-1 py-2 text-xs " + dayStyle(day, i === dayIndex) + (isMutedDay(day) ? " cursor-not-allowed" : " cursor-pointer")}>
          <span className="block">{format(day, "EEE")}</span><span className={"block " + numberStyle(day, i === dayIndex)}>{format(day, "d")}</span>
        </button>)}</div>
        <div className="mt-4 divide-y divide-[#303030]">
          {dayBookings.map(b => <article key={b.id} className="py-3 text-sm">
              <div className="flex justify-between gap-2"><strong>{vehicle(data, b)}</strong><span>{b.time}</span></div>
              <p className="mt-1 text-[#aaa]">{b.service} · {b.status}</p>
            </article>)}
          {!dayBookings.length && <Empty>{dayIndex === null ? "Select an available day." : "No appointments for this day."}</Empty>}
        </div>
      </div>
      <div className="hidden xl:block">
        <div>
          <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] gap-0">
            <div />{days.map((day, i) => <div key={dateKey(day)} className="px-1 pb-3 text-xs">
              <button type="button" disabled={isMutedDay(day)} aria-pressed={showDayDetails && i === dayIndex}
                onClick={() => { setDayIndex(i); setShowDayDetails(true); }}
                className={"rounded-md px-2 py-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 " + (isMutedDay(day) ? "cursor-not-allowed text-[#ddd]" : showDayDetails && i === dayIndex ? dayStyle(day, true) : dayState(day) === "blocked" ? dayStyle(day) : "cursor-pointer text-[#ddd] hover:bg-[#292929]")}>
                {format(day, "EEE")} <span className={numberStyle(day, showDayDetails && i === dayIndex)}>{format(day, "d")}</span>
              </button>
            </div>)}
            <div className="relative" style={{ height }}>
              {ticks.map(minute => <span key={minute} className="absolute text-xs text-[#999]"
                style={{ top: (minute - bounds.start) * scale - 7 }}>{String(Math.floor(minute / 60)).padStart(2, "0")}:00</span>)}
            </div>
            {days.map(day => <div key={dateKey(day)} className="relative border-l border-[#303030]" style={{ height }}>
              {ticks.map(minute => <div key={minute} className="absolute inset-x-0 border-t border-[#303030]"
                style={{ top: Math.min(height - 1, (minute - bounds.start) * scale) }} />)}
              {layoutAppointments(weekBookings.filter(b => b.date === dateKey(day))).map(({ booking: b, start, end, lane, lanes }) =>
                <div key={b.id} title={vehicle(data, b) + " · " + b.service + " · " + b.status}
                  className={"absolute overflow-hidden rounded-md border p-1.5 text-left " + (b.status === "Pending"
                    ? "border-amber-500/30 bg-[#30291d]" : "border-sky-500/30 bg-[#1d2930]")}
                  style={{ top: (start - bounds.start) * scale, height: Math.max(1, (end - start) * scale - 3),
                    left: `calc(${lane / lanes * 100}% + 2px)`, width: `calc(${100 / lanes}% - 4px)` }}>
                  <span className="block truncate text-xs font-medium">{b.time} · {vehicle(data, b)}</span>
                  <span className="mt-1 block truncate text-[11px] text-[#ccc]">{b.service} · {b.status}</span>
                </div>)}
            </div>)}
          </div>
          {showDayDetails && dayIndex !== null && <div className="mt-4 border-t border-[#303030] pt-4">
            <h3 className="font-semibold">{format(days[dayIndex], "EEEE, d MMMM")}</h3>
            {dayBookings.length ? <ul className="mt-2 divide-y divide-[#303030]">{dayBookings.map(b => <li key={b.id} className="flex justify-between gap-3 py-2 text-sm">
              <span>{b.time} · {clientName(data, b)} · {b.service}</span><span className={statusColor(workStatus(b))}>{b.status}</span>
            </li>)}</ul> : <Empty>No appointments for this day.</Empty>}
          </div>}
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
    <Field label="Date"><input name="date" type="date" required max={employeeDate(new Date())} defaultValue={employeeDate(new Date())} className={control} /></Field>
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
  const monthEntries = employee.attendance.filter((e) => employeeDate(e.clockIn, "yyyy-MM") === employeeDate(new Date(now), "yyyy-MM"));
  const total = monthEntries.reduce((sum, e) => sum + durationMinutes(e, now), 0);
  const overtime = monthEntries.reduce((sum, e) => sum + Math.max(0, durationMinutes(e, now) - 480), 0);
  const days = new Set(monthEntries.map((e) => employeeDate(e.clockIn))).size;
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
        <article key={e.id} className="py-3 text-sm"><div className="flex justify-between"><strong>{employeeDate(e.clockIn, "dd MMM yyyy")}</strong><span>{durationLabel(durationMinutes(e, now))}</span></div>
          <p className="mt-1 text-[#aaa]">{clockLabel(e.clockIn)} – {e.clockOut ? clockLabel(e.clockOut) : "Active"}</p></article>)}</div>
      <div className="hidden max-h-80 overflow-y-auto sm:block" data-lenis-prevent><table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-[#1b1b1b] text-xs uppercase text-[#999]"><tr>{["Date", "Clock in", "Clock out", "Total", "Status"].map((s) => <th key={s} className="py-2 font-normal">{s}</th>)}</tr></thead>
        <tbody>{[...employee.attendance].sort((a, b) => b.clockIn.localeCompare(a.clockIn)).map((e) => <tr key={e.id} className="border-t border-[#303030]">
          <td className="py-3">{employeeDate(e.clockIn, "dd MMM yyyy")}</td><td>{clockLabel(e.clockIn)}</td><td>{e.clockOut ? clockLabel(e.clockOut) : "—"}</td>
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
    try {
      const changed = await (onChangePassword ?? changeHarisPassword)(String(form.get("current")), next);
      if (changed) onClose(); else setMessage("The current password could not be verified.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not change your password."); }
    finally { setBusy(false); }
  }}>
    <Field label="Current password"><input name="current" type="password" autoComplete="current-password" required className={control} /></Field>
    <Field label="New password"><input name="next" type="password" autoComplete="new-password" minLength={8} required className={control} /></Field>
    <Field label="Confirm new password"><input name="confirm" type="password" autoComplete="new-password" required className={control} /></Field>
    {message && <p role="alert" className="text-sm text-red-400">{message}</p>}
    {!onChangePassword && <p className="text-xs text-[#999]">Changes apply to this testing session only.</p>}
    <button disabled={busy} className={primary}>Save password</button>
  </form></Modal>;
}

function ProfileView({ employee, data, now, profile, onPassword }: { employee: EmployeeData; data: AdminData; now: number; profile: EmployeeProfile; onPassword: () => void }) {
  const minutes = employee.attendance.reduce((sum, e) => sum + durationMinutes(e, now), 0);
  const completed = data.bookings.filter(b => (profile.id !== "demo" || b.assignedTo === profile.name) && workStatus(b) === "Completed").length;
  return <>
    <h1 className={heading}>My Profile</h1>
    <section className={panel + " mt-6 p-4 sm:p-5"}>
      <h2 className="break-words text-2xl font-semibold">{profile.name}</h2>
      <p className="mt-1 text-sm text-[#aaa]">{profile.title}</p>
      <p className="mt-2 break-all text-sm text-[#aaa]">{profile.email || "No email recorded"}</p>
      <p className="mt-4 text-sm text-green-400">{profile.status} account</p>
    </section>
    <div className="my-5 grid gap-3 sm:grid-cols-3">
      <Metric label="Total hours" value={durationLabel(minutes)} note="Personal record" />
      <Metric label="Completed jobs" value={completed} note="Owner-confirmed" />
      <Metric label="Working schedule" value={profile.workDays.length + " days / week"} note={profile.startTime + "–" + profile.endTime} />
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      <section className={panel + " p-4 sm:p-5"}><h2 className="font-semibold">Work days</h2>
        <p className="mt-3 text-sm text-[#aaa]">{profile.workDays.map(d => weekDays[d]).join(", ") || "No days scheduled"}</p>
        <h2 className="mt-5 font-semibold">Approved skills</h2>
        {profile.skills.length ? profile.skills.map(s => <p key={s} className="mt-2 text-sm text-[#ddd]">{s}</p>) : <p className="mt-2 text-sm text-[#aaa]">No approved skills yet.</p>}
      </section>
      <section className={panel + " p-4 sm:p-5"}><h2 className="font-semibold">Account settings</h2>
        <button onClick={onPassword} className={secondary + " mt-4"}>Change password</button>
      </section>
    </div>
  </>;
}

export default function EmployeeWorkspace({ data, onLogout, employee: connectedEmployee, setEmployee: connectedSetEmployee, onChangePassword, profile: connectedProfile }: {
  data: AdminData; onLogout: () => void; employee?: EmployeeData;
  setEmployee?: React.Dispatch<React.SetStateAction<EmployeeData>>; onChangePassword?: (current: string, next: string) => Promise<boolean>;
  profile?: EmployeeProfile;
}) {
  const [localEmployee, setLocalEmployee] = useState(() => connectedEmployee ?? loadEmployeeData());
  const [localProfile] = useState(() => ({ ...defaultEmployeeProfile("demo", "Haris", ""), skills: skillOptions.slice(0, 3) }));
  const profile = connectedProfile ?? localProfile;
  const employee = connectedEmployee ?? localEmployee;
  const setEmployee = connectedSetEmployee ?? setLocalEmployee;
  const [section, setSection] = useState<EmployeeSection>("dashboard");
  const [accountOpen, setAccountOpen] = useState(false);
  const [modal, setModal] = useState<"correction" | "password" | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => { if (!connectedEmployee) saveEmployeeData(localEmployee); }, [localEmployee, connectedEmployee]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const active = employee.attendance.find((e) => !e.clockOut);
  const todayJobs = data.bookings.filter(b => !b.hidden && b.date === employeeDate(new Date(now)) &&
    (b.status === "Pending" || b.status === "Confirmed" || b.status === "Completed"));
  const tomorrow = format(addDays(parseISO(employeeDate(new Date(now))), 1), "yyyy-MM-dd");
  const tomorrowJobs = data.bookings.filter(b => !b.hidden && b.date === tomorrow &&
    (b.status === "Pending" || b.status === "Confirmed"));
  const monthJobs = data.bookings.filter((b) => (connectedProfile ? true : b.assignedTo === profile.name) && workStatus(b) === "Completed" && b.date.slice(0, 7) === employeeDate(new Date(now), "yyyy-MM"));
  const monthMinutes = employee.attendance.filter((e) => employeeDate(e.clockIn, "yyyy-MM") === employeeDate(new Date(now), "yyyy-MM")).reduce((sum, e) => sum + durationMinutes(e, now), 0);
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
    <MobileNavigation<EmployeeSection> items={[...nav, { id: "profile", label: "My Profile" }]} current={section} onNavigate={navigate}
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
          <span className="flex size-8 items-center justify-center rounded-full bg-[#b94343] text-xs font-semibold">{profile.name.slice(0, 2).toUpperCase()}</span>
          <span className="flex-1"><span className="block text-sm">{profile.name}</span><span className="block text-xs text-[#aaa]">{profile.title}</span></span>
          <ChevronDown size={16} className={accountOpen ? "rotate-180" : ""} />
        </button>
      </div>
    </aside>
    <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-12 lg:py-8 2xl:px-16">
      {section === "dashboard" && <>
        <h1 className={heading}>Dashboard</h1>
        <div className="flex flex-col">
          <div className="order-3 mt-5 grid grid-cols-2 gap-4 sm:order-1 sm:my-6 lg:grid-cols-4">
            <Metric label="Today’s appointments" value={todayJobs.length} />
            <Metric label="Tomorrow’s appointments" value={tomorrowJobs.length} />
            <Metric label="Attendance this month" value={durationLabel(monthMinutes)} />
            <Metric label="Jobs completed this month" value={monthJobs.length} />
          </div>
          <div className="order-1 mt-5 sm:order-2 sm:mt-0"><ShiftCard active={active} now={now} onToggle={toggleShift} compact /></div>
          <div className="order-2 sm:order-3">
            <div className="hidden sm:block"><ScheduleTable data={data} /></div>
            <MobileDashboardCalendar data={data} />
          </div>
        </div>
        <section className={panel + " mt-5 p-5"}><h2 className="font-semibold">Studio announcements</h2>
          <p className="mt-3 text-sm text-[#aaa]">Clean and organize polishing equipment before closing.</p>
        </section>
      </>}
      {section === "schedule" && <WeeklySchedule data={data} />}
      {section === "attendance" && <AttendanceView employee={employee} now={now} active={active} onToggle={toggleShift} onRequest={() => setModal("correction")} />}
      {section === "profile" && <ProfileView employee={employee} data={data} now={now} profile={profile} onPassword={() => setModal("password")} />}
    </main>
    {modal === "correction" && <CorrectionModal onClose={() => setModal(null)} onSave={(request) => { setEmployee((e) => ({ ...e, corrections: [request, ...e.corrections] })); setModal(null); }} />}
    {modal === "password" && <PasswordModal onClose={() => setModal(null)} onChangePassword={onChangePassword} />}
  </div>;
}

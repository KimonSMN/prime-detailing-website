import { useMemo, useState } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, format, parseISO, startOfMonth } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { athensDateKey } from "@/lib/earningsProgression";
import { bookingClientName, type AdminBooking, type AdminData } from "@/lib/testingAdminData";
import { employeeCalendarDayState } from "@/lib/employeeSchedule";
import { panel, secondary } from "./AdminUI";

export function AppointmentCalendar({ bookings, data, selectedDate, onSelectDate, onOpenBooking, compactAgenda = false, employeeBlockedDates }: {
  bookings: AdminBooking[]; data: AdminData; selectedDate: string | null;
  onSelectDate: (date: string | null) => void; onOpenBooking: (id: string) => void; compactAgenda?: boolean;
  employeeBlockedDates?: string[];
}) {
  const today = athensDateKey(new Date());
  const [month, setMonth] = useState(today.slice(0, 7));
  const first = startOfMonth(parseISO(month + "-01"));
  const days = eachDayOfInterval({ start: first, end: endOfMonth(first) });
  const leading = (first.getDay() + 6) % 7;
  const byDate = useMemo(() => {
    const map = new Map<string, AdminBooking[]>();
    for (const booking of bookings) map.set(booking.date, [...(map.get(booking.date) ?? []), booking]);
    return map;
  }, [bookings]);
  const agenda = bookings.filter(b => selectedDate ? b.date === selectedDate : b.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  function moveMonth(amount: number) {
    setMonth(format(addMonths(first, amount), "yyyy-MM")); onSelectDate(null);
  }
  const agendaList = <div className="mt-4 border-t border-[#303030] pt-3">
    <p className="text-xs font-medium text-[#aaa]">{selectedDate ? format(parseISO(selectedDate), "EEE, d MMM") : format(first, "MMMM")} · {agenda.length} appointment{agenda.length === 1 ? "" : "s"}</p>
    {agenda.length ? <ul className={"mt-2 space-y-1 " + (compactAgenda ? "" : "max-h-64 overflow-y-auto")}>
      {agenda.map(b => <li key={b.id}><button type="button" onClick={() => onOpenBooking(b.id)}
        className="flex w-full items-start gap-2 rounded-md px-2 py-2 text-left text-xs hover:bg-[#292929]">
        <span className="shrink-0 text-[#aaa]">{!selectedDate && format(parseISO(b.date), "dd MMM")}{!b.dateOnly && " " + b.time}</span>
        {compactAgenda ? <span className="min-w-0 break-words text-[#eee]">{bookingClientName(data, b)} <span className="text-[#aaa]">· {b.service}</span></span>
          : <span className="min-w-0 break-words text-[#eee]">{bookingClientName(data, b)}</span>}
      </button></li>)}
    </ul> : <p className="mt-2 text-xs text-[#999]">No appointments {selectedDate ? "on this date" : "in this month"}.</p>}
  </div>;
  return <aside aria-label="Appointment calendar" className={panel + " p-4"}>
    <h2 className="text-base font-semibold text-white">Appointment calendar</h2>
    <div className="mt-4 flex items-center justify-between gap-2">
      <button type="button" aria-label="Previous month" className={secondary + " p-1.5"} onClick={() => moveMonth(-1)}><ChevronLeft size={16} /></button>
      <span className="text-sm font-medium">{format(first, "MMMM yyyy")}</span>
      <button type="button" aria-label="Next month" className={secondary + " p-1.5"} onClick={() => moveMonth(1)}><ChevronRight size={16} /></button>
    </div>
    <div className="mt-3 grid grid-cols-7 gap-1 text-center">
      {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => <span key={i} className="py-1 text-xs text-[#999]" aria-hidden="true">{day}</span>)}
      {Array.from({ length: leading }, (_, i) => <span key={"empty-" + i} />)}
      {days.map(day => {
        const key = format(day, "yyyy-MM-dd");
        const count = byDate.get(key)?.length ?? 0;
        const selected = selectedDate === key;
        const state = employeeBlockedDates === undefined ? "available" : employeeCalendarDayState(key, today, employeeBlockedDates);
        const stateLabel = state === "blocked" ? ", blocked" : state === "closed" ? ", closed Saturday" : state === "past" ? ", past date" : "";
        const dayStyle = state === "blocked" ? "border-red-500/60 bg-red-500/20 text-red-300 hover:bg-red-500/30"
          : state === "past" || state === "closed" ? "border-[#393939] bg-[#292929] text-[#999] hover:bg-[#333]"
          : selected ? "border-white bg-white font-semibold text-[#111]" : key === today
            ? "border-[#666] text-white hover:bg-[#292929]" : "border-transparent text-[#ddd] hover:bg-[#292929]";
        return <button key={key} type="button" aria-pressed={selected} aria-current={key === today ? "date" : undefined}
          aria-label={format(day, "EEEE, d MMMM yyyy") + ", " + count + " appointment" + (count === 1 ? "" : "s") + stateLabel}
          onClick={() => onSelectDate(selected ? null : key)}
          className={"flex min-h-9 flex-col items-center justify-center rounded-md border text-xs " + dayStyle +
            (selected && state !== "available" ? " ring-1 ring-[#aaa] ring-offset-1 ring-offset-[#1b1b1b]" : "")}>
          {day.getDate()}
          <span className={"mt-0.5 h-1 w-1 rounded-full " + (count ? state === "blocked" ? "bg-red-400" : state !== "available" ? "bg-[#888]" : selected ? "bg-[#111]" : "bg-sky-400" : "bg-transparent")} />
        </button>;
      })}
    </div>
    {employeeBlockedDates !== undefined && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#aaa]">
      <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-red-500/60 bg-red-500/20" />Blocked</span>
      <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded-sm border border-[#444] bg-[#292929]" />Closed / past</span>
    </div>}
    <div className="mt-3 flex flex-wrap gap-2">
      <button className={secondary + " px-2 py-1 text-xs"} onClick={() => { setMonth(today.slice(0, 7)); onSelectDate(today); }}>Today</button>
      {selectedDate && <button className={secondary + " px-2 py-1 text-xs"} onClick={() => onSelectDate(null)}>Show all dates</button>}
    </div>
    {agendaList}
  </aside>;
}

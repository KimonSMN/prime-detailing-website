import { useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { addDays, format, parseISO } from "date-fns";
import { ArrowRight, ChevronDown, Download, Eye, EyeOff, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { type AdminData, type AdminBooking, type AdminClient, type CatalogItem, type QuickCompletedEntry, type BookingVisibilityAction, type ClientArchiveAction, type ChangeCoating, type BookingStatus, bookingVehicle, bookingClientName, bookingTotalPaid, clientVehicles, makeId, money } from "@/lib/testingAdminData";
import { control, Empty, Field, heading, Modal, panel, primary, secondary } from "./AdminUI";
import { ClientEditor, ClientProfileModal } from "./ClientDetailsModal";
import { ArchiveEntryForm } from "./ArchiveEntryForm";
import { BookingDetailsModal } from "./BookingDetailsModal";
import { formatPhone, phoneKey, matchingClients } from "@/lib/clientContact";
import { matchesClientSearch } from "@/lib/clientSearch";
import { mergeLocalClients, type MergeClients } from "@/lib/clientMerge";
import { MergeClientsModal } from "./MergeClientsModal";
import { sections as defaultServiceSections } from "@/lib/testingServiceContent";
import { BookingCard } from "./BookingCard";
import { AppointmentCalendar } from "./AppointmentCalendar";
import { needsCompletionDetails, withBookingStatus } from "@/lib/bookingStatus";
import { durationLabelMinutes } from "@/lib/bookingSchedule";
import { localAnnualMaintenance } from "@/lib/vehicleCoatings";
import { sortClients, type ClientSort } from "@/lib/clientSorting";
import type { VehicleDelete, VehicleMerge } from "@/lib/vehicleNames";
import { athensDateKey, earningsProgression } from "@/lib/earningsProgression";

type ViewProps = { data: AdminData; setData: Dispatch<SetStateAction<AdminData>> };
const clientFor = (data: AdminData, id: string) => data.clients.find((client) => client.id === id);
const displayDate = (date: string) => format(parseISO(date), "dd MMM yyyy");
const displayTime = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return String(hours % 12 || 12).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") + (hours >= 12 ? " PM" : " AM");
};

export function Dashboard({ data, onBookings, onPendingBookings, revenueVisible, onToggleRevenue }: {
  data: AdminData; onBookings: () => void; onPendingBookings: () => void; revenueVisible: boolean; onToggleRevenue: () => void;
}) {
  const [period, setPeriod] = useState<"Weeks" | "Months">("Weeks");
  const today = athensDateKey(new Date());
  const completed = data.bookings.filter((booking) => booking.status === "Completed" && !booking.hidden);
  const monthStart = `${today.slice(0, 7)}-01`;
  const monthBookings = completed.filter((booking) => booking.date >= monthStart && booking.date <= today);
  const revenue = monthBookings.reduce((sum, booking) => sum + bookingTotalPaid(booking), 0);
  const upcoming = data.bookings.filter((booking) => booking.status !== "Completed" && booking.date >= today);
  const pending = data.bookings.filter((booking) => booking.status === "Pending");
  const tomorrow = format(addDays(parseISO(today), 1), "yyyy-MM-dd");
  const next = upcoming.filter((booking) => booking.date === tomorrow).sort((a, b) => a.time.localeCompare(b.time));
  const chart = useMemo(() => earningsProgression(data.bookings, period, today), [data.bookings, period, today]);
  const metrics = [
    { label: "MTD Revenue", value: money(revenue), note: "Completed bookings this month", color: "text-green-400" },
    { label: "Upcoming Appointments", value: upcoming.length, note: "From today onward", color: "text-green-400" },
    { label: "Average Ticket Size", value: money(monthBookings.length ? revenue / monthBookings.length : 0), note: "This month", color: "text-green-400" },
    { label: "Pending Requests", value: pending.length,
      note: pending.length ? "Action required: confirm or reschedule" : "No action required",
      color: pending.length ? "text-amber-400" : "text-green-400" },
  ];
  return <>
    <h1 className={heading}>Dashboard Overview</h1>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric, i) => {
        const content = <>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm text-[#999]">{metric.label}</p>
            {i === 0 && <button type="button" onClick={onToggleRevenue} aria-pressed={revenueVisible}
              aria-label={revenueVisible ? "Hide MTD revenue" : "Show MTD revenue"}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md px-2 text-xs text-[#bbb] hover:bg-[#292929] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400">
              {revenueVisible ? <EyeOff size={16} /> : <Eye size={16} />}{revenueVisible ? "Hide" : "Show"}
            </button>}
            {i === 3 && pending.length > 0 && <ArrowRight size={16} className="text-amber-400" aria-hidden="true" />}
          </div>
          {i === 0 && !revenueVisible
            ? <p className="mt-2 text-3xl font-medium"><span aria-hidden="true" className="inline-block select-none blur-[6px]">€0,000</span><span className="sr-only">Revenue hidden</span></p>
            : <p className="mt-2 text-3xl font-medium">{metric.value}</p>}
          <p className={"mt-2 text-xs " + metric.color}>{metric.note}</p>
        </>;
        const className = panel + " w-full p-5 text-left " + (i === 3 && pending.length > 0
          ? "border-amber-500/60 hover:bg-[#222] focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
          : "border-[#303030]");
        return i === 3 && pending.length > 0
          ? <button key={metric.label} type="button" aria-label={"View " + pending.length + " pending booking" + (pending.length === 1 ? "" : "s")}
              onClick={onPendingBookings} className={className}>{content}</button>
          : <div key={metric.label} className={className + (i === 3 ? " cursor-default" : "")}>{content}</div>;
      })}
    </div>
    <section className={panel + " mt-10 p-4 sm:p-6"}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="text-base font-semibold uppercase">Earning progression</h2><p className="mt-1 text-xs text-[#999]">{period === "Weeks" ? "Current month · Weeks start on the 1st, 8th, 15th and 22nd" : "Last 12 months, including this month"}</p></div>
        <div className="flex rounded-full bg-[#292929] p-1">{(["Weeks", "Months"] as const).map((value) =>
          <button key={value} onClick={() => setPeriod(value)} className={"rounded-full px-4 py-1.5 text-xs " + (period === value ? "bg-white text-black" : "text-[#aaa]")}>{value}</button>
        )}</div>
      </div>
      <p className="mt-4 text-right text-xs text-[#aaa]">Total <strong className="ml-1 text-white">{money(chart.reduce((sum, item) => sum + item.total, 0))}</strong></p>
      <div className="mt-4 h-64 min-w-0 sm:h-80">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chart} margin={{ top: 15, right: 12, bottom: 0, left: 0 }}>
            <defs><linearGradient id="adminRevenue" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#31bed2" stopOpacity={0.75} /><stop offset="100%" stopColor="#31bed2" stopOpacity={0.03} /></linearGradient></defs>
            <CartesianGrid stroke="#303030" vertical={false} />
            <XAxis dataKey="label" stroke="#999" interval="preserveStartEnd" tickFormatter={value => period === "Months" ? String(value).slice(0, 3) : String(value)} tick={{ fontSize: 11 }} />
            <YAxis stroke="#999" tick={{ fontSize: 11 }} tickFormatter={(value: number) => money(value)} width={52} />
            <Tooltip formatter={(value: number) => [money(value), "Revenue"]} contentStyle={{ background: "#222", border: "1px solid #444", borderRadius: 6 }} />
            <Area type="monotone" dataKey="total" stroke="#31bed2" strokeWidth={2} fill="url(#adminRevenue)" dot={{ r: 3 }} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
    <section className={panel + " mt-8 max-w-xl p-5"}>
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold uppercase">Tomorrow’s appointments</h2><button onClick={onBookings} className="text-xs text-[#aaa] hover:text-white">View all →</button></div>
      {next.length ? next.map((booking) => <div key={booking.id} className="flex items-center justify-between gap-4 border-b border-[#303030] py-3 last:border-0">
        <div><p className="text-sm font-medium">{bookingClientName(data, booking)}</p><p className="text-xs text-[#999]">{booking.service}</p></div>
        <span className="shrink-0 text-sm">{displayTime(booking.time)}</span>
      </div>) : <p className="pt-4 text-sm text-[#999]">No appointments tomorrow.</p>}
    </section>
  </>;
}

function exportArchive(data: AdminData) {
  const rows = [["Full name", "Vehicle", "Price paid", "Tip", "Total paid", "Date", "Phone", "Email", "Receipt"],
    ...data.bookings.filter((b) => b.status === "Completed" && !b.hidden).map((b) => {
      const client = clientFor(data, b.clientId);
      return [bookingClientName(data, b), bookingVehicle(data, b), String(b.price), String(b.tip ?? 0), String(bookingTotalPaid(b)), b.date, formatPhone(client?.phone), client?.email ?? "", b.receipt ? "Yes" : "No"];
    })];
  const csv = rows.map((row) => row.map((value) => '"' + value.replace(/"/g, '""').replace(/^[=+@-]/, "'$&") + '"').join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = "testing-bookings.csv"; link.click();
  URL.revokeObjectURL(url);
}

export function BookingsView({ data, setData, onNew, onQuickEntry, onVisibility, onDeleteCompleted, initialFilter = "All", scrollToFirstPending = false }: ViewProps & {
  onNew: () => void; onQuickEntry?: (entry: QuickCompletedEntry) => Promise<void>;
  onVisibility?: (action: BookingVisibilityAction) => Promise<void>;
  onDeleteCompleted?: (id: string) => Promise<void>;
  initialFilter?: "All" | "Pending";
  scrollToFirstPending?: boolean;
}) {
  const [tab, setTab] = useState<"active" | "archive">("active");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<string>(initialFilter);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AdminBooking | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<string | null>(null);
  const [completeOnOpen, setCompleteOnOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const firstPendingRef = useRef<HTMLDivElement>(null);
  function openBooking(id: string, complete = false) {
    setCompleteOnOpen(complete); setSelectedBooking(id);
  }
  function changeStatus(booking: AdminBooking, status: BookingStatus) {
    if (status === "Completed" && needsCompletionDetails(booking)) {
      openBooking(booking.id, true); return;
    }
    setData(d => {
      const updated = withBookingStatus(booking, status);
      return localAnnualMaintenance({ ...d, bookings: d.bookings.map(b => b.id === booking.id ? updated : b) }, updated);
    });
  }
  async function saveQuick(entry: QuickCompletedEntry) {
    if (onQuickEntry) await onQuickEntry(entry);
    else {
      const matches = matchingClients(data.clients.filter((c) => !!c.reentry === !!entry.reentry && (entry.reentry || !c.archived)), entry.email, entry.phone, entry.name);
      if (matches.length > 1) throw new Error("The phone and email match different clients.");
      const existing = matches[0];
      const hasContact = !!(entry.email || entry.phone);
      const clientId = existing?.id ?? (hasContact ? makeId() : "");
      const vehicles = existing ? clientVehicles(existing) : [];
      const vehicle = vehicles.find((v) => v.name.trim().toLowerCase() === entry.vehicle.toLowerCase())
        ?? { id: makeId(), name: entry.vehicle, color: "", plate: "", notes: "" };
      const updatedVehicles = vehicles.some((v) => v.id === vehicle.id) ? vehicles : [...vehicles, vehicle];
      const client = existing ? { ...existing, phone: existing.phone || entry.phone, email: existing.email || entry.email,
        phones: [...new Set([...(existing.phones ?? []), entry.phone].filter(Boolean))],
        emails: [...new Set([...(existing.emails ?? []), entry.email].filter(Boolean))], vehicles: updatedVehicles }
        : { id: clientId, name: entry.name, phone: entry.phone, email: entry.email, vehicle: entry.vehicle, vehicles: updatedVehicles, reentry: !!entry.reentry };
      const booking: AdminBooking = { id: entry.id, clientId, clientName: hasContact ? undefined : entry.name, vehicleId: hasContact ? vehicle.id : undefined, vehicleName: entry.vehicle,
        service: entry.service || "Not recorded", serviceId: entry.serviceId, date: entry.date, time: "12:00",
        dateOnly: true, price: entry.price, tip: entry.tip, duration: "Not recorded", status: "Completed",
        receipt: false, notes: "", addons: [] };
      setData((d) => ({ ...d, clients: existing ? d.clients.map((c) => c.id === clientId ? client : c) : hasContact ? [...d.clients, client] : d.clients,
        bookings: [...d.bookings, booking] }));
    }
    setSearch("");
  }
  const active = data.bookings.filter((b) => b.status !== "Completed");
  const completed = data.bookings.filter((b) => b.status === "Completed" && !b.hidden);
  const matches = (b: AdminBooking) => [bookingClientName(data, b), bookingVehicle(data, b), b.service].join(" ").toLowerCase().includes(search.toLowerCase());
  const calendarBookings = active.filter((b) => matches(b) && (filter === "All" || b.status === filter));
  const shown = calendarBookings.filter(b => !selectedDate || b.date === selectedDate)
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  useEffect(() => {
    if (!scrollToFirstPending || initialFilter !== "Pending" || !shown.length) return;
    const frame = requestAnimationFrame(() => firstPendingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [initialFilter, scrollToFirstPending, shown.length]);
  const archive = completed.filter(matches).sort((a, b) => b.date.localeCompare(a.date));
  const months = [...new Set(archive.map((b) => b.date.slice(0, 7)))];
  return <section className={tab === "active" ? "max-w-[1500px]" : "w-full"}>
    <h1 className={heading}>Bookings &amp; Revenue Hub</h1>
    <div className="mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">{([["active", "Active & Pending Bookings"], ["archive", "Completed Bookings Archive"]] as const).map(([key, label]) =>
      <button key={key} aria-pressed={tab === key} onClick={() => setTab(key)}
        className={(tab === key ? secondary : "rounded-md border border-[#2d2e2e] bg-[#171818] px-3 py-2 text-sm text-[#aaa] hover:border-[#444] hover:text-white") + " min-w-0 max-sm:inline-flex max-sm:items-center max-sm:justify-center max-sm:px-2 max-sm:text-center max-sm:text-xs max-sm:leading-4"}>{label}</button>)}</div>
    {tab === "active" ? <>
      <div className="mt-8 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[["Total Bookings", active.length, "text-[#aaa]"], ["Pending Bookings", active.filter((b) => b.status === "Pending").length, "text-amber-400"], ["Confirmed Bookings", active.filter((b) => b.status === "Confirmed").length, "text-sky-400"], ["Completed Bookings", completed.length, "text-green-400"]].map(([label, count, color]) =>
          <div className={panel + " p-5"} key={label}><p className={"text-sm " + color}>{label}</p><p className="mt-2 text-3xl">{count}</p></div>)}
      </div>
      <div className="my-4 flex flex-wrap items-center gap-2">
        <label className={control + " flex h-10 min-w-52 flex-1 items-center gap-2 max-sm:basis-full"}><Search size={16} className="shrink-0 text-[#aaa]" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by client, vehicle, or service..." className="w-full min-w-0 bg-transparent outline-none" /></label>
        <div className="relative">
          <select aria-label="Filter bookings" value={filter} onChange={(e) => setFilter(e.target.value)} className={control + " h-10 appearance-none pr-9"}>
            {["All", "Pending", "Confirmed"].map((s) => <option key={s}>{s}</option>)}
          </select>
          <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#aaa]" />
        </div>
        <button className={secondary + " h-10 justify-center"} onClick={onNew}><Plus size={16} /> Add booking</button>
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[17rem_minmax(0,1fr)]">
        <div className="max-w-sm xl:sticky xl:top-5 xl:max-w-none">
          <AppointmentCalendar bookings={calendarBookings} data={data} selectedDate={selectedDate}
            onSelectDate={setSelectedDate} onOpenBooking={openBooking} />
        </div>
        <div className="min-w-0 space-y-4">
          {selectedDate && <div className="flex items-center justify-between gap-2 text-sm text-[#bbb]">
            <span>Appointments · {format(parseISO(selectedDate), "EEEE, dd MMM yyyy")}</span>
            <button className={secondary + " text-xs"} onClick={() => setSelectedDate(null)}>Show all</button>
          </div>}
          {shown.map((b, index) => <div key={b.id} ref={scrollToFirstPending && index === 0 ? firstPendingRef : undefined} className="scroll-mt-24">
            <BookingCard booking={b} data={data} onEdit={() => openBooking(b.id)}
              onDelete={() => setDeleting(b)} onStatus={status => changeStatus(b, status)} />
          </div>)}
          {!shown.length && <div className={panel}><Empty>No matching bookings.</Empty></div>}
        </div>
      </div>
    </> : <>
      <div className="my-5 grid grid-cols-[1fr_auto] gap-3 sm:flex sm:flex-wrap">
        <label className={control + " col-span-2 flex min-w-0 items-center gap-2 sm:col-span-1 sm:min-w-48 sm:flex-1"}>
          <Search size={16} className="shrink-0 text-[#aaa]" />
          <input aria-label="Search completed bookings" placeholder="Search completed bookings..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full min-w-0 bg-transparent outline-none" />
        </label>
        <button onClick={() => exportArchive(data)} className={secondary + " justify-self-start"}><Download size={16} /> Export CSV</button>
        <button aria-label="Add completed booking" title="Add completed booking" onClick={() => setQuickOpen(true)} className={primary + " max-sm:size-10 max-sm:p-0"}><Plus size={16} /><span className="hidden sm:inline">Add completed booking</span></button>
      </div>
      {months.map((month) => {
        const entries = archive.filter((b) => b.date.startsWith(month));
        return <details key={month} open className={panel + " mb-5"}>
          <summary className="cursor-pointer p-4 font-semibold">{format(parseISO(month + "-01"), "MMMM yyyy")} <span className="float-right text-sm text-sky-400">Total {money(entries.reduce((sum, b) => sum + bookingTotalPaid(b), 0))}</span></summary>
          <div className="divide-y divide-[#303030] xl:hidden">
            {entries.map(b => {
              const client = clientFor(data, b.clientId);
              return <article key={b.id} className="px-4 py-3 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <button className="min-w-0 break-words text-left font-medium hover:underline" onClick={() => openBooking(b.id)}>{bookingClientName(data, b)}</button>
                  <span className="shrink-0 text-right font-medium"><span className="block text-[10px] uppercase text-[#999]">Total paid</span>{money(bookingTotalPaid(b))}</span>
                </div>
                <p className="mt-1 break-words text-[#bbb]">{bookingVehicle(data, b)} · {displayDate(b.date)}</p>
                <details className="mt-2 text-xs text-[#aaa]">
                  <summary className="cursor-pointer">Booking details</summary>
                  <dl className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
                    <dt>Service</dt><dd className="break-words">{b.service || "—"}</dd>
                    <dt>Price paid</dt><dd>{money(b.price)}</dd>
                    <dt>Tip</dt><dd>{money(b.tip ?? 0)}</dd>
                    <dt>Total paid</dt><dd>{money(bookingTotalPaid(b))}</dd>
                    <dt>Phone</dt><dd className="break-words">{formatPhone(client?.phone) || "—"}</dd>
                    <dt>Email</dt><dd className="break-all">{client?.email && !client.email.endsWith("@internal.invalid") ? client.email : "—"}</dd>
                    <dt>Receipt</dt><dd>{b.receipt ? "Yes" : "No"}</dd>
                  </dl>
                </details>
              </article>;
            })}
          </div>
          <table className="hidden w-full table-fixed text-left text-sm xl:table"><thead className="text-xs uppercase text-[#999]"><tr>{["Full name", "Vehicle", "Price paid", "Tip", "Total paid", "Date", "Phone", "Email", "Receipt", ""].map((s, i) => <th key={i} className="break-words px-3 py-3">{s}</th>)}</tr></thead>
            <tbody>{entries.map((b) => { const client = clientFor(data, b.clientId); return <tr key={b.id} onClick={() => openBooking(b.id)} className="cursor-pointer border-t border-[#303030] hover:bg-[#292929]">
              <td className="px-4 py-3"><button className="text-left font-medium hover:underline" onClick={(e) => { e.stopPropagation(); openBooking(b.id); }}>{bookingClientName(data, b)}</button></td>
              {[bookingVehicle(data, b), money(b.price), money(b.tip ?? 0), money(bookingTotalPaid(b)), displayDate(b.date), formatPhone(client?.phone), client?.email, b.receipt ? "Yes" : "No"].map((value, i) => <td key={i} className="break-words px-3 py-3 text-[#ccc]">{value}</td>)}
              <td className="px-4"><button aria-label="Edit completed booking" onClick={(e) => { e.stopPropagation(); openBooking(b.id); }}><Pencil size={15} /></button></td>
            </tr>; })}</tbody></table>
        </details>;
      })}
      {!months.length && <Empty>No matching completed bookings.</Empty>}
      {quickOpen && <ArchiveEntryForm data={data} onClose={() => setQuickOpen(false)} onSave={saveQuick} />}
    </>}
    {selectedBooking && data.bookings.find((b) => b.id === selectedBooking) && <BookingDetailsModal
      booking={data.bookings.find((b) => b.id === selectedBooking)!} data={data} setData={setData} onDeleteCompleted={onDeleteCompleted}
      initialStatus={completeOnOpen ? "Completed" : undefined} onClose={() => setSelectedBooking(null)} />}
    {deleting && <Modal title="Delete booking?" onClose={() => setDeleting(null)}><p className="mb-5 text-sm text-[#aaa]">This permanently removes the booking.</p>
      <button className={primary} onClick={() => { setData((d) => ({ ...d, bookings: d.bookings.filter((b) => b.id !== deleting.id) })); setDeleting(null); }}>Delete booking</button></Modal>}
  </section>;
}

export function ClientsView({ data, setData, onClientArchive, onDeleteCompleted, onMergeVehicles, onDeleteVehicle, onChangeCoating, onMergeClients }: ViewProps & {
  onClientArchive?: (action: ClientArchiveAction) => Promise<void>; onDeleteCompleted?: (id: string) => Promise<void>;
  onMergeVehicles?: VehicleMerge;
  onDeleteVehicle?: VehicleDelete;
  onChangeCoating?: ChangeCoating;
  onMergeClients?: MergeClients;
}) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ClientSort>("name");
  const [direction, setDirection] = useState<"asc" | "desc">("asc");
  const [adding, setAdding] = useState(false);
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<string | null>(null);
  const [merging, setMerging] = useState<{ initialId?: string } | null>(null);
  const clients = data.clients.filter((client) => !client.deleted && !client.archived).map((client) => {
    const visits = data.bookings.filter((b) => b.clientId === client.id && b.status === "Completed" && !b.hidden).sort((a, b) => b.date.localeCompare(a.date));
    const revenue = visits.reduce((sum, b) => sum + bookingTotalPaid(b), 0);
    return { client, visits, revenue };
  }).filter(({ client }) => matchesClientSearch(client, search));
  const sortedClients = sortClients(clients, sort, direction);
  const booking = data.bookings.find((b) => b.id === selectedBooking);
  return <>
    <h1 className={heading}>Clients Overview</h1>
    <div className="my-7 flex flex-wrap gap-3">
      <label className={control + " flex min-w-52 flex-1 items-center gap-2"}><Search size={16} /><input placeholder="Search clients, vehicles or contacts. Separate with commas." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-transparent outline-none" /></label>
      <label className={control + " flex items-center gap-2"}>Sort by
        <select className="bg-[#1b1b1b] text-white" value={sort} onChange={(e) => setSort(e.target.value as ClientSort)}>
          {([["name", "Client name"], ["vehicles", "Number of vehicles"], ["vehicleName", "Vehicle name"], ["visits", "Visits"],
            ["revenue", "Lifetime revenue"], ["average", "Average ticket"], ["lastVisit", "Last visit"]] as const)
            .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button className={secondary} onClick={() => setDirection(d => d === "asc" ? "desc" : "asc")}>
        {direction === "asc" ? "Ascending ↑" : "Descending ↓"}
      </button>
      <button onClick={() => setAdding(true)} className={secondary}><Plus size={16} /> Add client</button>
      <button onClick={() => setMerging({})} className={secondary}>Merge clients</button>
    </div>
    <div className={panel + " divide-y divide-[#303030] xl:hidden"}>
      {sortedClients.map(({ client, visits, revenue }) => <article key={client.id} className="p-4 text-sm">
        <button onClick={() => setSelectedClient(client.id)} className="break-words text-left font-semibold hover:underline">{client.name}</button>
        <p className="mt-1 break-all text-xs text-[#aaa]">{client.email || client.fallbackEmail || formatPhone(client.phone) || "Missing contact"}</p>
        <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
          {[["Vehicles", clientVehicles(client).length], ["Visits", visits.length], ["Lifetime revenue", money(revenue)],
            ["Average ticket", money(visits.length ? revenue / visits.length : 0)], ["Last visit", visits[0] ? displayDate(visits[0].date) : "—"]].map(([label, value]) =>
            <div key={label}><dt className="text-[#999]">{label}</dt><dd className="mt-0.5 text-[#ddd]">{value}</dd></div>)}
        </dl>
      </article>)}
      {!clients.length && <Empty>No matching clients.</Empty>}
    </div>
    <div data-lenis-prevent="" aria-label="Client list"
      className={panel + " hidden xl:block"}>
      <table className="w-full table-fixed text-left text-sm">
      <thead className="sticky top-0 z-10 bg-[#1b1b1b] text-xs uppercase text-[#999]"><tr>{["Full name", "Vehicles", "Visits", "Lifetime revenue", "Average ticket", "Last visit"].map((s) => <th key={s} className="px-4 py-4">{s}</th>)}</tr></thead>
      <tbody>{sortedClients.map(({ client, visits, revenue }) => <tr key={client.id} onClick={() => setSelectedClient(client.id)} className="cursor-pointer border-t border-[#303030] hover:bg-[#292929]">
        <td className="break-words px-4 py-3"><button onClick={(e) => { e.stopPropagation(); setSelectedClient(client.id); }} className="text-left font-medium hover:underline">{client.name}</button><p className="break-all text-xs text-[#999]">{client.email || client.fallbackEmail}</p>
          {!client.email && !phoneKey(client.phone) && !client.emails?.some(Boolean) && !client.phones?.some((p) => !!phoneKey(p)) && <span className="text-xs text-amber-400">Missing contact</span>}</td>
        <td className="px-4 text-[#aaa]">{clientVehicles(client).length}</td><td className="px-4">{visits.length}</td><td className="px-4">{money(revenue)}</td>
        <td className="px-4">{money(visits.length ? revenue / visits.length : 0)}</td><td className="px-4 text-[#aaa]">{visits[0] ? displayDate(visits[0].date) : "—"}</td>

      </tr>)}</tbody>
    </table>{!clients.length && <Empty>No matching clients.</Empty>}</div>
    {adding && <ClientEditor client={null} onClose={() => setAdding(false)} onSave={(client) => {
      setData((d) => ({ ...d, clients: [...d.clients, client] })); setAdding(false); setSelectedClient(client.id);
    }} />}
    {selectedClient && <ClientProfileModal clientId={selectedClient} data={data} setData={setData} onClose={() => setSelectedClient(null)} onOpenBooking={setSelectedBooking} onMergeClient={() => { setMerging({ initialId: selectedClient }); setSelectedClient(null); }} onMergeVehicles={onMergeVehicles} onDeleteVehicle={onDeleteVehicle} onChangeCoating={onChangeCoating} />}
    {merging && <MergeClientsModal data={data} initialId={merging.initialId} onClose={() => setMerging(null)} onMerge={onMergeClients ?? (async selection => {
      setData(d => mergeLocalClients(d, selection));
    })} />}
    {booking && <BookingDetailsModal booking={booking} data={data} setData={setData} onDeleteCompleted={onDeleteCompleted} onClose={() => setSelectedBooking(null)} />}
  </>;
}

const catalogSections = ["Exterior", "Interior", "Protection"] as const;

function splitCatalogSections(groups: { title: string; items: string[] }[]) {
  const sections: Record<string, string[]> = { Exterior: [], Interior: [], Protection: [] };
  const other: typeof groups = [];
  for (const group of groups) {
    const title = group.title.toLowerCase();
    const section = title.includes("protection") ? "Protection" : title.includes("interior") || title.includes("deep cleaning") ? "Interior" : title.includes("exterior") ? "Exterior" : null;
    if (section) sections[section].push(...group.items);
    else other.push(group);
  }
  return { sections, other };
}

function CatalogEditor({ item, type, catalog, onClose, onSave }: { item: CatalogItem | null; type: CatalogItem["type"]; catalog: CatalogItem[]; onClose: () => void; onSave: (item: CatalogItem) => void }) {
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const description = String(form.get("description") ?? "").trim();
    const included: { title: string; items: string[] }[] = catalogSections.map(title => ({
      title, items: String(form.get("included-" + title) ?? "").split("\n").map(v => v.trim()).filter(Boolean),
    })).filter(group => group.items.length > 0);
    const other = String(form.get("otherIncluded") ?? "").split(/\n\s*\n/).filter(v => v.trim()).map(group => {
      const [title, ...lines] = group.trim().split("\n");
      return { title: title.trim(), items: lines.map(v => v.trim()).filter(Boolean) };
    });
    included.push(...other);
    const minutes = Number(form.get("minutes") ?? 0);
    onSave({ id: item?.id ?? makeId(), type, name: String(form.get("name")).trim(), description,
      bookingDescription: String(form.get("bookingDescription") ?? "").trim(),
      detailDescription: String(form.get("detailDescription") ?? "").trim(), included,
      category: type === "service" ? (form.get("category") === "paint" ? "paint" : "detailing") : undefined,
      price: Number(form.get("price")), quote: form.has("quote"), duration: String(form.get("duration") ?? item?.duration ?? ""),
      durationMinutes: minutes, enabled: item?.enabled ?? true,
      adminOnly: type === "service" ? form.has("adminOnly") : undefined,
      compatible: form.getAll("compatible").map(String), sortOrder: item?.sortOrder });
  }
  const template = defaultServiceSections.flatMap(s => s.services).find(s => s.title === item?.name);
  const grouped = splitCatalogSections(item?.included ?? template?.included ?? []);
  return <Modal hideScrollbar title={item ? "Edit catalog item" : "Add catalog item"} onClose={onClose}><form onSubmit={submit} className="space-y-4">
    <Field label="Name"><input required name="name" defaultValue={item?.name} className={control} /></Field>
    <Field label="Short booking description"><textarea name="bookingDescription" defaultValue={item?.bookingDescription ?? item?.description} className={control} /></Field>
    <Field label="Catalog description"><textarea name="description" defaultValue={item?.description} className={control} /></Field>
    {type === "service" && <>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="adminOnly" defaultChecked={item?.adminOnly} /> Allow admin booking when disabled for clients</label>
      <Field label="Services page description"><textarea name="detailDescription" defaultValue={item?.detailDescription ?? template?.description ?? item?.description} className={control} /></Field>
      <Field label="Category"><select name="category" defaultValue={item?.category ?? (defaultServiceSections[1].services.some(s => s.title === item?.name) ? "paint" : "detailing")} className={control}><option value="detailing">Detailing &amp; Cleaning</option><option value="paint">Paint Enhancement &amp; Correction</option></select></Field>
    </>}
    <fieldset className="space-y-3">
      <legend className="mb-2 text-sm text-[#bbb]">Included items</legend>
      {catalogSections.map(section => <Field key={section} label={section}>
        <textarea rows={4} name={"included-" + section} defaultValue={grouped.sections[section].join("\n")} placeholder="One item per line" className={control} />
      </Field>)}
      {grouped.other.length > 0 && <Field label="Other existing sections">
        <textarea rows={5} name="otherIncluded" defaultValue={grouped.other.map(g => [g.title, ...g.items].join("\n")).join("\n\n")} className={control} />
      </Field>}
    </fieldset>
    <Field label="Starting price (€)"><input required min="0" step="0.01" type="number" name="price" defaultValue={item?.price ?? 0} className={control} /></Field>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="quote" defaultChecked={item?.quote} /> Price upon quote</label>
    <Field label="Duration in minutes"><input required min="0" max="10080" step="1" type="number" name="minutes" defaultValue={item?.durationMinutes ?? (item?.duration ? durationLabelMinutes(item.duration) : 0)} className={control} /></Field>
    {type === "service" ? <Field label="Display duration"><input name="duration" defaultValue={item?.duration} className={control} /></Field> :
      <fieldset className="space-y-2"><legend className="mb-2 text-sm text-[#bbb]">Compatible services</legend>
        {catalog.filter((c) => c.type === "service").map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="compatible" value={c.id} defaultChecked={item?.compatible.includes(c.id)} />{c.name}</label>)}
      </fieldset>}
    <button className={primary}>Save item</button>
  </form></Modal>;
}

export function CatalogCards({ items, catalog, type, busy, pendingId, onToggle, onEdit, onDelete }: {
  items: CatalogItem[];
  catalog: CatalogItem[];
  type: CatalogItem["type"];
  busy?: boolean;
  pendingId?: string;
  onToggle: (item: CatalogItem) => void;
  onEdit: (item: CatalogItem) => void;
  onDelete?: (item: CatalogItem) => void;
}) {
  return <>
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => <article key={item.id} aria-busy={pendingId === item.id} className={panel + " flex flex-col p-5"}>
        <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold">{item.name}</h2>
          <button role="switch" aria-checked={item.enabled} aria-label={"Enable " + item.name} disabled={busy} onClick={() => onToggle(item)}
            className={"h-6 w-11 shrink-0 rounded-full p-1 transition-colors " + (item.enabled ? "bg-green-500" : "bg-[#555]") + " disabled:opacity-60"}>{pendingId === item.id ? <Loader2 aria-hidden="true" size={16} className="mx-auto motion-safe:animate-spin" /> : <span className={"block size-4 rounded-full bg-white transition-transform " + (item.enabled ? "translate-x-5" : "")} />}</button>
        </div>
        <p className="mt-1 text-sm text-green-400">{item.quote ? "Upon quote" : "From " + money(item.price)}</p>
        {pendingId === item.id && <p role="status" className="mt-1 text-xs text-neutral-300">{item.enabled ? "Disabling…" : "Enabling…"}</p>}
        {!item.enabled && item.adminOnly && <p className="mt-1 text-xs text-amber-300">Disabled for clients · Admin booking</p>}
        <p className="mt-4 text-sm text-[#aaa]">{item.description}</p>
        <div className="mt-5">
          <p className="text-xs uppercase text-[#999]">{type === "addon" ? "Compatible services" : "Estimated duration"}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {type === "addon" ? item.compatible.map((id) => <span key={id} className="rounded border border-[#393939] px-2 py-1 text-xs text-[#aaa]">{catalog.find((c) => c.id === id)?.name ?? "Removed service"}</span>) :
              <span className="rounded border border-[#393939] px-2 py-1 text-xs text-[#aaa]">{item.duration}</span>}
          </div>
        </div>
        <div className="mt-auto flex justify-end gap-4 pt-5 text-sm">
          <button disabled={busy} onClick={() => onEdit(item)} className="flex items-center gap-1 hover:text-white"><Pencil size={14} /> Edit</button>
          {onDelete && <button disabled={busy} onClick={() => onDelete(item)} className="flex items-center gap-1 text-red-400"><Trash2 size={14} /> Delete</button>}
        </div>
      </article>)}
    </div>
    {!items.length && <Empty>No catalog items yet.</Empty>}
  </>;
}

export function CatalogView({ data, setData }: ViewProps & { onReview?: unknown }) {
  const [type, setType] = useState<CatalogItem["type"]>("addon");
  const [editing, setEditing] = useState<CatalogItem | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<CatalogItem | null>(null);
  const items = data.catalog.filter((item) => item.type === type);
  return <>
    <h1 className={heading}>Catalog &amp; Services</h1>
    <div className="my-5 flex flex-wrap items-center gap-2">
      {([["addon", "Add-ons Management"], ["service", "Core Services & Pricing"]] as const).map(([key, label]) =>
        <button key={key} onClick={() => setType(key)} className={type === key ? secondary : "px-3 py-2 text-sm text-[#999] hover:text-white"}>{label}</button>)}
      <button onClick={() => setEditing(null)} className={secondary + " ml-auto"}><Plus size={16} /> Add {type === "addon" ? "add-on" : "service"}</button>
    </div>
    <CatalogCards items={items} catalog={data.catalog} type={type}
      onToggle={(item) => setData((d) => ({ ...d, catalog: d.catalog.map((c) => c.id === item.id ? { ...c, enabled: !c.enabled } : c) }))}
      onEdit={setEditing} onDelete={setDeleting} />
    {editing !== undefined && <CatalogEditor item={editing} type={type} catalog={data.catalog} onClose={() => setEditing(undefined)} onSave={(item) => {
      setData((d) => ({ ...d, catalog: editing ? d.catalog.map((c) => c.id === item.id ? item : c) : [...d.catalog, item] }));
      setEditing(undefined);
    }} />}
    {deleting && <Modal title="Delete catalog item?" onClose={() => setDeleting(null)}><p className="mb-5 text-sm text-[#aaa]">Remove {deleting.name} from the catalog?</p>
      <button className={primary} onClick={() => { setData((d) => ({ ...d, catalog: d.catalog.filter((c) => c.id !== deleting.id).map((c) => ({ ...c, compatible: c.compatible.filter((id) => id !== deleting.id) })) })); setDeleting(null); }}>Delete item</button>
    </Modal>}
  </>;
}

import { useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { addDays, format, parseISO, startOfMonth, subMonths, subWeeks } from "date-fns";
import { Download, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { type AdminData, type AdminBooking, type AdminClient, type CatalogItem, type QuickCompletedEntry, type BookingVisibilityAction, type ClientArchiveAction, bookingVehicle, clientVehicles, dateKey, makeId, money, todayKey } from "@/lib/testingAdminData";
import { control, Empty, Field, heading, Modal, panel, primary, secondary, StatusBadge } from "./AdminUI";
import { ClientEditor, ClientProfileModal } from "./ClientDetailsModal";
import { ArchiveEntryForm } from "./ArchiveEntryForm";
import { BookingDetailsModal } from "./BookingDetailsModal";
import { formatPhone, phoneKey, matchingClients } from "@/lib/clientContact";
import { durationLabelMinutes } from "@/lib/bookingSchedule";
import { ClientReviewQueue, type ReviewHandler } from "./ClientReviewQueue";

type ViewProps = { data: AdminData; setData: Dispatch<SetStateAction<AdminData>> };
const clientFor = (data: AdminData, id: string) => data.clients.find((client) => client.id === id);
const displayDate = (date: string) => format(parseISO(date), "dd MMM yyyy");
const displayTime = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return String(hours % 12 || 12).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") + (hours >= 12 ? " PM" : " AM");
};

export function Dashboard({ data, onBookings }: { data: AdminData; onBookings: () => void }) {
  const [period, setPeriod] = useState<"Weeks" | "Months">("Weeks");
  const now = new Date();
  const completed = data.bookings.filter((booking) => booking.status === "Completed" && !booking.hidden);
  const monthStart = dateKey(startOfMonth(now));
  const monthBookings = completed.filter((booking) => booking.date >= monthStart && booking.date <= todayKey());
  const revenue = monthBookings.reduce((sum, booking) => sum + booking.price, 0);
  const upcoming = data.bookings.filter((booking) => booking.status !== "Completed" && booking.date >= todayKey());
  const pending = data.bookings.filter((booking) => booking.status === "Pending");
  const tomorrow = dateKey(addDays(now, 1));
  const next = upcoming.filter((booking) => booking.date === tomorrow).sort((a, b) => a.time.localeCompare(b.time));
  const chart = useMemo(() => {
    const current = new Date();
    const count = period === "Weeks" ? 4 : 6;
    return Array.from({ length: count }, (_, index) => {
      const offset = count - 1 - index;
      const end = period === "Weeks" ? addDays(current, -offset * 7) : subMonths(current, offset);
      const start = period === "Weeks" ? addDays(subWeeks(current, offset + 1), 1) : startOfMonth(end);
      const endKey = period === "Weeks" ? dateKey(end) : dateKey(new Date(end.getFullYear(), end.getMonth() + 1, 0));
      const total = completed.filter((booking) => booking.date >= dateKey(start) && booking.date <= endKey).reduce((sum, booking) => sum + booking.price, 0);
      return { label: period === "Weeks" ? "Week " + (index + 1) : format(end, "MMM yyyy"), total };
    });
  }, [period, completed]);
  const metrics = [
    { label: "MTD Revenue", value: money(revenue), note: "Completed bookings this month", color: "text-green-400" },
    { label: "Upcoming Appointments", value: upcoming.length, note: "From today onward", color: "text-green-400" },
    { label: "Average Ticket Size", value: money(monthBookings.length ? revenue / monthBookings.length : 0), note: "This month", color: "text-green-400" },
    { label: "Pending Requests", value: pending.length, note: "Action required: confirm or reschedule", color: "text-amber-400" },
  ];
  return <>
    <h1 className={heading}>Dashboard Overview</h1>
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((metric, i) => <div key={metric.label} className={panel + " p-5 " + (i === 3 ? "border-amber-500/60" : "")}>
        <p className="text-sm text-[#999]">{metric.label}</p>
        <p className="mt-2 text-3xl font-medium">{metric.value}</p>
        <p className={"mt-2 text-xs " + metric.color}>{metric.note}</p>
      </div>)}
    </div>
    <section className={panel + " mt-10 p-4 sm:p-6"}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h2 className="text-base font-semibold uppercase">Earning progression</h2><p className="mt-1 text-xs text-[#999]">Revenue earned per period</p></div>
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
            <XAxis dataKey="label" stroke="#999" tick={{ fontSize: 11 }} />
            <YAxis stroke="#999" tick={{ fontSize: 11 }} tickFormatter={(value: number) => money(value)} width={65} />
            <Tooltip formatter={(value: number) => [money(value), "Revenue"]} contentStyle={{ background: "#222", border: "1px solid #444", borderRadius: 6 }} />
            <Area type="monotone" dataKey="total" stroke="#31bed2" strokeWidth={2} fill="url(#adminRevenue)" isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
    <section className={panel + " mt-8 max-w-xl p-5"}>
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold uppercase">Tomorrow’s appointments</h2><button onClick={onBookings} className="text-xs text-[#aaa] hover:text-white">View all →</button></div>
      {next.length ? next.map((booking) => <div key={booking.id} className="flex items-center justify-between gap-4 border-b border-[#303030] py-3 last:border-0">
        <div><p className="text-sm font-medium">{clientFor(data, booking.clientId)?.name ?? "Unknown client"}</p><p className="text-xs text-[#999]">{booking.service}</p></div>
        <span className="shrink-0 text-sm">{displayTime(booking.time)}</span>
      </div>) : <p className="pt-4 text-sm text-[#999]">No appointments tomorrow.</p>}
    </section>
  </>;
}

function exportArchive(data: AdminData) {
  const rows = [["Full name", "Vehicle", "Price paid", "Tip", "Date", "Phone", "Email", "Receipt"],
    ...data.bookings.filter((b) => b.status === "Completed" && !b.hidden).map((b) => {
      const client = clientFor(data, b.clientId);
      return [client?.name ?? "", bookingVehicle(data, b), String(b.price), String(b.tip ?? 0), b.date, formatPhone(client?.phone), client?.email ?? "", b.receipt ? "Yes" : "No"];
    })];
  const csv = rows.map((row) => row.map((value) => '"' + value.replace(/"/g, '""').replace(/^[=+@-]/, "'$&") + '"').join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = "testing-bookings.csv"; link.click();
  URL.revokeObjectURL(url);
}

export function BookingsView({ data, setData, onNew, onQuickEntry, onVisibility, onDeleteCompleted }: ViewProps & {
  onNew: () => void; onQuickEntry?: (entry: QuickCompletedEntry) => Promise<void>;
  onVisibility?: (action: BookingVisibilityAction) => Promise<void>;
  onDeleteCompleted?: (id: string) => Promise<void>;
}) {
  const [tab, setTab] = useState<"active" | "archive">("active");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [deleting, setDeleting] = useState<AdminBooking | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<string | null>(null);
  const [quickOpen, setQuickOpen] = useState(false);
  const [showHidden, setShowHidden] = useState(false);
  const [visibilityBusy, setVisibilityBusy] = useState(false);
  const [visibilityError, setVisibilityError] = useState("");
  async function restore(action: BookingVisibilityAction) {
    setVisibilityBusy(true); setVisibilityError("");
    try {
      if (onVisibility) await onVisibility(action);
      else setData((d) => ({ ...d, bookings: d.bookings.map((b) =>
        action.action === "restore_all" || b.id === action.id ? { ...b, hidden: false } : b) }));
      if (action.action === "restore_all") setShowHidden(false);
    } catch (e) { setVisibilityError(e instanceof Error ? e.message : "Could not restore bookings."); }
    finally { setVisibilityBusy(false); }
  }
  async function saveQuick(entry: QuickCompletedEntry) {
    if (onQuickEntry) await onQuickEntry(entry);
    else {
      const matches = matchingClients(data.clients.filter((c) => !!c.reentry === !!entry.reentry && (entry.reentry || !c.archived)), entry.email, entry.phone);
      if (matches.length > 1) throw new Error("The phone and email match different clients.");
      const existing = matches[0];
      const clientId = existing?.id ?? makeId();
      const vehicles = existing ? clientVehicles(existing) : [];
      const vehicle = vehicles.find((v) => v.name.trim().toLowerCase() === entry.vehicle.toLowerCase())
        ?? { id: makeId(), name: entry.vehicle, color: "", plate: "", notes: "" };
      const updatedVehicles = vehicles.some((v) => v.id === vehicle.id) ? vehicles : [...vehicles, vehicle];
      const client = existing ? { ...existing, phone: existing.phone || entry.phone, email: existing.email || entry.email,
        phones: [...new Set([...(existing.phones ?? []), entry.phone].filter(Boolean))],
        emails: [...new Set([...(existing.emails ?? []), entry.email].filter(Boolean))], vehicles: updatedVehicles }
        : { id: clientId, name: entry.name, phone: entry.phone, email: entry.email, vehicle: entry.vehicle, vehicles: updatedVehicles, reentry: !!entry.reentry };
      const booking: AdminBooking = { id: entry.id, clientId, vehicleId: vehicle.id, vehicleName: entry.vehicle,
        service: entry.service || "Not recorded", serviceId: entry.serviceId, date: entry.date, time: "12:00",
        dateOnly: true, price: entry.price, tip: entry.tip, duration: "Not recorded", status: "Completed",
        receipt: false, notes: "", addons: [] };
      setData((d) => ({ ...d, clients: existing ? d.clients.map((c) => c.id === clientId ? client : c) : [...d.clients, client],
        bookings: [...d.bookings, booking] }));
    }
    setShowHidden(false); setSearch("");
  }
  const active = data.bookings.filter((b) => b.status !== "Completed");
  const completed = data.bookings.filter((b) => b.status === "Completed" && !b.hidden);
  const hidden = data.bookings.filter((b) => b.status === "Completed" && b.hidden);
  const matches = (b: AdminBooking) => [clientFor(data, b.clientId)?.name, bookingVehicle(data, b), b.service].join(" ").toLowerCase().includes(search.toLowerCase());
  const shown = active.filter((b) => matches(b) && (filter === "All" || b.status === filter)).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const archive = (showHidden ? hidden : completed).filter(matches).sort((a, b) => b.date.localeCompare(a.date));
  const months = [...new Set(archive.map((b) => b.date.slice(0, 7)))];
  return <>
    <h1 className={heading}>Bookings &amp; Revenue Hub</h1>
    <div className="mt-5 flex flex-wrap gap-2">{([["active", "Active & Pending Bookings"], ["archive", "Completed Bookings Archive"]] as const).map(([key, label]) =>
      <button key={key} onClick={() => setTab(key)} className={tab === key ? secondary : "px-3 py-2 text-sm text-[#999] hover:text-white"}>{label}</button>)}</div>
    {tab === "active" ? <>
      <div className="mt-8 grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[["Total Bookings", active.length, "text-[#aaa]"], ["Pending Bookings", active.filter((b) => b.status === "Pending").length, "text-amber-400"], ["Confirmed Bookings", active.filter((b) => b.status === "Confirmed").length, "text-sky-400"], ["Completed Bookings", completed.length, "text-green-400"]].map(([label, count, color]) =>
          <div className={panel + " p-5"} key={label}><p className={"text-sm " + color}>{label}</p><p className="mt-2 text-3xl">{count}</p></div>)}
      </div>
      <div className="my-4 flex flex-wrap gap-2">
        <label className={control + " flex min-w-52 flex-1 items-center gap-2"}><Search size={16} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by client, vehicle, or service..." className="w-full bg-transparent outline-none" /></label>
        <select aria-label="Filter bookings" value={filter} onChange={(e) => setFilter(e.target.value)} className={control}>{["All", "Pending", "Confirmed"].map((s) => <option key={s}>{s}</option>)}</select>
        <button className={secondary} onClick={onNew}><Plus size={16} /> Add booking</button>
      </div>
      <div className={panel + " overflow-x-auto"}>
        <table className="w-full min-w-[760px] text-left text-sm"><thead className="border-b border-[#333] text-xs uppercase text-[#999]"><tr>{["Full name", "Vehicle", "Service", "Est. hours", "Est. price", "Date", "Status", "Actions"].map((label) => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}</tr></thead>
          <tbody>{shown.map((b) => <tr key={b.id} onClick={() => setSelectedBooking(b.id)} className="cursor-pointer border-b border-[#303030] last:border-0 hover:bg-[#292929]">
            <td className="px-4 py-4 font-medium"><button className="text-left hover:underline" onClick={(e) => { e.stopPropagation(); setSelectedBooking(b.id); }}>{clientFor(data, b.clientId)?.name ?? "Unknown"}</button></td><td className="px-4 text-[#aaa]">{bookingVehicle(data, b)}</td>
            <td className="px-4">{b.service}</td><td className="px-4 text-[#aaa]">{Math.round((b.estimatedMinutes ?? durationLabelMinutes(b.duration)) / 60 * 100) / 100} h</td><td className="px-4">{money(b.price)}</td><td className="whitespace-nowrap px-4 text-[#aaa]">{displayDate(b.date)} {b.time}</td>
            <td className="px-4"><StatusBadge status={b.status} /></td><td className="px-4"><div className="flex gap-2">
              <button aria-label="Edit booking" onClick={(e) => { e.stopPropagation(); setSelectedBooking(b.id); }} className="text-[#aaa] hover:text-white"><Pencil size={16} /></button>
              <button aria-label="Delete booking" onClick={(e) => { e.stopPropagation(); setDeleting(b); }} className="text-red-400 hover:text-red-300"><Trash2 size={16} /></button>
            </div></td>
          </tr>)}</tbody></table>
        {!shown.length && <Empty>No matching bookings.</Empty>}
      </div>
    </> : <>
      <div className="my-5 flex flex-wrap gap-3">
        <input placeholder="Search completed bookings..." value={search} onChange={(e) => setSearch(e.target.value)} className={control + " min-w-48 flex-1"} />
        <button onClick={() => setShowHidden(!showHidden)} className={secondary}>{showHidden ? "Back to archive" : `Hidden bookings (${hidden.length})`}</button>
        {showHidden ? <button disabled={visibilityBusy} onClick={() => restore({ action: "restore_all" })} className={secondary}>Restore all</button> : <>
          <button onClick={() => exportArchive(data)} className={secondary}><Download size={16} /> Export CSV</button>
          <button onClick={() => setQuickOpen(true)} className={primary}><Plus size={16} /> Add completed booking</button>
        </>}
      </div>
      {visibilityError && <p role="alert" className="mb-4 text-sm text-red-400">{visibilityError}</p>}
      {showHidden && <p className="mb-4 text-sm text-[#aaa]">Hidden bookings remain stored and can be restored at any time.</p>}
      {months.map((month) => {
        const entries = archive.filter((b) => b.date.startsWith(month));
        return <details key={month} open className={panel + " mb-5 overflow-x-auto"}>
          <summary className="cursor-pointer p-4 font-semibold">{format(parseISO(month + "-01"), "MMMM yyyy")} <span className="float-right text-sm text-sky-400">Total {money(entries.reduce((sum, b) => sum + b.price, 0))}</span></summary>
          <table className="w-full min-w-[700px] text-left text-sm"><thead className="text-xs uppercase text-[#999]"><tr>{["Full name", "Vehicle", "Price paid", "Tip", "Date", "Phone", "Email", "Receipt", ""].map((s, i) => <th key={i} className="px-4 py-3">{s}</th>)}</tr></thead>
            <tbody>{entries.map((b) => { const client = clientFor(data, b.clientId); return <tr key={b.id} onClick={() => setSelectedBooking(b.id)} className="cursor-pointer border-t border-[#303030] hover:bg-[#292929]">
              <td className="px-4 py-3"><button className="text-left font-medium hover:underline" onClick={(e) => { e.stopPropagation(); setSelectedBooking(b.id); }}>{client?.name ?? "Unknown client"}</button></td>
              {[bookingVehicle(data, b), money(b.price), money(b.tip ?? 0), displayDate(b.date), formatPhone(client?.phone), client?.email, b.receipt ? "Yes" : "No"].map((value, i) => <td key={i} className="px-4 py-3 text-[#ccc]">{value}</td>)}
              <td className="px-4">{showHidden ? <button disabled={visibilityBusy} className="text-sm text-sky-400 hover:text-white" onClick={(e) => { e.stopPropagation(); restore({ action: "restore", id: b.id }); }}>Restore</button> : <button aria-label="Edit completed booking" onClick={(e) => { e.stopPropagation(); setSelectedBooking(b.id); }}><Pencil size={15} /></button>}</td>
            </tr>; })}</tbody></table>
        </details>;
      })}
      {!months.length && <Empty>{showHidden ? "No hidden bookings." : "No completed bookings."}</Empty>}
      {quickOpen && <ArchiveEntryForm data={data} onClose={() => setQuickOpen(false)} onSave={saveQuick} />}
    </>}
    {selectedBooking && data.bookings.find((b) => b.id === selectedBooking) && <BookingDetailsModal
      booking={data.bookings.find((b) => b.id === selectedBooking)!} data={data} setData={setData} onDeleteCompleted={onDeleteCompleted}
      onClose={() => setSelectedBooking(null)} />}
    {deleting && <Modal title="Delete booking?" onClose={() => setDeleting(null)}><p className="mb-5 text-sm text-[#aaa]">This removes the booking from this demo session.</p>
      <button className={primary} onClick={() => { setData((d) => ({ ...d, bookings: d.bookings.filter((b) => b.id !== deleting.id) })); setDeleting(null); }}>Delete booking</button></Modal>}
  </>;
}

export function ClientsView({ data, setData, onClientArchive, onDeleteCompleted }: ViewProps & {
  onClientArchive?: (action: ClientArchiveAction) => Promise<void>; onDeleteCompleted?: (id: string) => Promise<void>;
}) {
  const [archived, setArchived] = useState(false);
  const [archiveBusy, setArchiveBusy] = useState(false);
  const [archiveError, setArchiveError] = useState("");
  const [confirmPromote, setConfirmPromote] = useState(false);
  const reentryCount = data.clients.filter((c) => c.reentry && !c.deleted).length;
  async function restoreClient(action: ClientArchiveAction) {
    setArchiveBusy(true); setArchiveError("");
    try {
      if (onClientArchive) await onClientArchive(action);
      else setData((d) => ({ ...d, clients: d.clients.map((c) => action.action === "promote_reentry" ? { ...c, reentry: false }
        : action.action === "restore_all" || c.id === action.id ? { ...c, archived: false } : c) }));
      if (action.action === "restore_all") setArchived(false);
      if (action.action === "promote_reentry") setConfirmPromote(false);
    } catch (e) { setArchiveError(e instanceof Error ? e.message : "Could not restore client."); }
    finally { setArchiveBusy(false); }
  }
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(false);
  const [selectedClient, setSelectedClient] = useState<string | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<string | null>(null);
  const clients = data.clients.filter((client) => !client.deleted && !!client.archived === archived).map((client) => {
    const visits = data.bookings.filter((b) => b.clientId === client.id && b.status === "Completed" && !b.hidden).sort((a, b) => b.date.localeCompare(a.date));
    const revenue = visits.reduce((sum, b) => sum + b.price, 0);
    return { client, visits, revenue };
  }).filter(({ client }) => [client.name, ...clientVehicles(client).map((v) => v.name), client.phone, client.email].join(" ").toLowerCase().includes(search.toLowerCase()) ||
    (!!phoneKey(search) && [client.phone, ...(client.phones ?? [])].some((p) => phoneKey(p).includes(phoneKey(search)))));
  const booking = data.bookings.find((b) => b.id === selectedBooking);
  return <>
    <h1 className={heading}>Clients Overview</h1>
    <div className="mt-5 flex flex-wrap gap-2">
      <button onClick={() => setArchived(false)} className={!archived ? secondary : "px-3 py-2 text-sm text-[#999]"}>Active clients</button>
      <button onClick={() => setArchived(true)} className={archived ? secondary : "px-3 py-2 text-sm text-[#999]"}>Archived clients ({data.clients.filter((c) => c.archived && !c.deleted).length})</button>
      {archived && <button disabled={archiveBusy} onClick={() => restoreClient({ action: "restore_all" })} className={secondary}>Restore all</button>}
      {!archived && reentryCount > 0 && <button onClick={() => setConfirmPromote(!confirmPromote)} className={secondary}>Activate 2026 group</button>}
    </div>
    {confirmPromote && !archived && <div className="mt-4 rounded-md border border-amber-500/30 p-4 text-sm">
      <p>Activate the {reentryCount} re-entered clients for normal contact matching? First review the group and remove or resolve conflicting legacy profiles. This will not delete any clients.</p>
      <div className="mt-3 flex gap-2"><button disabled={archiveBusy} onClick={() => restoreClient({ action: "promote_reentry" })} className={primary}>Confirm activation</button>
        <button onClick={() => setConfirmPromote(false)} className={secondary}>Cancel</button></div>
    </div>}
    {archiveError && <p role="alert" className="mt-3 text-sm text-red-400">{archiveError}</p>}
    <div className="my-7 flex flex-wrap gap-3">
      <label className={control + " flex min-w-52 flex-1 items-center gap-2"}><Search size={16} /><input placeholder="Search by client name, vehicle, or phone..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-transparent outline-none" /></label>
      {!archived && <button onClick={() => setAdding(true)} className={secondary}><Plus size={16} /> Add client</button>}
    </div>
    <div className={panel + " overflow-x-auto"}><table className="w-full min-w-[650px] text-left text-sm">
      <thead className="text-xs uppercase text-[#999]"><tr>{["Full name", "Vehicles", "Visits", "Lifetime revenue", "Average ticket", "Last visit", ...(archived ? [""] : [])].map((s) => <th key={s} className="px-4 py-4">{s}</th>)}</tr></thead>
      <tbody>{clients.map(({ client, visits, revenue }) => <tr key={client.id} onClick={() => setSelectedClient(client.id)} className="cursor-pointer border-t border-[#303030] hover:bg-[#292929]">
        <td className="px-4 py-3"><button onClick={(e) => { e.stopPropagation(); setSelectedClient(client.id); }} className="text-left font-medium hover:underline">{client.name}</button><p className="text-xs text-[#999]">{client.email}</p>
          {client.reentry && <span className="text-xs text-sky-400">2026 re-entry</span>}
          {!client.email && !phoneKey(client.phone) && !client.emails?.some(Boolean) && !client.phones?.some((p) => !!phoneKey(p)) && <span className="text-xs text-amber-400">Missing contact</span>}</td>
        <td className="px-4 text-[#aaa]">{clientVehicles(client).length}</td><td className="px-4">{visits.length}</td><td className="px-4">{money(revenue)}</td>
        <td className="px-4">{money(visits.length ? revenue / visits.length : 0)}</td><td className="px-4 text-[#aaa]">{visits[0] ? displayDate(visits[0].date) : "—"}</td>
        {archived && <td className="px-4"><button disabled={archiveBusy} className="text-sky-400 hover:text-white" onClick={(e) => { e.stopPropagation(); restoreClient({ action: "restore", id: client.id }); }}>Restore</button></td>}
      </tr>)}</tbody>
    </table>{!clients.length && <Empty>No matching clients.</Empty>}</div>
    {adding && <ClientEditor client={null} onClose={() => setAdding(false)} onSave={(client) => {
      setData((d) => ({ ...d, clients: [...d.clients, client] })); setAdding(false); setSelectedClient(client.id);
    }} />}
    {selectedClient && !booking && <ClientProfileModal clientId={selectedClient} data={data} setData={setData} onClose={() => setSelectedClient(null)} onOpenBooking={setSelectedBooking} />}
    {booking && <BookingDetailsModal booking={booking} data={data} setData={setData} onDeleteCompleted={onDeleteCompleted} onClose={() => setSelectedBooking(null)} />}
  </>;
}

function CatalogEditor({ item, type, catalog, onClose, onSave }: { item: CatalogItem | null; type: CatalogItem["type"]; catalog: CatalogItem[]; onClose: () => void; onSave: (item: CatalogItem) => void }) {
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({ id: item?.id ?? makeId(), type, name: String(form.get("name")).trim(), description: String(form.get("description")).trim(),
      price: Number(form.get("price")), quote: form.has("quote"), duration: String(form.get("duration") ?? ""), enabled: item?.enabled ?? true,
      compatible: form.getAll("compatible").map(String) });
  }
  return <Modal title={item ? "Edit catalog item" : "Add catalog item"} onClose={onClose}><form onSubmit={submit} className="space-y-4">
    <Field label="Name"><input required name="name" defaultValue={item?.name} className={control} /></Field>
    <Field label="Description"><textarea required name="description" defaultValue={item?.description} className={control} /></Field>
    <Field label="Starting price (€)"><input required min="0" type="number" name="price" defaultValue={item?.price ?? 0} className={control} /></Field>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="quote" defaultChecked={item?.quote} /> Price upon quote</label>
    {type === "service" ? <Field label="Estimated duration"><input required name="duration" defaultValue={item?.duration} className={control} /></Field> :
      <fieldset className="space-y-2"><legend className="mb-2 text-sm text-[#bbb]">Compatible services</legend>
        {catalog.filter((c) => c.type === "service").map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" name="compatible" value={c.id} defaultChecked={item?.compatible.includes(c.id)} />{c.name}</label>)}
      </fieldset>}
    <button className={primary}>Save item</button>
  </form></Modal>;
}

export function CatalogView({ data, setData, onReview }: ViewProps & { onReview?: ReviewHandler }) {
  const [type, setType] = useState<CatalogItem["type"]>("addon");
  const [review, setReview] = useState(false);
  const [editing, setEditing] = useState<CatalogItem | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<CatalogItem | null>(null);
  const items = data.catalog.filter((item) => item.type === type);
  const reviewClient: ReviewHandler = onReview ?? (async (action, source, target) => {
    setData((d) => {
      if (action === "dismiss") return { ...d, dismissedClientMatches: [...(d.dismissedClientMatches ?? []), [source, target]] };
      if (action === "resolve_import" || action === "keep_import_separate") return { ...d, clientImportReviews: d.clientImportReviews?.filter((r) => r.id !== source) };
      const from = d.clients.find((c) => c.id === source);
      return { ...d, clients: d.clients.filter((c) => c.id !== source).map((c) => c.id === target && from
        ? { ...c, vehicles: [...clientVehicles(c), ...clientVehicles(from)], emails: [...(c.emails ?? []), from.email, ...(from.emails ?? [])], phones: [...(c.phones ?? []), from.phone, ...(from.phones ?? [])] } : c),
        bookings: d.bookings.map((b) => b.clientId === source ? { ...b, clientId: target } : b) };
    });
  });
  return <>
    <h1 className={heading}>Catalog &amp; Services</h1>
    <div className="my-5 flex flex-wrap items-center gap-2">
      {([["addon", "Add-ons Management"], ["service", "Core Services & Pricing"]] as const).map(([key, label]) =>
        <button key={key} onClick={() => { setType(key); setReview(false); }} className={!review && type === key ? secondary : "px-3 py-2 text-sm text-[#999] hover:text-white"}>{label}</button>)}
      <button onClick={() => setReview(true)} className={review ? secondary : "px-3 py-2 text-sm text-[#999] hover:text-white"}>Client review</button>
      {!review && <button onClick={() => setEditing(null)} className={secondary + " ml-auto"}><Plus size={16} /> Add {type === "addon" ? "add-on" : "service"}</button>}
    </div>
    {review ? <ClientReviewQueue data={data} onReview={reviewClient} onSaveClient={(client) => setData((d) => ({ ...d, clients: d.clients.map((c) => c.id === client.id ? client : c) }))} /> : <>
    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => <article key={item.id} className={panel + " flex flex-col p-5"}>
        <div className="flex items-start justify-between gap-3"><h2 className="text-lg font-semibold">{item.name}</h2>
          <button role="switch" aria-checked={item.enabled} aria-label={"Enable " + item.name} onClick={() => setData((d) => ({ ...d, catalog: d.catalog.map((c) => c.id === item.id ? { ...c, enabled: !c.enabled } : c) }))}
            className={"h-6 w-11 shrink-0 rounded-full p-1 transition-colors " + (item.enabled ? "bg-green-500" : "bg-[#555]")}><span className={"block size-4 rounded-full bg-white transition-transform " + (item.enabled ? "translate-x-5" : "")} /></button>
        </div>
        <p className="mt-1 text-sm text-green-400">{item.quote ? "Upon quote" : "From " + money(item.price)}</p>
        <p className="mt-4 text-sm text-[#aaa]">{item.description}</p>
        <div className="mt-5">
          <p className="text-xs uppercase text-[#999]">{type === "addon" ? "Compatible services" : "Estimated duration"}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {type === "addon" ? item.compatible.map((id) => <span key={id} className="rounded border border-[#393939] px-2 py-1 text-xs text-[#aaa]">{data.catalog.find((c) => c.id === id)?.name ?? "Removed service"}</span>) :
              <span className="rounded border border-[#393939] px-2 py-1 text-xs text-[#aaa]">{item.duration}</span>}
          </div>
        </div>
        <div className="mt-auto flex justify-end gap-4 pt-5 text-sm">
          <button onClick={() => setEditing(item)} className="flex items-center gap-1 hover:text-white"><Pencil size={14} /> Edit</button>
          <button onClick={() => setDeleting(item)} className="flex items-center gap-1 text-red-400"><Trash2 size={14} /> Delete</button>
        </div>
      </article>)}
    </div>
    {!items.length && <Empty>No catalog items yet.</Empty>}
    {editing !== undefined && <CatalogEditor item={editing} type={type} catalog={data.catalog} onClose={() => setEditing(undefined)} onSave={(item) => {
      setData((d) => ({ ...d, catalog: editing ? d.catalog.map((c) => c.id === item.id ? item : c) : [...d.catalog, item] }));
      setEditing(undefined);
    }} />}
    {deleting && <Modal title="Delete catalog item?" onClose={() => setDeleting(null)}><p className="mb-5 text-sm text-[#aaa]">Remove {deleting.name} from the catalog?</p>
      <button className={primary} onClick={() => { setData((d) => ({ ...d, catalog: d.catalog.filter((c) => c.id !== deleting.id).map((c) => ({ ...c, compatible: c.compatible.filter((id) => id !== deleting.id) })) })); setDeleting(null); }}>Delete item</button>
    </Modal>}</>}
  </>;
}

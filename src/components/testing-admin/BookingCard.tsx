import { Pencil, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { bookingClientName, bookingVehicle, money, type AdminBooking, type AdminData, type BookingStatus } from "@/lib/testingAdminData";
import { durationLabelMinutes } from "@/lib/bookingSchedule";
import { formatPhone } from "@/lib/clientContact";
import { needsCompletionDetails } from "@/lib/bookingStatus";
import { StatusBadge } from "./AdminUI";

const columns = "xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1.5fr)_4.5rem_5.5rem_8.5rem_6.5rem_4.5rem]";
const statuses: BookingStatus[] = ["Pending", "Confirmed", "Completed"];
const selectedStyles: Record<BookingStatus, string> = {
  Pending: "border-amber-500/45 bg-amber-500/10 text-amber-300",
  Confirmed: "border-sky-500/45 bg-sky-500/10 text-sky-300",
  Completed: "border-green-500/45 bg-green-500/10 text-green-300",
};

export function BookingListHeader() {
  return <div aria-hidden="true" className={"hidden gap-x-3 border-b border-[#333] bg-[#202121] px-4 py-3 text-[11px] font-medium uppercase tracking-wide text-[#999] xl:grid " + columns}>
    {["Full name", "Vehicle", "Service", "Est. hours", "Price", "Date", "Status", "Actions"].map(label => <span key={label}>{label}</span>)}
  </div>;
}

function Cell({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return <div className={"min-w-0 " + className}>
    <span className="mb-1 block text-[11px] font-medium uppercase tracking-wide text-[#999] xl:sr-only">{label}</span>
    {children}
  </div>;
}

export function BookingCard({ booking, data, onEdit, onDelete, onStatus }: {
  booking: AdminBooking; data: AdminData; onEdit: () => void; onDelete?: () => void;
  onStatus: (status: BookingStatus) => void;
}) {
  const minutes = booking.estimatedMinutes ?? durationLabelMinutes(booking.duration);
  const duration = [minutes >= 60 ? Math.floor(minutes / 60) + " h" : "",
    minutes % 60 ? minutes % 60 + " min" : ""].filter(Boolean).join(" ");
  const client = data.clients.find(c => c.id === booking.clientId);
  return <article className="border-b border-[#303030] last:border-b-0">
    <div className={"grid grid-cols-2 items-start gap-x-3 gap-y-4 px-4 py-4 text-sm text-[#ccc] sm:grid-cols-3 xl:items-center xl:gap-y-0 " + columns}>
      <Cell label="Full name" className="col-span-2 sm:col-span-1">
        <button onClick={onEdit} className="text-left font-semibold text-white hover:underline">{bookingClientName(data, booking)}</button>
      </Cell>
      <Cell label="Vehicle">{bookingVehicle(data, booking)}</Cell>
      <Cell label="Service">{booking.service}</Cell>
      <Cell label="Est. hours">{booking.dateOnly && !booking.estimatedMinutes ? "—" : duration}</Cell>
      <Cell label={booking.status === "Completed" ? "Price paid" : "Est. price"}><span className="font-medium text-white">{money(booking.price)}</span></Cell>
      <Cell label="Date">{format(parseISO(booking.date), "dd MMM yyyy")}
        {!booking.dateOnly && <span className="text-[#aaa] xl:block"><span className="xl:hidden"> · </span>{booking.time}</span>}
      </Cell>
      <Cell label="Status"><StatusBadge status={booking.status} /></Cell>
      <Cell label="Actions"><div className="flex items-center gap-1">
        <button aria-label="Edit booking" title="Edit booking" onClick={onEdit} className="rounded p-1.5 text-[#aaa] hover:bg-[#303030] hover:text-white"><Pencil size={16} /></button>
        {onDelete && <button aria-label="Delete booking" title="Delete booking" onClick={onDelete} className="rounded p-1.5 text-red-400 hover:bg-red-500/10 hover:text-red-300"><Trash2 size={16} /></button>}
      </div></Cell>
    </div>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-[#2b2b2b] bg-[#191a1a] px-4 py-2.5">
      <span className="text-xs text-[#aaa]">Booking status</span>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label={"Booking status for " + bookingClientName(data, booking)}>
        {statuses.map(status => <button key={status} type="button" aria-pressed={booking.status === status}
          disabled={booking.status === status} onClick={() => onStatus(status)}
          className={"rounded border px-2.5 py-1 text-xs font-medium " + (booking.status === status
            ? selectedStyles[status] : "border-[#3b3b3b] text-[#ccc] hover:border-[#666] hover:text-white")}>{status}</button>)}
      </div>
      {booking.status !== "Completed" && needsCompletionDetails(booking) &&
        <span className="text-xs text-[#aaa]">Completion opens coating details.</span>}
      {booking.status === "Completed" && <div className="flex flex-wrap gap-x-3 text-xs text-[#aaa] xl:ml-auto">
        {client?.phone && <span>{formatPhone(client.phone)}</span>}{client?.email && <span className="break-all">{client.email}</span>}
        <span>Tip {money(booking.tip ?? 0)}</span><span>Receipt {booking.receipt ? "issued" : "not issued"}</span>
      </div>}
    </div>
  </article>;
}

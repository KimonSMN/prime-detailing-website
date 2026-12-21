import { Pencil, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { bookingClientName, bookingVehicle, money, type AdminBooking, type AdminData, type BookingStatus } from "@/lib/testingAdminData";
import { durationLabelMinutes } from "@/lib/bookingSchedule";
import { formatPhone } from "@/lib/clientContact";
import { needsCompletionDetails } from "@/lib/bookingStatus";
import { panel, secondary, StatusBadge } from "./AdminUI";

const statuses: BookingStatus[] = ["Pending", "Confirmed", "Completed"];
const selectedStyles: Record<BookingStatus, string> = {
  Pending: "border-amber-500/45 bg-amber-500/10 text-amber-300",
  Confirmed: "border-sky-500/45 bg-sky-500/10 text-sky-300",
  Completed: "border-green-500/45 bg-green-500/10 text-green-300",
};

export function ArchiveBookingCard({ booking, data, onEdit, onDelete, onStatus }: {
  booking: AdminBooking; data: AdminData; onEdit: () => void; onDelete?: () => void;
  onStatus: (status: BookingStatus) => void;
}) {
  const minutes = booking.estimatedMinutes ?? durationLabelMinutes(booking.duration);
  const duration = [minutes >= 60 ? Math.floor(minutes / 60) + " h" : "",
    minutes % 60 ? minutes % 60 + " min" : ""].filter(Boolean).join(" ");
  const client = data.clients.find(c => c.id === booking.clientId);
  const addons = booking.addonDetails?.map(a => a.name) ??
    booking.addons.map(id => data.catalog.find(c => c.id === id)?.name ?? "Custom add-on");
  return <article className={panel + " min-w-0 p-5 sm:p-6"}>
    <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
      <div className="min-w-0">
        <h2 className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xl font-semibold leading-tight text-white sm:text-2xl">
          <span>{bookingClientName(data, booking)}</span>
          <span className="hidden text-[#666] sm:inline" aria-hidden="true">—</span>
          <span className="text-lg font-medium text-[#ddd] sm:text-xl">
            {format(parseISO(booking.date), "dd MMM yyyy")}
            {!booking.dateOnly && <> · <strong className="font-semibold text-white">{booking.time}</strong></>}
          </span>
        </h2>
      </div>
      <StatusBadge status={booking.status} />
    </header>
    <dl className="mt-4 grid gap-x-8 gap-y-1.5 text-sm sm:grid-cols-2">
      <div className="flex flex-wrap gap-x-2"><dt className="text-[#999]">Vehicle</dt><dd className="text-[#ddd]">{bookingVehicle(data, booking)}</dd></div>
      <div className="flex flex-wrap gap-x-2"><dt className="text-[#999]">Service</dt><dd className="text-[#ddd]">{booking.service}</dd></div>
      {client?.email && !client.email.endsWith("@internal.invalid") && <div className="flex min-w-0 flex-wrap gap-x-2"><dt className="text-[#999]">Email</dt><dd className="break-all text-[#ddd]">{client.email}</dd></div>}
      {client?.phone && <div className="flex flex-wrap gap-x-2"><dt className="text-[#999]">Phone</dt><dd className="text-[#ddd]">{formatPhone(client.phone)}</dd></div>}
      <div className="flex flex-wrap gap-x-2"><dt className="text-[#999]">Add-ons</dt><dd className="text-[#ddd]">{addons.join(", ") || "—"}</dd></div>
      <div className="flex flex-wrap gap-x-2"><dt className="text-[#999]">{booking.status === "Completed" ? "Price paid" : "Estimate"}</dt><dd className="font-medium text-white">{money(booking.price)}</dd></div>
      {!(booking.dateOnly && !booking.estimatedMinutes) && <div className="flex gap-x-2"><dt className="text-[#999]">Duration</dt><dd className="text-[#ddd]">{duration}</dd></div>}
      {booking.notes && <div className="flex min-w-0 gap-x-2 sm:col-span-2"><dt className="shrink-0 text-[#999]">Notes</dt><dd className="whitespace-pre-wrap break-words text-[#ddd]">{booking.notes}</dd></div>}
      {booking.status === "Completed" && <div className="flex flex-wrap gap-x-2 text-[#ddd]"><dt className="text-[#999]">Tip</dt><dd>{money(booking.tip ?? 0)}</dd>
        <dt className="text-[#999]">Receipt</dt><dd>{booking.receipt ? "Issued" : "Not issued"}</dd></div>}
    </dl>
    <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#303030] pt-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={"Booking status for " + bookingClientName(data, booking)}>
        {statuses.map(status => <button key={status} type="button" aria-pressed={booking.status === status}
          disabled={booking.status === status} onClick={() => onStatus(status)}
          className={"rounded-md border px-3 py-2 text-sm font-medium " + (booking.status === status
            ? selectedStyles[status] : "border-[#373737] text-[#ddd] hover:border-[#666] hover:bg-[#292929]")}>{status}</button>)}
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={onEdit} className={secondary}><Pencil size={15} /> Edit</button>
        {onDelete && <button type="button" onClick={onDelete} className={secondary + " text-red-400 hover:text-red-300"}><Trash2 size={15} /> Delete</button>}
      </div>
    </footer>
    {booking.status !== "Completed" && needsCompletionDetails(booking) &&
      <p className="mt-3 text-xs text-[#aaa]">Completion opens coating details.</p>}
  </article>;
}

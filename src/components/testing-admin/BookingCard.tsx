import { CalendarDays, CarFront, Clock, Pencil, Trash2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { bookingClientName, bookingVehicle, money, type AdminBooking, type AdminData, type BookingStatus } from "@/lib/testingAdminData";
import { durationLabelMinutes } from "@/lib/bookingSchedule";
import { formatPhone } from "@/lib/clientContact";
import { needsCompletionDetails } from "@/lib/bookingStatus";
import { panel, secondary, StatusBadge } from "./AdminUI";

const statuses: BookingStatus[] = ["Pending", "Confirmed", "Completed"];
const selectedStyles: Record<BookingStatus, string> = {
  Pending: "border-amber-500/60 bg-amber-500/15 text-amber-300",
  Confirmed: "border-sky-500/60 bg-sky-500/15 text-sky-300",
  Completed: "border-green-500/60 bg-green-500/15 text-green-300",
};

export function BookingCard({ booking, data, onEdit, onDelete, onStatus }: {
  booking: AdminBooking; data: AdminData; onEdit: () => void; onDelete?: () => void;
  onStatus: (status: BookingStatus) => void;
}) {
  const minutes = booking.estimatedMinutes ?? durationLabelMinutes(booking.duration);
  const duration = [minutes >= 60 ? Math.floor(minutes / 60) + " h" : "",
    minutes % 60 ? minutes % 60 + " min" : ""].filter(Boolean).join(" ");
  const client = data.clients.find(c => c.id === booking.clientId);
  return <article className={panel + " flex min-w-0 flex-col gap-5 p-5 sm:p-6"}>
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <button onClick={onEdit} className="text-left text-xl font-semibold text-white hover:underline">{bookingClientName(data, booking)}</button>
        <p className="mt-1 flex items-center gap-2 text-sm text-[#bbb]"><CarFront size={16} className="shrink-0" />{bookingVehicle(data, booking)}</p>
      </div>
      <StatusBadge status={booking.status} />
    </div>
    <div className="grid gap-3 rounded-md border border-[#303030] bg-[#161717] p-4 sm:grid-cols-2">
      <div className="sm:col-span-2"><p className="text-xs uppercase text-[#999]">Service</p><p className="mt-1 text-base font-medium">{booking.service}</p></div>
      <p className="flex items-center gap-2 text-sm text-[#ddd]"><CalendarDays size={16} className="shrink-0 text-[#aaa]" />
        {format(parseISO(booking.date), "dd MMM yyyy")}{!booking.dateOnly && " · " + booking.time}</p>
        <p className="flex items-center gap-2 text-sm text-[#ddd]"><Clock size={16} className="shrink-0 text-[#aaa]" />
          {booking.dateOnly && !booking.estimatedMinutes ? "Duration not recorded" : duration}</p>
      <div className="sm:col-span-2"><p className="text-xs uppercase text-[#999]">{booking.status === "Completed" ? "Price paid" : "Estimated price"}</p>
        <p className="mt-1 text-lg font-semibold">{money(booking.price)}</p></div>
      {booking.status === "Completed" && <div className="space-y-1 break-all text-xs text-[#aaa] sm:col-span-2">
        {client?.phone && <p>{formatPhone(client.phone)}</p>}{client?.email && <p>{client.email}</p>}
        <p>Tip {money(booking.tip ?? 0)} · Receipt {booking.receipt ? "issued" : "not issued"}</p>
      </div>}
    </div>
    <div className="mt-auto space-y-3">
      <div><p className="mb-2 text-xs uppercase text-[#999]">Booking status</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label={"Booking status for " + bookingClientName(data, booking)}>
          {statuses.map(status => <button key={status} type="button" aria-pressed={booking.status === status}
            className={secondary + " px-3 py-2 " + (booking.status === status ? selectedStyles[status] : "")}
            disabled={booking.status === status} onClick={() => onStatus(status)}>{status}</button>)}
        </div>
        {booking.status !== "Completed" && needsCompletionDetails(booking) &&
          <p className="mt-2 text-xs text-[#aaa]">Completing this booking opens the coating details.</p>}
      </div>
      <div className="flex justify-end gap-2 border-t border-[#303030] pt-3">
        <button className={secondary} onClick={onEdit}><Pencil size={15} /> Edit</button>
        {onDelete && <button className={secondary + " text-red-400"} onClick={onDelete}><Trash2 size={15} /> Delete</button>}
      </div>
    </div>
  </article>;
}

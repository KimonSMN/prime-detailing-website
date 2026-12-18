import { useState, type Dispatch, type SetStateAction } from "react";
import { format, parseISO } from "date-fns";
import { Mail, Phone, Plus, Trash2 } from "lucide-react";
import { appointmentWindow, bookingOverlapCount, durationLabelMinutes } from "@/lib/bookingSchedule";
import { formatPhone } from "@/lib/clientContact";
import { bookingClientName, bookingVehicle, makeId, money, type AdminBooking, type AdminData, type BookingStatus } from "@/lib/testingAdminData";
import { control, Field, Modal, primary, secondary } from "./AdminUI";

type Addon = { id: string; name: string; price: number };
const card = "rounded-md border border-[#303030] bg-[#1a1b1b] p-4";
const label = "text-xs uppercase text-[#999]";

export function BookingDetailsModal({ booking, data, setData, onClose, onDeleteCompleted }: {
  booking: AdminBooking; data: AdminData; setData: Dispatch<SetStateAction<AdminData>>; onClose: () => void; onDeleteCompleted?: (id: string) => Promise<void>;
}) {
  const client = data.clients.find((c) => c.id === booking.clientId);
  const [draft, setDraft] = useState(booking);
  const [hours, setHours] = useState(String((booking.estimatedMinutes ?? durationLabelMinutes(booking.duration)) / 60));
  const [price, setPrice] = useState(String(booking.price));
  const [tip, setTip] = useState(String(booking.tip ?? 0));
  const [addons, setAddons] = useState<Addon[]>(() => booking.addonDetails ?? booking.addons.map((id) => {
    const item = data.catalog.find((c) => c.id === id);
    return { id, name: item?.name ?? "Custom add-on", price: item?.price ?? 0 };
  }));
  const [newAddon, setNewAddon] = useState("");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  async function deleteCompleted() {
    setDeleting(true); setError("");
    try {
      if (onDeleteCompleted) await onDeleteCompleted(booking.id);
      else setData((d) => ({ ...d, bookings: d.bookings.filter((b) => b.id !== booking.id) }));
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not delete the booking."); }
    finally { setDeleting(false); }
  }
  const minutes = Math.round(Number(hours) * 60);
  const validMinutes = Number.isFinite(minutes) && minutes > 0 && minutes <= 100000;
  const overlaps = validMinutes ? bookingOverlapCount({ ...draft, estimatedMinutes: minutes }, data.bookings) : 0;
  function changeAddons(next: Addon[]) {
    const total = (list: Addon[]) => list.reduce((sum, a) => sum + a.price, 0);
    if (draft.status !== "Completed") {
      setPrice(String(Math.max(0, Math.round((Number(price) + total(next) - total(addons)) * 100) / 100)));
    }
    setAddons(next);
  }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validMinutes || price === "" || tip === "" || !Number.isFinite(Number(price)) || !Number.isFinite(Number(tip)) || Number(price) < 0 || Number(tip) < 0) {
      setError("Enter a valid duration, price and tip."); return;
    }
    try { appointmentWindow(draft.date, draft.time, 0, [], minutes); }
    catch { setError("Enter a valid appointment date and time."); return; }
    const updated: AdminBooking = { ...draft, price: Number(price), tip: Number(tip), estimatedMinutes: minutes,
      duration: String(Math.round(minutes / 60 * 100) / 100) + " hours",
      addons: addons.map((a) => a.id), addonDetails: addons,
      workStatus: draft.status === "Completed" ? "Completed" : booking.status === "Completed" ? "Scheduled" : draft.workStatus };
    setData((d) => ({ ...d, bookings: d.bookings.map((b) => b.id === updated.id ? updated : b) }));
    onClose();
  }
  const available = data.catalog.filter((c) => c.type === "addon" && c.enabled && !addons.some((a) => a.id === c.id));
  return <Modal title={bookingClientName(data, booking)} size="wide" onClose={onClose}>
    <div className="mt-3 flex flex-wrap gap-2 text-sm text-[#ccc]">
      {client?.phone && <a className={secondary} href={"tel:" + client.phone}><Phone size={14} /> {formatPhone(client.phone)}</a>}
      {client?.email && <a className={secondary + " max-w-full break-all"} href={"mailto:" + client.email}><Mail size={14} /> {client.email}</a>}
    </div>
    <form onSubmit={save} className="mt-6 space-y-4">
      <section className={card + " space-y-4"}>
        <h3 className="text-sm font-semibold uppercase text-[#bbb]">Booking &amp; vehicle summary</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><p className={label}>Vehicle</p><p className="mt-1 text-base">{bookingVehicle(data, booking)}</p></div>
          <div><p className={label}>Service</p><p className="mt-1 text-base">{booking.service}</p></div>
          <Field label="Status"><select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as BookingStatus })} className={control}>
            {["Pending", "Confirmed", "Completed"].map((s) => <option key={s}>{s}</option>)}
          </select></Field>
          <Field label={draft.status === "Completed" ? "Date completed" : "Appointment date"}>
            <input type="date" required value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className={control} />
          </Field>
          {draft.status !== "Completed" && <Field label="Start time"><input type="time" required value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} className={control} /></Field>}
          <Field label="Estimated hours"><input type="number" min="0.016" step="any" required value={hours} onChange={(e) => setHours(e.target.value)} className={control} /></Field>
        </div>
        <p className="text-xs text-[#999]">Estimated hours set the total working time blocked on the calendar, including enhancements.</p>
        {!!overlaps && <p role="status" className="rounded border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-300">
          This time overlaps {overlaps} other booking{overlaps === 1 ? "" : "s"}. You can still save it.
        </p>}
      </section>
      <section className={card + " space-y-3"}>
        <h3 className="text-sm font-semibold uppercase text-[#bbb]">Enhancements</h3>
        {addons.map((addon) => <div key={addon.id} className="flex items-center gap-2">
          <span className="min-w-0 flex-1 text-sm">{addon.name}</span>
          <input aria-label={addon.name + " price"} type="number" min="0" step="0.01" value={addon.price} onChange={(e) => {
            const amount = Number(e.target.value);
            if (Number.isFinite(amount) && amount >= 0) changeAddons(addons.map((a) => a.id === addon.id ? { ...a, price: amount } : a));
          }} className={control + " w-24"} />
          <button type="button" aria-label={"Remove " + addon.name} onClick={() => changeAddons(addons.filter((a) => a.id !== addon.id))} className="p-2 text-red-400 hover:text-red-300"><Trash2 size={16} /></button>
        </div>)}
        {!addons.length && <p className="text-sm text-[#999]">No enhancements attached.</p>}
        <div className="flex gap-2">
          <select aria-label="Select enhancement" value={newAddon} onChange={(e) => setNewAddon(e.target.value)} className={control + " min-w-0 flex-1"}>
            <option value="">Select an enhancement</option>{available.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button type="button" disabled={!newAddon} className={secondary + " disabled:opacity-40"} onClick={() => {
            const a = available.find((item) => item.id === newAddon);
            if (a) changeAddons([...addons, { id: a.id, name: a.name, price: a.price }]);
            setNewAddon("");
          }}><Plus size={15} /> Add</button>
        </div>
      </section>
      <section className={card + " space-y-4"}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={draft.status === "Completed" ? "Price paid (€)" : "Booking price (€)"}><input type="number" min="0" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} className={control} /></Field>
          <Field label="Tip (€)"><input type="number" min="0" step="0.01" required value={tip} onChange={(e) => setTip(e.target.value)} className={control} /></Field>
        </div>
        <Field label="Technician notes"><textarea rows={3} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} className={control} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.receipt} onChange={(e) => setDraft({ ...draft, receipt: e.target.checked })} /> Receipt issued</label>
      </section>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={secondary}>Cancel</button><button className={primary}>Save changes</button></div>
    </form>
  </Modal>;
}

import { useState, type Dispatch, type SetStateAction } from "react";
import { format, parseISO } from "date-fns";
import { Mail, Phone, Plus, Trash2 } from "lucide-react";
import { appointmentWindow, bookingOverlapCount, durationLabelMinutes } from "@/lib/bookingSchedule";
import { formatPhone } from "@/lib/clientContact";
import { bookingClientName, bookingTotalPaid, bookingVehicle, clientVehicles, makeId, money, type AdminBooking, type AdminData, type BookingStatus } from "@/lib/testingAdminData";
import { coatingTypes, coatingsForVisit, coatingProductInput, isAnnualCoatingService, localAnnualMaintenance, localCoatingChange, maintenanceOptions, parseCoatingProduct, type CoatingProductInput } from "@/lib/vehicleCoatings";
import { MaintenanceCoatingPicker } from "./MaintenanceCoatingPicker";
import { CoatingProductField } from "./CoatingLongevityField";
import { control, Field, Modal, primary, secondary } from "./AdminUI";

type Addon = { id: string; name: string; price: number };
const card = "rounded-md border border-[#303030] bg-[#1a1b1b] p-4";
const label = "text-xs uppercase text-[#999]";
const isCeramicApplication = (service: string) => /ceramic|κεραμ/i.test(service) && !/maintenance|συντήρησ/i.test(service);

export function BookingDetailsModal({ booking, data, setData, onClose, onDeleteCompleted, initialStatus }: {
  booking: AdminBooking; data: AdminData; setData: Dispatch<SetStateAction<AdminData>>; onClose: () => void; onDeleteCompleted?: (id: string) => Promise<void>;
  initialStatus?: BookingStatus;
}) {
  const [draft, setDraft] = useState(() => initialStatus ? { ...booking, status: initialStatus } : booking);
  const client = data.clients.find((c) => c.id === draft.clientId);
  const [hours, setHours] = useState(String((booking.estimatedMinutes ?? durationLabelMinutes(booking.duration)) / 60));
  const [price, setPrice] = useState(String(booking.price));
  const [tip, setTip] = useState(String(booking.tip ?? 0));
  const [addons, setAddons] = useState<Addon[]>(() => booking.addonDetails ?? booking.addons.map((id) => {
    const item = data.catalog.find((c) => c.id === id);
    return { id, name: item?.name ?? "Custom add-on", price: item?.price ?? 0 };
  }));
  const [newAddon, setNewAddon] = useState("");
  const vehicles = client ? clientVehicles(client) : [];
  const recordedName = booking.vehicleName ?? "";
  const initialVehicle = vehicles.find(v => v.id === booking.vehicleId) ??
    vehicles.find(v => v.name.trim().toLowerCase() === recordedName.trim().toLowerCase());
  const [maintenanceVehicle, setMaintenanceVehicle] = useState(initialVehicle?.id ?? "");
  const [maintenanceIds, setMaintenanceIds] = useState<string[] | null>(booking.maintenanceCoatingIds ?? null);
  const annual = isAnnualCoatingService(draft.serviceId);
  const maintenance = maintenanceOptions(data.coatings ?? [], draft.clientId, maintenanceVehicle, draft.date);
  const visitCoatings = coatingsForVisit(data.coatings ?? [], booking, initialVehicle?.id);
  const linkedVehicle = vehicles.find(v => v.id === visitCoatings[0]?.vehicleId);
  const [coatingVehicle, setCoatingVehicle] = useState(linkedVehicle?.id ?? initialVehicle?.id ?? (recordedName ? "__new" : ""));
  const [newVehicleName, setNewVehicleName] = useState(recordedName);
  const recordedTypes = [...new Set(visitCoatings.map(c => c.coatingType))];
  const coatingOptions = [...new Set<string>([...coatingTypes, ...recordedTypes])];
  const needsCoating = draft.status === "Completed" && isCeramicApplication(draft.service) && !visitCoatings.length;
  const [logCoatings, setLogCoatings] = useState(isCeramicApplication(booking.service) && !visitCoatings.length);
  const [selectedCoatings, setSelectedCoatings] = useState<string[]>(() => recordedTypes.length ? recordedTypes : ["Paint / exterior"]);
  const [productsByType, setProductsByType] = useState<Record<string, CoatingProductInput>>(() =>
    Object.fromEntries(visitCoatings.map(c => [c.coatingType, coatingProductInput(c)])));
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
  function changeService(name: string) {
    const item = data.catalog.find(c => c.type === "service" && c.name.trim().toLowerCase() === name.trim().toLowerCase());
    setDraft(d => ({ ...d, service: name, serviceId: item?.id }));
    setLogCoatings(isCeramicApplication(name) && !visitCoatings.length);
    setMaintenanceIds(null);
  }
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (booking.studioServiceId && overlaps) { setError("Choose a time without overlapping bookings."); return; }
    if (!validMinutes || price === "" || tip === "" || !Number.isFinite(Number(price)) || !Number.isFinite(Number(tip)) || Number(price) < 0 || Number(tip) < 0) {
      setError("Enter a valid duration, price and tip."); return;
    }
    if (draft.clientId !== booking.clientId && (!client || !vehicles.some(v => v.id === draft.vehicleId))) {
      setError("Choose the vehicle for the new client."); return;
    }
    try { appointmentWindow(draft.date, draft.time, 0, [], minutes); }
    catch { setError("Enter a valid appointment date and time."); return; }
    const shouldLog = draft.status === "Completed" && (logCoatings || needsCoating);
    const selectedMaintenance = maintenanceIds ?? maintenance.map(o => o.coating.id);
    if (annual && (!maintenanceVehicle || !selectedMaintenance.length || selectedMaintenance.some(id => !maintenance.some(o => o.coating.id === id)))) {
      setError("Choose a vehicle and at least one active coating for annual maintenance."); return;
    }
    if (shouldLog && (!client || !selectedCoatings.length || !coatingVehicle || (coatingVehicle === "__new" && !newVehicleName.trim()))) {
      setError("Choose a vehicle and at least one coating area."); return;
    }
    const coatingLongevity: NonNullable<AdminBooking["coatingLongevity"]> = {};
    if (shouldLog) {
      for (const type of selectedCoatings) {
        const parsed = parseCoatingProduct(productsByType[type] ?? { name: "", months: "" }, visitCoatings.find(c => c.coatingType === type));
        if (!parsed) { setError("Enter a whole number of months for " + type + "."); return; }
        coatingLongevity[type] = parsed;
      }
    }
    if (!draft.service.trim()) { setError("Enter the service performed."); return; }
    const chosenVehicle = vehicles.find(v => v.id === coatingVehicle);
    const createdVehicle = shouldLog && coatingVehicle === "__new"
      ? { id: makeId(), name: newVehicleName.trim(), color: "", plate: "", notes: "" } : undefined;
    const vehicle = chosenVehicle ?? createdVehicle;
    const updated: AdminBooking = { ...draft, price: Number(price), tip: Number(tip), estimatedMinutes: minutes,
      duration: String(Math.round(minutes / 60 * 100) / 100) + " hours",
      addons: addons.map((a) => a.id), addonDetails: addons,
      ...(shouldLog && vehicle ? { vehicleId: vehicle.id, vehicleName: vehicle.name, coatingTypesToLog: selectedCoatings, coatingLongevity } : {}),
      ...(annual ? { vehicleId: maintenanceVehicle, vehicleName: vehicles.find(v => v.id === maintenanceVehicle)?.name,
        maintenanceCoatingIds: selectedMaintenance } : {}),
      workStatus: draft.status === "Completed" ? "Completed" : booking.status === "Completed" ? "Scheduled" : draft.workStatus };
    setData((d) => {
      let next = { ...d, clients: createdVehicle ? d.clients.map(c => c.id === client?.id
        ? { ...c, vehicles: [...clientVehicles(c), createdVehicle] } : c) : d.clients,
        bookings: d.bookings.map(b => b.id === updated.id ? updated : b) };
      if (shouldLog && vehicle && client) {
        for (const coatingType of selectedCoatings) {
          if ((next.coatings ?? []).some(c => c.clientId === client.id && c.vehicleId === vehicle.id &&
            c.coatingType.toLowerCase() === coatingType.toLowerCase() && c.appliedOn === updated.date)) continue;
          const id = makeId();
          next = localCoatingChange(next, { action: "create", id, clientId: client.id, vehicleId: vehicle.id,
            coatingType, appliedOn: updated.date, notes: "Logged from visit: " + updated.service, ...coatingLongevity[coatingType] });
          next = { ...next, coatings: next.coatings?.map(c => c.id === id ? { ...c, sourceBookingId: updated.id } : c) };
        }
      }
      return localAnnualMaintenance(next, updated);
    });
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
        <Field label="Client"><select value={draft.clientId} disabled={visitCoatings.length > 0 || annual} className={control} onChange={e => {
          const clientId = e.target.value;
          setDraft(d => ({ ...d, clientId, vehicleId: clientId === booking.clientId ? booking.vehicleId : undefined,
            vehicleName: clientId === booking.clientId ? booking.vehicleName : undefined }));
          setMaintenanceVehicle(""); setMaintenanceIds(null);
        }}>
          {!draft.clientId && <option value="">Unlinked client</option>}
          {data.clients.filter(c => !c.deleted && (!c.archived || c.id === draft.clientId)).sort((a,b) => a.name.localeCompare(b.name))
            .map(c => <option key={c.id} value={c.id}>{c.name}{c.email ? " · " + c.email : ""}</option>)}
        </select></Field>
        {draft.clientId !== booking.clientId && <Field label="Vehicle for new client"><select required value={draft.vehicleId ?? ""} className={control}
          onChange={e => { const v = vehicles.find(x => x.id === e.target.value); setDraft(d => ({ ...d, vehicleId: v?.id, vehicleName: v?.name })); }}>
          <option value="">Select a vehicle</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select><span className="text-xs text-[#aaa]">Add the vehicle to the client profile first if it is missing.</span></Field>}
        {(visitCoatings.length > 0 || annual) && <p className="text-xs text-[#aaa]">Client changes are disabled for bookings with linked coating records.</p>}
        <div className="grid gap-3 sm:grid-cols-2">
          <div><p className={label}>Vehicle</p><p className="mt-1 text-base">{bookingVehicle(data, draft)}</p></div>
          {draft.status !== "Completed" && <div><p className={label}>Service</p><p className="mt-1 text-base">{draft.service}</p></div>}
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
          This time overlaps {overlaps} other booking{overlaps === 1 ? "" : "s"}. {booking.studioServiceId ? "Choose another time." : "You can still save it."}
        </p>}
      </section>
      {annual && <section className={card + " space-y-4"}>
        <Field label="Vehicle for annual maintenance"><select required value={maintenanceVehicle} className={control} onChange={e => {
          setMaintenanceVehicle(e.target.value); setMaintenanceIds(null);
        }}><option value="">Select a vehicle</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}</select></Field>
        <MaintenanceCoatingPicker data={data} clientId={booking.clientId} vehicleId={maintenanceVehicle} date={draft.date}
          value={maintenanceIds} onChange={setMaintenanceIds} />
      </section>}
      {draft.status === "Completed" && <section className={card + " space-y-4"}>
        <h3 className="text-sm font-semibold uppercase text-[#bbb]">Service performed</h3>
        <div className="flex flex-wrap gap-2">
          {["Wash", "Detail", "Paint correction", "Ceramic coating"].map(name =>
            <button type="button" key={name} onClick={() => changeService(name)}
              className={draft.service === name ? primary : secondary}>{name}</button>)}
        </div>
        <Field label="Service name"><input required maxLength={200} list={"visit-services-" + booking.id} value={draft.service}
          onChange={e => changeService(e.target.value)} className={control} /></Field>
        <datalist id={"visit-services-" + booking.id}>{data.catalog.filter(c => c.type === "service").map(c =>
          <option key={c.id} value={c.name} />)}</datalist>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={logCoatings || needsCoating} disabled={needsCoating}
          onChange={e => setLogCoatings(e.target.checked)} /> Record ceramic coatings for this visit</label>
        {visitCoatings.length > 0 && <p className="text-xs text-[#aaa]">Previously recorded coatings are preselected. Remove them from the vehicle’s coating details if needed.</p>}
        {(logCoatings || needsCoating) && <>
          <Field label="Vehicle for coating"><select value={coatingVehicle} disabled={!!visitCoatings.length} onChange={e => setCoatingVehicle(e.target.value)} className={control}>
            <option value="">Choose a vehicle</option>{vehicles.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
            <option value="__new">Add a vehicle</option>
          </select></Field>
          {coatingVehicle === "__new" && <Field label="Vehicle name"><input required maxLength={200} value={newVehicleName}
            onChange={e => setNewVehicleName(e.target.value)} className={control} /></Field>}
          <div><p className={label + " mb-2"}>Coating areas</p><div className="flex flex-wrap gap-3">
            {coatingOptions.map(type => <label key={type} className="flex items-center gap-1.5 text-sm">
              <input type="checkbox" checked={selectedCoatings.includes(type)} disabled={recordedTypes.includes(type)} onChange={e => {
                const checked = e.target.checked;
                setSelectedCoatings(current => checked ? [...current, type] : current.filter(t => t !== type));
              }} />{type}{recordedTypes.includes(type) && <span className="text-xs text-[#999]">· Recorded</span>}</label>)}
          </div></div>
          {selectedCoatings.map(type => <div key={type} className="space-y-2 rounded-md border border-[#303030] p-3">
            <p className="text-sm font-medium">{type}</p>
            <CoatingProductField value={productsByType[type] ?? { name: "", months: "" }} presets={data.coatingPresets}
              onChange={value => setProductsByType(current => ({ ...current, [type]: value }))} />
          </div>)}
          <p className="text-xs text-[#999]">Coatings use the completed visit date and appear on the vehicle with a six-month maintenance reminder.</p>
        </>}
      </section>}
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
        {!booking.studioServiceId && <div className="flex gap-2">
          <select aria-label="Select enhancement" value={newAddon} onChange={(e) => setNewAddon(e.target.value)} className={control + " min-w-0 flex-1"}>
            <option value="">Select an enhancement</option>{available.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
          <button type="button" disabled={!newAddon} className={secondary + " disabled:opacity-40"} onClick={() => {
            const a = available.find((item) => item.id === newAddon);
            if (a) changeAddons([...addons, { id: a.id, name: a.name, price: a.price }]);
            setNewAddon("");
          }}><Plus size={15} /> Add</button>
        </div>}
      </section>
      <section className={card + " space-y-4"}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={draft.status === "Completed" ? "Price paid (€)" : "Booking price (€)"}><input type="number" min="0" step="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} className={control} /></Field>
          <Field label="Tip (€)"><input type="number" min="0" step="0.01" required value={tip} onChange={(e) => setTip(e.target.value)} className={control} /></Field>
        </div>
        {draft.status === "Completed" && <p className="text-right text-sm text-[#aaa]">Total paid <strong className="ml-2 text-white">{money(bookingTotalPaid({ price: Number(price) || 0, tip: Number(tip) || 0 }))}</strong></p>}
        <Field label="Technician notes"><textarea rows={3} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} className={control} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.receipt} onChange={(e) => setDraft({ ...draft, receipt: e.target.checked })} /> Receipt issued</label>
      </section>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className={secondary}>Cancel</button><button className={primary}>Save changes</button></div>
    </form>
  </Modal>;
}

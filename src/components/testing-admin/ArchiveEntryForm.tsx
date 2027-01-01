import { useState } from "react";
import { emailKey, formatPhone, matchingClients, phoneKey } from "@/lib/clientContact";
import { isClientContactEmail } from "@/lib/bookingContact";
import { clientVehicles, makeId, todayKey, type AdminData, type QuickCompletedEntry } from "@/lib/testingAdminData";
import { control, Field, Modal, primary, secondary } from "./AdminUI";

export function ArchiveEntryForm({ data, onClose, onSave }: {
  data: AdminData; onClose: () => void; onSave: (entry: QuickCompletedEntry) => Promise<void>;
}) {
  const [id] = useState(makeId);
  const [form, setForm] = useState({ name: "", vehicle: "", phone: undefined as string | undefined, email: undefined as string | undefined, date: todayKey(), price: "", tip: "", service: "" });
  const [vehicleChoice, setVehicleChoice] = useState<{ clientId: string; value: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clients = data.clients.filter((c) => !c.archived && !c.reentry);
  const inputMatches = matchingClients(clients, form.email ?? "", form.phone ?? "", form.name);
  const candidate = inputMatches.length === 1 ? inputMatches[0] : undefined;
  // Match against typed values so an autofilled contact can't keep a previous client selected.
  const phone = form.phone ?? (phoneKey(candidate?.phone) ? formatPhone(candidate.phone) : "");
  const email = form.email ?? (isClientContactEmail(candidate?.email ?? "") ? candidate.email : "");
  const matches = matchingClients(clients, email, phone, form.name);
  const match = matches.length === 1 ? matches[0] : undefined;
  // The archive stores vehicle names and resolves existing vehicles by normalized name.
  const vehicles = Array.from(new Map((match ? clientVehicles(match) : [])
    .filter((vehicle) => vehicle.name.trim())
    .map((vehicle) => [vehicle.name.trim().toLowerCase(), vehicle])).values());
  const selection = vehicleChoice?.clientId === match?.id ? vehicleChoice?.value : undefined;
  const existingVehicle = vehicles.find((vehicle) => "vehicle:" + vehicle.id === selection);
  const showVehicleInput = !match || !vehicles.length || selection === "new" || (!selection && !!form.vehicle);
  const vehicleName = (existingVehicle?.name ?? (showVehicleInput ? form.vehicle : "")).trim();
  const update = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (matches.length > 1) { setError("The phone and email match different clients. Check the details first."); return; }
    if (!form.name.trim() || !vehicleName || form.price === "" || !Number.isFinite(Number(form.price)) || Number(form.price) < 0 || Number(form.tip) < 0) return;
    setBusy(true); setError("");
    const service = form.service.trim();
    const selected = data.catalog.find((c) => c.type === "service" && c.name.toLowerCase() === service.toLowerCase());
    try {
      await onSave({ id, name: form.name.trim(), vehicle: vehicleName, phone: phoneKey(phone), email: emailKey(email),
        date: form.date, price: Number(form.price), tip: Number(form.tip || 0), service, serviceId: selected?.id });
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save this booking."); }
    finally { setBusy(false); }
  }
  return <Modal title="Add completed booking" onClose={() => { if (!busy) onClose(); }}>
    <p className="mb-5 text-sm text-[#aaa]">Enter a past visit. Matching names, phone numbers or emails add the vehicle to the existing client.</p>
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Client full name"><input required maxLength={200} value={form.name} onChange={(e) => update("name", e.target.value)} className={control} /></Field>
        <div className="space-y-2">
          {match && (
            <Field label="Vehicle">
              <select required value={existingVehicle ? "vehicle:" + existingVehicle.id : showVehicleInput ? "new" : ""}
                onChange={(e) => setVehicleChoice({ clientId: match.id, value: e.target.value })} className={control}>
                <option value="" disabled>Select a vehicle</option>
                {vehicles.map((vehicle) => <option key={vehicle.id} value={"vehicle:" + vehicle.id}>{vehicle.name}</option>)}
                <option value="new">Add a new vehicle</option>
              </select>
            </Field>
          )}
          {showVehicleInput && <Field label={match ? "New vehicle name" : "Vehicle"}>
            <input required maxLength={200} placeholder="e.g. Toyota Yaris" value={form.vehicle}
              onChange={(e) => update("vehicle", e.target.value)} className={control} />
          </Field>}
        </div>
        <Field label="Phone (optional)"><input type="tel" maxLength={100} value={phone} onChange={(e) => update("phone", e.target.value)}
          onBlur={() => { if (form.phone !== undefined && phoneKey(form.phone).length === 10) update("phone", formatPhone(form.phone)); }} className={control} /></Field>
        <Field label="Email (optional)"><input type="email" maxLength={320} value={email} onChange={(e) => update("email", e.target.value)} className={control} /></Field>
        <Field label="Completed date"><input type="date" required max={todayKey()} value={form.date} onChange={(e) => update("date", e.target.value)} className={control} /></Field>
        <Field label="Service (optional)"><input list="archive-services" maxLength={200} value={form.service} onChange={(e) => update("service", e.target.value)} className={control} />
          <datalist id="archive-services">{data.catalog.filter((c) => c.type === "service").map((c) => <option key={c.id} value={c.name} />)}</datalist></Field>
        <Field label="Price paid (€)"><input type="number" min="0" step="0.01" required value={form.price} onChange={(e) => update("price", e.target.value)} className={control} /></Field>
        <Field label="Tip (€)"><input type="number" min="0" step="0.01" placeholder="0" value={form.tip} onChange={(e) => update("tip", e.target.value)} className={control} /></Field>
      </div>
      {match && <p role="status" className="text-sm text-green-400">Existing client found: {match.name}. This visit will be added to their profile.</p>}
      {matches.length > 1 && <p role="alert" className="text-sm text-amber-400">More than one client matches. Check the name and contact details.</p>}
      {!matches.length && !phoneKey(phone) && !email.trim() && <p className="text-xs text-[#aaa]">This booking will be saved without creating a client profile.</p>}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <div className="flex justify-end gap-3 border-t border-[#444] pt-4"><button type="button" className={secondary} disabled={busy} onClick={onClose}>Cancel</button>
        <button className={primary} disabled={busy || matches.length > 1}>{busy ? "Saving…" : "Save to archive"}</button></div>
    </form>
  </Modal>;
}

import { useState } from "react";
import { emailKey, formatPhone, matchingClients, phoneKey } from "@/lib/clientContact";
import { makeId, todayKey, type AdminData, type QuickCompletedEntry } from "@/lib/testingAdminData";
import { control, Field, Modal, primary, secondary } from "./AdminUI";

export function ArchiveEntryForm({ data, onClose, onSave }: {
  data: AdminData; onClose: () => void; onSave: (entry: QuickCompletedEntry) => Promise<void>;
}) {
  const [id] = useState(makeId);
  const [form, setForm] = useState({ name: "", vehicle: "", phone: "", email: "", date: todayKey(), price: "", tip: "", service: "", reentry: true });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const matches = matchingClients(data.clients.filter((c) => !!c.reentry === form.reentry && (form.reentry || !c.archived)), form.email, form.phone);
  const update = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (matches.length > 1) { setError("The phone and email match different clients. Check the details first."); return; }
    if (!form.name.trim() || !form.vehicle.trim() || form.price === "" || !Number.isFinite(Number(form.price)) || Number(form.price) < 0 || Number(form.tip) < 0) return;
    setBusy(true); setError("");
    const service = form.service.trim();
    const selected = data.catalog.find((c) => c.type === "service" && c.name.toLowerCase() === service.toLowerCase());
    try {
      await onSave({ id, name: form.name.trim(), vehicle: form.vehicle.trim(), phone: phoneKey(form.phone), email: emailKey(form.email),
        date: form.date, price: Number(form.price), tip: Number(form.tip || 0), service, serviceId: selected?.id, reentry: form.reentry });
      onClose();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not save this booking."); }
    finally { setBusy(false); }
  }
  return <Modal title="Add completed booking" onClose={() => { if (!busy) onClose(); }}>
    <p className="mb-5 text-sm text-[#aaa]">Enter a past visit. Matching phone or email adds the vehicle to the existing client.</p>
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Client full name"><input required maxLength={200} value={form.name} onChange={(e) => update("name", e.target.value)} className={control} /></Field>
        <Field label="Vehicle"><input required maxLength={200} placeholder="e.g. Toyota Yaris" value={form.vehicle} onChange={(e) => update("vehicle", e.target.value)} className={control} /></Field>
        <Field label="Phone (optional)"><input type="tel" maxLength={100} value={form.phone} onChange={(e) => update("phone", e.target.value)}
          onBlur={() => { if (phoneKey(form.phone).length === 10) update("phone", formatPhone(form.phone)); }} className={control} /></Field>
        <Field label="Email (optional)"><input type="email" maxLength={320} value={form.email} onChange={(e) => update("email", e.target.value)} className={control} /></Field>
        <Field label="Completed date"><input type="date" required max={todayKey()} value={form.date} onChange={(e) => update("date", e.target.value)} className={control} /></Field>
        <Field label="Service (optional)"><input list="archive-services" maxLength={200} value={form.service} onChange={(e) => update("service", e.target.value)} className={control} />
          <datalist id="archive-services">{data.catalog.filter((c) => c.type === "service").map((c) => <option key={c.id} value={c.name} />)}</datalist></Field>
        <Field label="Price paid (€)"><input type="number" min="0" step="0.01" required value={form.price} onChange={(e) => update("price", e.target.value)} className={control} /></Field>
        <Field label="Tip (€)"><input type="number" min="0" step="0.01" placeholder="0" value={form.tip} onChange={(e) => update("tip", e.target.value)} className={control} /></Field>
      </div>
      <label className="flex items-start gap-3 rounded-md border border-[#383838] p-3 text-sm">
        <input type="checkbox" checked={form.reentry} onChange={(e) => setForm((f) => ({ ...f, reentry: e.target.checked }))} className="mt-1" />
        <span>Keep in new 2026 client group<span className="mt-1 block text-xs text-[#aaa]">Matches only other re-entered clients. Legacy profiles and confirmed bookings stay separate. Uncheck for other dates or normal client matching.</span></span>
      </label>
      {matches.length === 1 && <p role="status" className="text-sm text-green-400">Existing client found: {matches[0].name}. This visit and vehicle will be added to their profile.</p>}
      {matches.length > 1 && <p role="alert" className="text-sm text-amber-400">These contact details match different clients. Check the phone and email.</p>}
      {!form.phone && !form.email && <p className="text-xs text-[#aaa]">Without contact details, a new profile will be created and marked for review.</p>}
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <div className="flex justify-end gap-3 border-t border-[#444] pt-4"><button type="button" className={secondary} disabled={busy} onClick={onClose}>Cancel</button>
        <button className={primary} disabled={busy || matches.length > 1}>{busy ? "Saving…" : "Save to archive"}</button></div>
    </form>
  </Modal>;
}

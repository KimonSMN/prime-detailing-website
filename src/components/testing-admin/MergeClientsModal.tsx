import { useState } from "react";
import { type AdminData, clientVehicles } from "@/lib/testingAdminData";
import { clientNameKey, formatPhone, phoneKey } from "@/lib/clientContact";
import { isOwnerEmail } from "@/lib/bookingContact";
import type { MergeClients } from "@/lib/clientMerge";
import { control, Field, Modal, primary, secondary } from "./AdminUI";

export function MergeClientsModal({ data, initialId, onClose, onMerge }: {
  data: AdminData; initialId?: string; onClose: () => void; onMerge: MergeClients;
}) {
  const [selected, setSelected] = useState<string[]>(initialId ? [initialId] : []);
  const [search, setSearch] = useState("");
  const initial = data.clients.find(c => c.id === initialId);
  const [name, setName] = useState(initial?.name ?? "");
  const [email, setEmail] = useState(initial?.email || initial?.fallbackEmail || "");
  const [phone, setPhone] = useState(initial?.phone || initial?.fallbackPhone || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clients = data.clients.filter(c => !c.deleted && !c.archived);
  const chosen = selected.map(id => clients.find(c => c.id === id)).filter(c => !!c);
  const matches = clients.filter(c => selected.includes(c.id) ||
    [c.name, c.email, c.fallbackEmail, c.phone, c.fallbackPhone, ...clientVehicles(c).map(v => v.name)]
      .join(" ").toLowerCase().includes(search.toLowerCase()) ||
    (!!clientNameKey(search) && clientNameKey(c.name).includes(clientNameKey(search))));
  const names = [...new Set(chosen.map(c => c.name).filter(Boolean))];
  const emails = [...new Set(chosen.flatMap(c => [c.email, c.fallbackEmail, ...(c.emails ?? [])]).filter(Boolean))];
  const phones = [...new Set(chosen.flatMap(c => [c.phone, c.fallbackPhone, ...(c.phones ?? [])]).filter(p => !!phoneKey(p)))];
  function toggle(id: string) {
    const next = selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id];
    if (!selected.length && next.length) {
      const c = clients.find(x => x.id === id);
      setName(c?.name ?? ""); setEmail(c?.email || c?.fallbackEmail || ""); setPhone(c?.phone || c?.fallbackPhone || "");
    }
    setSelected(next); setError("");
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (selected.length < 2 || !name.trim()) return;
    if (isOwnerEmail(email)) { setError("The owner email cannot be used as a client contact."); return; }
    if (!email.trim() && !phoneKey(phone)) { setError("Keep at least one email or phone number."); return; }
    setBusy(true); setError("");
    try { await onMerge({ target: selected[0], sources: selected.slice(1), name: name.trim(), email: email.trim(), phone: phoneKey(phone) }); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not merge clients."); }
    finally { setBusy(false); }
  }
  return <Modal title="Merge clients" size="wide" onClose={onClose} hideScrollbar>
    <p className="mb-4 text-sm text-[#aaa]">Select the profiles for the same person. All vehicles, coatings and booking history will be kept.</p>
    <Field label="Find clients"><input value={search} onChange={e => setSearch(e.target.value)} className={control} placeholder="Name, email, phone or vehicle" /></Field>
    <div className="my-4 max-h-60 space-y-1 overflow-auto rounded border border-[#333] p-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {[...chosen, ...matches.filter(c => !selected.includes(c.id)).slice(0, 80)].map(c => <label key={c.id} className="flex items-start gap-3 rounded p-2 text-sm hover:bg-[#292929]">
        <input type="checkbox" className="mt-1" checked={selected.includes(c.id)} onChange={() => toggle(c.id)} />
        <span><span className="block font-medium">{c.name}</span><span className="block text-xs text-[#aaa]">
          {[c.email || c.fallbackEmail, c.phone || c.fallbackPhone ? formatPhone(c.phone || c.fallbackPhone) : "", clientVehicles(c).map(v => v.name).join(", ")].filter(Boolean).join(" · ") || "No contact or vehicles"}
        </span></span>
      </label>)}
      {!matches.length && <p className="p-2 text-sm text-[#aaa]">No matching clients.</p>}
      {matches.length > 80 && <p className="p-2 text-xs text-[#aaa]">Search to narrow the results.</p>}
    </div>
    <form onSubmit={submit} className="space-y-3">
      <h3 className="font-semibold">Details to keep · {selected.length} selected</h3>
      {names.length > 1 && <Field label="Choose a name"><select className={control} value="" onChange={e => setName(e.target.value)}>
        <option value="">Select a name</option>{names.map(n => <option key={n}>{n}</option>)}</select></Field>}
      <Field label="Client name"><input required maxLength={200} list="merge-client-names" value={name} onChange={e => setName(e.target.value)} className={control} /></Field>
      <datalist id="merge-client-names">{names.map(n => <option key={n} value={n} />)}</datalist>
      {emails.length > 0 && <Field label="Choose an email"><select className={control} value="" onChange={e => setEmail(e.target.value)}>
        <option value="">Select an email</option>{emails.map(n => <option key={n}>{n}</option>)}</select></Field>}
      <Field label="Email"><input type="email" maxLength={320} list="merge-client-emails" value={email} onChange={e => setEmail(e.target.value)} className={control} /></Field>
      <datalist id="merge-client-emails">{emails.map(n => <option key={n} value={n} />)}</datalist>
      {phones.length > 0 && <Field label="Choose a phone"><select className={control} value="" onChange={e => setPhone(e.target.value)}>
        <option value="">Select a phone</option>{phones.map(n => <option key={n} value={n}>{formatPhone(n)}</option>)}</select></Field>}
      <Field label="Phone"><input type="tel" maxLength={100} list="merge-client-phones" value={phone} onChange={e => setPhone(e.target.value)} className={control} /></Field>
      <datalist id="merge-client-phones">{phones.map(n => <option key={n} value={formatPhone(n)} />)}</datalist>
      <p className="text-xs text-[#aaa]">The chosen email and phone will identify this profile on future bookings. Other contact values will be removed from matching.</p>
      {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
      <div className="flex gap-2"><button disabled={busy || selected.length < 2} className={primary + " disabled:opacity-40"}>{busy ? "Merging…" : "Merge selected clients"}</button>
        <button type="button" className={secondary} onClick={onClose}>Cancel</button></div>
    </form>
  </Modal>;
}

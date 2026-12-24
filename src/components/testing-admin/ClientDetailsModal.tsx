import { useState, type Dispatch, type SetStateAction } from "react";
import { format, parseISO } from "date-fns";
import { Mail, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { type AdminData, type AdminClient, type AdminVehicle, type AdminBooking, type ChangeCoating, bookingVehicle, bookingTotalPaid, clientVehicles, makeId, money, todayKey } from "@/lib/testingAdminData";
import { control, Empty, Field, Modal, panel, primary, secondary } from "./AdminUI";
import { formatPhone, phoneKey } from "@/lib/clientContact";
import { normalizeVehicles, type VehicleDelete, type VehicleMerge } from "@/lib/vehicleNames";
import { VehicleCoatingList } from "./VehicleCoatings";

type UpdateData = Dispatch<SetStateAction<AdminData>>;
const dateLabel = (date: string) => format(parseISO(date), "dd MMM yyyy");
const card = "rounded-md border border-[#303030] bg-[#1a1b1b]";
const caption = "text-[10px] font-normal uppercase leading-4 text-[#999]";
const chip = "inline-flex items-center justify-center gap-1.5 rounded-md border border-[#333] bg-[#202121] px-2 py-1 text-[10px] leading-4 text-[#ddd] hover:bg-[#292a2a] hover:text-white";

function Stat({ label, value, onEdit }: { label: string; value: string | number; onEdit?: () => void }) {
  const contents = <><span className={caption + " block"}>{label}</span><span className="mt-1 block text-xl font-medium leading-6">{value}</span></>;
  return onEdit
    ? <button type="button" aria-label="Edit tip" title="Edit tip" onClick={onEdit} className={card + " min-w-0 p-2.5 text-left hover:border-[#666]"}>{contents}</button>
    : <div className={card + " min-w-0 p-2.5"}>{contents}</div>;
}

function Contact({ client, onEdit, onDelete }: { client: AdminClient; onEdit?: () => void; onDelete?: () => void }) {
  return <>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      {client.phone && <a href={"tel:" + client.phone} className={chip}><Phone size={11} /> {formatPhone(client.phone)}</a>}
      {client.email && <a href={"mailto:" + client.email} className={chip + " max-w-full break-all"}><Mail size={11} className="shrink-0" /> {client.email}</a>}
      {!client.email && client.fallbackEmail && <span className={chip}><Mail size={11} /> {client.fallbackEmail}</span>}
      {!client.phone && client.fallbackPhone && <span className={chip}><Phone size={11} /> {formatPhone(client.fallbackPhone)}</span>}
      {onEdit && <button type="button" className={chip} onClick={onEdit}><Pencil size={11} /> Edit client</button>}
      {onDelete && <button type="button" className={chip + " border-red-500/25 text-red-400"} onClick={onDelete}><Trash2 size={11} /> Delete client</button>}
    </div>
  </>;
}

function ClientForm({ client, onClose, onSave }: { client: AdminClient | null; onClose: () => void; onSave: (client: AdminClient) => void }) {
  const [error, setError] = useState("");
  return <form className="space-y-4" onSubmit={(event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    if (!client && !String(form.get("email")).trim() && !phoneKey(String(form.get("phone")))) {
      setError("Enter an email or phone number to create a client."); return;
    }
    onSave({ ...client, id: client?.id ?? makeId(), name: String(form.get("name")).trim(),
      email: String(form.get("email")).trim(),
      phone: String(form.get("phone")).trim(), contactEdited: client ? true : undefined,
      vehicle: client?.vehicle ?? String(form.get("vehicle") ?? "").trim() });
  }}>
    <Field label="Full name"><input required name="name" defaultValue={client?.name} className={control} /></Field>
    <Field label="Email (optional)"><input type="email" name="email" defaultValue={client?.email} className={control} /></Field>
    <Field label="Phone (optional)"><input type="tel" name="phone" defaultValue={client?.phone || client?.fallbackPhone ? formatPhone(client.phone || client.fallbackPhone) : ""}
      onBlur={(e) => { if (phoneKey(e.currentTarget.value).length === 10) e.currentTarget.value = formatPhone(e.currentTarget.value); }} className={control} /></Field>
    {!client && <Field label="Vehicle"><input name="vehicle" className={control} /></Field>}
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    <div className="flex gap-2"><button className={primary}>Save client</button><button type="button" className={secondary} onClick={onClose}>Cancel</button></div>
  </form>;
}

export function ClientEditor({ client, onClose, onSave }: { client: AdminClient | null; onClose: () => void; onSave: (client: AdminClient) => void }) {
  return <Modal title={client ? "Edit client" : "Add client"} onClose={onClose}>
    <ClientForm client={client} onClose={onClose} onSave={onSave} />
  </Modal>;
}

function VehicleForm({ vehicle, onSave, onCancel }: { vehicle: AdminVehicle | null; onSave: (v: AdminVehicle) => void; onCancel: () => void }) {
  return <form className={panel + " mt-3 space-y-3 p-4"} onSubmit={(event) => {
    event.preventDefault();
    const f = new FormData(event.currentTarget);
    onSave({ id: vehicle?.id ?? makeId(), name: String(f.get("name")).trim(), color: String(f.get("color")).trim(), plate: String(f.get("plate")).trim(), notes: String(f.get("notes")).trim() });
  }}>
    <Field label="Vehicle name"><input required name="name" defaultValue={vehicle?.name} className={control} /></Field>
    <div className="grid gap-3 sm:grid-cols-2">
      <Field label="Color"><input name="color" defaultValue={vehicle?.color} className={control} /></Field>
      <Field label="Plate"><input name="plate" defaultValue={vehicle?.plate} className={control} /></Field>
    </div>
    <Field label="Condition notes & defects"><textarea name="notes" rows={3} defaultValue={vehicle?.notes} className={control} /></Field>
    <div className="flex gap-2"><button className={primary}>Save vehicle</button><button type="button" onClick={onCancel} className={secondary}>Cancel</button></div>
  </form>;
}

function MergeVehiclesForm({ clientId, vehicles, onMerge, onCancel }: {
  clientId: string; vehicles: AdminVehicle[]; onMerge: VehicleMerge; onCancel: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  return <form className={card + " mt-3 space-y-3 p-4"} onSubmit={async (event) => {
    event.preventDefault();
    if (selected.length < 2 || !name.trim()) return;
    setSaving(true); setError("");
    try { await onMerge(clientId, selected, name.trim()); onCancel(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not merge vehicles."); }
    finally { setSaving(false); }
  }}>
    <h3 className="font-semibold">Merge vehicles</h3>
    <p className="text-sm text-[#aaa]">Select the entries for the same car. Their visits will stay in the history under the name you save.</p>
    {vehicles.map(v => <label key={v.id} className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={selected.includes(v.id)} disabled={saving} onChange={(e) => {
        const next = e.target.checked ? [...selected, v.id] : selected.filter(id => id !== v.id);
        setSelected(next);
        if (!name || vehicles.some(item => item.name === name && !next.includes(item.id)))
          setName(vehicles.find(item => next.includes(item.id))?.name ?? "");
      }} />
      {v.name}{v.plate ? " · " + v.plate : ""}
    </label>)}
    <Field label="Name to save"><input required maxLength={200} value={name} onChange={e => setName(e.target.value)} className={control} /></Field>
    <p className="text-xs text-[#999]">Vehicle notes are combined. Visits keep their dates, services and prices.</p>
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    <div className="flex gap-2"><button disabled={saving || selected.length < 2 || !name.trim()} className={primary}>{saving ? "Merging…" : "Merge and save"}</button>
      <button type="button" disabled={saving} className={secondary} onClick={onCancel}>Cancel</button></div>
  </form>;
}

export function ClientProfileModal({ clientId, data, setData, onClose, onOpenBooking, onMergeClient, onMergeVehicles, onDeleteVehicle, onChangeCoating }: {
  clientId: string; data: AdminData; setData: UpdateData; onClose: () => void; onOpenBooking: (id: string) => void;
  onMergeClient?: () => void;
  onMergeVehicles?: VehicleMerge;
  onDeleteVehicle?: VehicleDelete;
  onChangeCoating?: ChangeCoating;
}) {
  const [editingClient, setEditingClient] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<string | null>(null);
  const [deletingVehicle, setDeletingVehicle] = useState<string | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [mergingVehicles, setMergingVehicles] = useState(false);
  const client = data.clients.find((c) => c.id === clientId);
  if (!client) return null;
  const vehicles = clientVehicles(client);
  const history = data.bookings.filter((b) => b.clientId === clientId && b.status === "Completed" && !b.hidden).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
  const next = data.bookings.filter((b) => b.clientId === clientId && b.status !== "Completed" && b.date >= todayKey()).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time))[0];
  const revenue = history.reduce((sum, b) => sum + bookingTotalPaid(b), 0);
  const bookingCount = data.bookings.filter((b) => b.clientId === clientId).length;
  function updateVehicles(nextVehicles: AdminVehicle[]) {
    const normalized = normalizeVehicles(nextVehicles, makeId);
    nextVehicles = normalized.vehicles;
    setData((d) => ({
      ...d,
      clients: d.clients.map((c) => c.id === clientId ? { ...c, vehicles: nextVehicles, vehicle: nextVehicles[0]?.name ?? "" } : c),
      bookings: d.bookings.map((b) => b.clientId === clientId
        ? { ...b, vehicleName: b.vehicleName || bookingVehicle(d, b),
          vehicleId: b.vehicleId ? normalized.idMap[b.vehicleId] ?? b.vehicleId : undefined } : b),
    }));
    setEditingVehicle(null); setDeletingVehicle(null);
  }
  return <>
    <Modal title={client.name} size="wide" hideScrollbar onClose={onClose}>
      <Contact client={client} onEdit={() => { setEditingClient(true); setConfirmDelete(false); }}
        onDelete={() => { setConfirmDelete(true); setEditingClient(false); }} />
      {onMergeClient && <button type="button" className={chip + " mt-2"} onClick={onMergeClient}>Merge with another client</button>}
      {confirmDelete && <div role="alert" className="mt-4 rounded-md border border-red-500/30 bg-red-500/10 p-4">
        <h3 className="font-semibold text-red-300">Delete {client.name}?</h3>
        <p className="mt-2 text-sm text-[#ccc]">{bookingCount
          ? `Client details will be removed. The ${bookingCount} booking${bookingCount === 1 ? "" : "s"} will remain as Deleted client.`
          : "This removes the client and their saved details."} This cannot be undone.</p>
        <div className="mt-3 flex gap-2">
          <button type="button" className="rounded-md bg-red-600 px-3 py-2 text-sm font-medium text-white hover:bg-red-500" onClick={() => {
            setData((d) => ({ ...d, clients: bookingCount
              ? d.clients.map((c) => c.id === clientId ? { id: c.id, name: "Deleted client", email: "", phone: "", vehicle: "", vehicles: [], deleted: true } : c)
              : d.clients.filter((c) => c.id !== clientId) })); onClose();
          }}>Confirm delete</button>
          <button type="button" className={secondary} onClick={() => setConfirmDelete(false)}>Cancel</button>
        </div>
      </div>}
      {editingClient && <div className={card + " mt-4 p-4"}>
        <h3 className="mb-4 text-sm font-semibold uppercase">Edit client details</h3>
        <ClientForm client={client} onClose={() => setEditingClient(false)} onSave={(updated) => {
          setData((d) => ({ ...d, clients: d.clients.map((c) => c.id === updated.id ? updated : c) })); setEditingClient(false);
        }} />
      </div>}
      <div className="mt-9 grid grid-cols-3 gap-2">
        <Stat label="Lifetime revenue" value={money(revenue)} /><Stat label="Total visits" value={history.length} />
        <Stat label="Avg. ticket value" value={money(history.length ? revenue / history.length : 0)} />
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <div className={card + " p-3"}><p className={caption}>Last completed visit</p>
          <p className="mt-1 text-sm">{history[0] ? dateLabel(history[0].date) : "No completed visits"}</p><p className="mt-1 text-[11px] text-[#999]">{history[0]?.service}</p></div>
        <div className={card + " border-amber-500/30 bg-[#1c1b15] p-3"}><p className={caption + " text-amber-400"}>Next scheduled visit</p>
          <p className="mt-1 text-sm">{next ? dateLabel(next.date) + " · " + next.time : "None scheduled"}</p><p className="mt-1 text-[11px] text-[#999]">{next?.service}</p></div>
      </div>
      <div className="mt-6 flex items-center justify-between"><h3 className="text-[11px] font-semibold uppercase">Vehicles</h3>
        <div className="flex gap-2">{onMergeVehicles && vehicles.length > 1 && <button className={chip} onClick={() => setMergingVehicles(true)}>Merge vehicles</button>}
        <button className={chip} onClick={() => { setEditingVehicle("new"); setDeletingVehicle(null); }}><Plus size={12} /> Add vehicle</button></div></div>
      {mergingVehicles && onMergeVehicles && <MergeVehiclesForm clientId={clientId} vehicles={vehicles} onMerge={onMergeVehicles} onCancel={() => setMergingVehicles(false)} />}
      {vehicles.map((v) => <div key={v.id} className={card + " mt-3 p-3.5"}>
        <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-semibold">{v.name}</p>
          <p className={caption}>{[v.color && "Color: " + v.color, v.plate && "Plate: " + v.plate].filter(Boolean).join(" · ") || "No vehicle details"}</p></div>
          <button className={chip + " border-red-500/25 bg-red-500/10 text-red-400"}
            onClick={() => { setDeletingVehicle(v.id); setEditingVehicle(null); setDeleteError(""); }}>Delete vehicle</button></div>
        <div className="mt-3 rounded-md border border-[#303030] bg-[#151616] p-2.5">
          <div className="flex items-center justify-between gap-2"><p className={caption}>Condition notes &amp; defects</p>
            <button className={chip} onClick={() => { setEditingVehicle(v.id); setDeletingVehicle(null); }}>Edit notes</button></div>
          <p className="mt-1 whitespace-pre-wrap text-xs text-[#999]">{v.notes || "No notes recorded."}</p>
        </div>
        {onChangeCoating && <VehicleCoatingList client={client} vehicleId={v.id} data={data} onChange={onChangeCoating} />}
        {editingVehicle === v.id && <VehicleForm vehicle={v} onCancel={() => setEditingVehicle(null)} onSave={(updated) => updateVehicles(vehicles.map((item) => item.id === v.id ? updated : item))} />}
        {deletingVehicle === v.id && <div className="mt-3 space-y-3 rounded border border-red-500/30 p-3 text-sm">
          <p>Remove this vehicle and its coating records? Booking history will be kept.</p>
          {deleteError && <p role="alert" className="text-red-400">{deleteError}</p>}
          <div className="flex gap-3"><button disabled={deleteBusy} className={secondary + " text-red-400"} onClick={async () => {
            setDeleteBusy(true); setDeleteError("");
            try {
              if (onDeleteVehicle) await onDeleteVehicle(clientId, v.id);
              else {
                setData(d => ({ ...d, coatings: (d.coatings ?? []).filter(c => c.clientId !== clientId || c.vehicleId !== v.id) }));
                updateVehicles(vehicles.filter(item => item.id !== v.id));
              }
              setDeletingVehicle(null);
            } catch (e) { setDeleteError(e instanceof Error ? e.message : "Could not delete vehicle."); }
            finally { setDeleteBusy(false); }
          }}>Confirm delete</button>
          <button disabled={deleteBusy} onClick={() => setDeletingVehicle(null)} className="text-[#aaa]">Cancel</button></div></div>}
      </div>)}
      {!vehicles.length && <Empty>No vehicles added.</Empty>}
      {editingVehicle === "new" && <VehicleForm vehicle={null} onCancel={() => setEditingVehicle(null)} onSave={(v) => updateVehicles([...vehicles, v])} />}
      <h3 className="mb-3 mt-6 text-[11px] font-semibold uppercase">History</h3>
      {history.length ? <>
        <HistoryTable entries={history.slice(0, 5)} data={data} onOpenBooking={onOpenBooking} />
        {history.length > 5 && <details className={card + " mt-3"}>
          <summary className="cursor-pointer px-3 py-3 text-sm text-[#ccc] hover:text-white">Earlier visits ({history.length - 5})</summary>
          <HistoryTable entries={history.slice(5)} data={data} onOpenBooking={onOpenBooking} />
        </details>}
      </> : <div className={card}><Empty>No completed bookings yet.</Empty></div>}
    </Modal>
  </>;
}



function HistoryTable({ entries, data, onOpenBooking }: {
  entries: AdminData["bookings"]; data: AdminData; onOpenBooking: (id: string) => void;
}) {
  return <><div className="divide-y divide-[#303030] sm:hidden">{entries.map(b => <button key={b.id} onClick={() => onOpenBooking(b.id)}
    className="block w-full px-3 py-3 text-left text-xs text-[#aaa] hover:bg-[#292929]">
    <span className="flex justify-between gap-2 text-sm text-white"><span>{dateLabel(b.date)}</span><span>{money(bookingTotalPaid(b))}</span></span>
    <span className="mt-1 block break-words">{bookingVehicle(data, b)} · {b.service}</span>
  </button>)}</div><table className="hidden w-full text-left text-xs text-[#aaa] sm:table">
    <thead className={caption}><tr>{["Date", "Vehicle", "Service", "Total paid"].map((label, i) =>
      <th key={label} className={"px-3 py-2 font-semibold " + (i === 3 ? "text-right" : "")}>{label}</th>)}</tr></thead>
    <tbody>{entries.map((b) => <tr key={b.id} onClick={() => onOpenBooking(b.id)} className="cursor-pointer border-t border-[#303030] hover:bg-[#292929]">
      <td className="px-3 py-2"><button className="hover:underline" onClick={(e) => { e.stopPropagation(); onOpenBooking(b.id); }}>{dateLabel(b.date)}</button></td>
      <td className="px-3">{bookingVehicle(data, b)}</td><td className="px-3">{b.service}</td><td className="px-3 text-right">{money(bookingTotalPaid(b))}</td>
    </tr>)}</tbody>
  </table></>;
}

import { useEffect, useRef, useState, type FormEvent } from "react";
import { addDays, format, isValid, parseISO, subDays } from "date-fns";
import { CalendarClock, ChevronRight, Phone, Plus, ShieldCheck } from "lucide-react";
import { clientVehicles, makeId, type AdminClient, type AdminData, type ChangeCoating, type ChangeCoatingPreset, type CoatingPreset, type VehicleCoating } from "@/lib/testingAdminData";
import { activeCoatings, coatedVehicles, coatingDueDate, coatingExpiryDate, coatingPriority, coatingRecommendation, coatingRecommendationAfterSkip, coatingScheduledDue, coatingToday, coatingTypes, coatingProductInput, monthlyLongevityLabel, nextCoatingAction, parseCoatingProduct } from "@/lib/vehicleCoatings";
import { formatPhone } from "@/lib/clientContact";
import { control, Empty, Field, heading, Modal, panel, primary, secondary } from "./AdminUI";
import { CoatingProductField } from "./CoatingLongevityField";
import { useCoatingToday } from "./useCoatingToday";

const dateLabel = (date: string) => format(parseISO(date), "dd MMM yyyy");
const statusStyle = {
  Overdue: "border-red-500/30 bg-red-500/10 text-red-300",
  "Due today": "border-amber-500/40 bg-amber-500/10 text-amber-300",
  "Due soon": "border-amber-500/30 bg-amber-500/10 text-amber-300",
  Upcoming: "border-[#393939] bg-[#222] text-[#aaa]",
};
function DueBadge({ date }: { date: string }) {
  const status = coatingPriority(date, coatingToday());
  return <span className={"inline-flex rounded-full border px-2.5 py-1 text-xs " + statusStyle[status]}>{status}</span>;
}
function ReapplicationBadge() {
  return <span className="inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs text-amber-300">Reapplication suggested</span>;
}
function vehicleName(data: AdminData, clientId: string, vehicleId: string) {
  const client = data.clients.find(c => c.id === clientId);
  return client && clientVehicles(client).find(v => v.id === vehicleId)?.name || "Vehicle unavailable";
}

function CoatingScheduleEditor({ client, vehicleId, coating, onClose, onChange }: {
  client: AdminClient; vehicleId: string; coating: VehicleCoating; onClose: () => void; onChange: ChangeCoating;
}) {
  const scheduled = coatingScheduledDue(coating);
  const expiry = coatingExpiryDate(coating);
  const recommendation = coatingRecommendation(scheduled, expiry, coatingToday());
  const afterSkip = coatingRecommendationAfterSkip(coating, coatingToday());
  const earliest = [coating.appliedOn, coating.lastMaintainedOn, coating.annualMaintainedOn]
    .filter((d): d is string => !!d).sort().reverse()[0];
  const latest = expiry ? format(subDays(parseISO(expiry), 1), "yyyy-MM-dd") : undefined;
  const [date, setDate] = useState(recommendation.kind === "maintenance" ? scheduled : "");
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const skips = [...(coating.skippedMaintenanceDates ?? [])].sort();
  const dirty = date !== (recommendation.kind === "maintenance" ? scheduled : "");
  const name = clientVehicles(client).find(v => v.id === vehicleId)?.name ?? "Vehicle";
  async function run(action: Parameters<ChangeCoating>[0]) {
    setBusy(true); setError("");
    try { await onChange(action); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not update the maintenance suggestion."); }
    finally { setBusy(false); }
  }
  function save(e: FormEvent) {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isValid(parseISO(date)) || date < earliest || (latest && date > latest)) {
      setError("Choose a maintenance date within the coating’s lifetime."); return;
    }
    void run({ action: "set_next_due", id: coating.id, date });
  }
  return <Modal title="Coating maintenance details" onClose={onClose}>
    <p className="text-sm text-[#aaa]">{client.name} · {name}</p>
    <p className="mt-2 text-sm font-medium">{coating.productName || coating.coatingType}{coating.productName ? " · " + coating.coatingType : ""}</p>
    {recommendation.kind === "reapply" && <div className="mt-4 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
      Reapplication suggested · {dateLabel(recommendation.date)}
    </div>}
    <form className="mt-5 space-y-3" onSubmit={save}>
      <Field label="Next suggested maintenance"><input required type="date" min={earliest} max={latest} value={date}
        onChange={e => { setDate(e.target.value); setError(""); setConfirmSkip(false); }} className={control} /></Field>
      <p className="text-xs text-[#aaa]">Choose a date to adjust the next reminder.</p>
      <button disabled={busy || !date || !dirty} className={primary + " disabled:opacity-40"}>Save date</button>
    </form>
    <div className="mt-5 space-y-3 border-t border-[#303030] pt-4">
      {recommendation.kind === "maintenance" && (confirmSkip ? <>
        <p className="text-sm text-[#bbb]">Skip {dateLabel(scheduled)}? The next suggestion will be {afterSkip.kind === "reapply" ? "reapplication" : "maintenance"} on {dateLabel(afterSkip.date)}.</p>
        <div className="flex gap-2"><button disabled={busy} className={primary} onClick={() => void run({ action: "skip_maintenance", id: coating.id, date: scheduled })}>Confirm skip</button>
          <button className={secondary} onClick={() => setConfirmSkip(false)}>Cancel</button></div>
      </> : <button disabled={busy || dirty} className={secondary + " disabled:opacity-40"} onClick={() => setConfirmSkip(true)}>Skip maintenance</button>)}
      {!!skips.length && <div><p className="mb-2 text-xs text-[#aaa]">Skipped maintenance: {skips.map(dateLabel).join(", ")}</p>
        <button disabled={busy || dirty} className={secondary} onClick={() => void run({ action: "undo_maintenance_skip", id: coating.id, date: skips[skips.length - 1] })}>Undo last skip</button></div>}
      {confirmDelete ? <div className="rounded border border-red-500/30 p-3 text-sm"><p>Delete this coating and its activity history?</p>
        <div className="mt-2 flex gap-2"><button disabled={busy} className="rounded bg-red-700 px-3 py-2" onClick={() => void run({ action: "delete", id: coating.id })}>Confirm delete</button>
          <button className={secondary} onClick={() => setConfirmDelete(false)}>Cancel</button></div></div>
        : <button className="text-xs text-red-400 hover:underline" onClick={() => setConfirmDelete(true)}>Delete coating</button>}
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
  </Modal>;
}

function CoatingEditor({ client, vehicleId, coating, coatings = [], presets = [], onSelect, onClose, onChange }: {
  client: AdminClient; vehicleId: string; coating?: VehicleCoating; onClose: () => void; onChange: ChangeCoating;
  coatings?: VehicleCoating[]; onSelect?: (id: string) => void;
  presets?: CoatingPreset[];
}) {
  const initialType = coating?.coatingType ?? coatingTypes[0];
  const known = (coatingTypes as readonly string[]).includes(initialType);
  const [type, setType] = useState(known ? initialType : "Other");
  const [customType, setCustomType] = useState(known ? "" : initialType);
  const [applied, setApplied] = useState(coating?.appliedOn ?? coatingToday());
  const [product, setProduct] = useState(() => coatingProductInput(coating));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = clientVehicles(client).find(v => v.id === vehicleId)?.name ?? "Vehicle";
  const previewApplied = applied || coatingToday();
  const previewMonths = parseCoatingProduct(product)?.longevityMinMonths ?? null;
  const scheduledDue = coating ? coatingScheduledDue(coating) : null;
  const afterSkip = coating ? coatingRecommendationAfterSkip(coating, coatingToday()) : null;
  const preview = confirmSkip && afterSkip ? afterSkip : coatingRecommendation(coating && (applied === coating.appliedOn || coating.lastMaintainedOn || coating.annualMaintainedOn)
    ? scheduledDue! : coatingDueDate(previewApplied), coatingExpiryDate({ appliedOn: previewApplied, longevityMinMonths: previewMonths }), coatingToday());
  const dirty = !!coating && (applied !== coating.appliedOn || JSON.stringify(product) !== JSON.stringify(coatingProductInput(coating)));
  const currentRecommendation = coating && coatingRecommendation(scheduledDue!, coatingExpiryDate(coating), coatingToday());
  const skips = [...(coating?.skippedMaintenanceDates ?? [])].sort();
  async function changeSkip(action: "skip_maintenance" | "undo_maintenance_skip", date: string) {
    setBusy(true); setError("");
    try { await onChange({ action, id: coating!.id, date }); setConfirmSkip(false); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not update the maintenance suggestion."); }
    finally { setBusy(false); }
  }
  async function run(action: Parameters<ChangeCoating>[0]) {
    setBusy(true); setError("");
    try { await onChange(action); onClose(); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save coating."); }
    finally { setBusy(false); }
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    const coatingType = coating?.coatingType ?? (type === "Other" ? customType : type).trim();
    if (!coatingType || !applied) return;
    const duration = parseCoatingProduct(product, coating);
    if (!duration) { setError("Enter a whole number of months or leave longevity blank."); return; }
    void run({ action: coating ? "update" : "create", id: coating?.id ?? makeId(), clientId: client.id,
      vehicleId, coatingType, appliedOn: applied, notes: coating?.notes ?? "", ...duration });
  }
  return <Modal title={coating ? "Coating details" : "Add ceramic coating"} onClose={onClose}>
    <p className="text-sm text-[#aaa]">{client.name} · {name}</p>
    {client.phone && <a href={"tel:" + client.phone.replace(/\s/g, "")} className="mt-2 inline-flex items-center gap-1.5 text-sm text-[#ddd] hover:underline">
      <Phone size={14} /> {formatPhone(client.phone)}</a>}
    <div className="mb-5" />
    <form className="space-y-4" onSubmit={submit}>
      {coating ? <Field label="Coatings"><select className={control} value={coating.id} onChange={e => {
        if (!dirty || window.confirm("Discard unsaved changes to this coating?")) onSelect?.(e.target.value);
      }}>
        {coatings.map(c => <option key={c.id} value={c.id}>{c.productName || c.coatingType} · {dateLabel(c.appliedOn)}</option>)}
      </select></Field> : <Field label="Coating area"><select className={control} value={type} onChange={e => setType(e.target.value)}>
        {[...coatingTypes, "Other"].map(t => <option key={t}>{t}</option>)}
      </select></Field>}
      {!coating && type === "Other" && <Field label="Coating name"><input required maxLength={100} value={customType} onChange={e => setCustomType(e.target.value)} className={control} /></Field>}
      <Field label="Date applied"><input required type="date" min="1900-01-01" max={coating?.lastMaintainedOn ?? coatingToday()} value={applied} onChange={e => setApplied(e.target.value)} className={control} /></Field>
      <CoatingProductField value={product} onChange={setProduct} presets={presets} />
      <div className="rounded-md border border-[#343b38] bg-[#18221d] p-3 text-sm text-[#bdd8c7]">
        {preview.kind === "reapply" ? "Reapplication suggested" : "Suggested maintenance"} · {dateLabel(preview.date)}
        <p className="mt-1 text-xs text-[#9cafa2]">{preview.kind === "reapply" ? "The next maintenance would fall on or after coating expiry." : coating?.annualMaintainedOn ? "Annual maintenance is scheduled 12 months after the completed visit." : "Every 6 calendar months after application or the latest maintenance."}</p>
      </div>
      <button disabled={busy} className={primary}>{busy ? "Saving…" : "Save coating"}</button>
    </form>
    {coating && <div className="mt-5 space-y-3 border-t border-[#303030] pt-4">
      {currentRecommendation?.kind === "maintenance" && <div className="space-y-2">
        {confirmSkip ? <>
          <p className="text-sm text-[#bbb]">Skip the {dateLabel(scheduledDue!)} maintenance suggestion? The next suggestion will be {afterSkip?.kind === "reapply" ? "reapplication" : "maintenance"} on {dateLabel(afterSkip!.date)}.</p>
          <div className="flex gap-2"><button disabled={busy || dirty} className={primary} onClick={() => void changeSkip("skip_maintenance", scheduledDue!)}>Confirm skip</button>
            <button disabled={busy} className={secondary} onClick={() => setConfirmSkip(false)}>Cancel</button></div>
        </> : <button disabled={busy || dirty} className={secondary + " disabled:opacity-40"} onClick={() => setConfirmSkip(true)}>Skip maintenance</button>}
      </div>}
      {!!skips.length && <div className="space-y-2">
        <p className="text-xs text-[#aaa]">Skipped maintenance: {skips.map(dateLabel).join(", ")}</p>
        <button disabled={busy || dirty} className={secondary + " disabled:opacity-40"}
          onClick={() => void changeSkip("undo_maintenance_skip", skips[skips.length - 1])}>Undo last skip</button>
      </div>}
      {dirty && (currentRecommendation?.kind === "maintenance" || !!skips.length) && <p className="text-xs text-[#aaa]">Save coating edits before changing the schedule.</p>}
      {!!coating.events.length && <details className="text-sm text-[#aaa]"><summary className="cursor-pointer">Activity history ({coating.events.length})</summary>
        {[...coating.events].reverse().map((entry, i) => <p key={i} className="mt-2">{entry.type === "contacted" ? "Contact logged" : "Maintenance completed"} · {dateLabel(entry.date)}</p>)}
      </details>}
      {confirmDelete ? <div className="rounded border border-red-500/30 p-3 text-sm"><p>Delete this coating and its activity history?</p>
        <div className="mt-2 flex gap-2"><button disabled={busy} className="rounded bg-red-700 px-3 py-2" onClick={() => void run({ action: "delete", id: coating.id })}>Confirm delete</button>
          <button className={secondary} onClick={() => setConfirmDelete(false)}>Cancel</button></div></div>
        : <button className="text-xs text-red-400 hover:underline" onClick={() => setConfirmDelete(true)}>Delete coating</button>}
    </div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
  </Modal>;
}

export function VehicleCoatingList({ client, vehicleId, data, onChange }: {
  client: AdminClient; vehicleId: string; data: AdminData; onChange: ChangeCoating;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const today = useCoatingToday();
  const rows = activeCoatings(data.coatings ?? [], today).filter(c => c.clientId === client.id && c.vehicleId === vehicleId);
  return <div className="mt-3 rounded-md border border-[#303030] bg-[#161717] p-3">
    <div className="flex items-center justify-between gap-2">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase text-[#bbb]"><ShieldCheck size={15} /> Ceramic coatings</p>
      <button className={secondary + " px-2 py-1 text-xs"} onClick={() => setEditing("new")}><Plus size={13} /> Add coating</button>
    </div>
    {rows.length ? rows.map(c => <button key={c.id} onClick={() => setEditing(c.id)} className="mt-2 flex w-full flex-wrap items-center justify-between gap-2 rounded border border-[#303030] bg-[#1c1d1d] p-3 text-left hover:bg-[#262727]">
      <span><span className="block text-sm font-medium">{c.productName || c.coatingType}{c.productName ? " · " + c.coatingType : ""}</span><span className="text-xs text-[#aaa]">Applied {dateLabel(c.appliedOn)} · Longevity {monthlyLongevityLabel(c.longevityMinMonths)}</span></span>
      <span className="flex items-center gap-2">{coatingRecommendation(coatingScheduledDue(c), coatingExpiryDate(c), today).kind === "reapply"
        ? <ReapplicationBadge /> : <DueBadge date={coatingScheduledDue(c)} />}
        <span className="text-xs text-[#aaa]">{dateLabel(coatingRecommendation(coatingScheduledDue(c), coatingExpiryDate(c), today).date)}</span><ChevronRight size={14} /></span>
    </button>) : <p className="mt-2 text-xs text-[#999]">No coatings recorded.</p>}
    {editing && <CoatingEditor key={editing} client={client} vehicleId={vehicleId} coating={rows.find(c => c.id === editing)}
      coatings={rows} presets={data.coatingPresets} onSelect={setEditing}
      onClose={() => setEditing(null)} onChange={onChange} />}
  </div>;
}

function CoatingPresetsEditor({ presets, onChange, onClose }: {
  presets: CoatingPreset[]; onChange: ChangeCoatingPreset; onClose: () => void;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [months, setMonths] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function edit(preset?: CoatingPreset) {
    setEditing(preset?.id ?? "new"); setName(preset?.name ?? "");
    setMonths(preset ? String(preset.longevityMonths) : ""); setError(""); setDeleting(null);
  }
  async function save(e: FormEvent) {
    e.preventDefault();
    const longevityMonths = Number(months);
    if (!name.trim() || !Number.isInteger(longevityMonths) || longevityMonths < 1 || longevityMonths > 1200) return;
    setBusy(true); setError("");
    try { await onChange({ action: "save", id: editing === "new" ? makeId() : editing!, name: name.trim(), longevityMonths }); setEditing(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save preset."); }
    finally { setBusy(false); }
  }
  async function remove(id: string) {
    setBusy(true); setError("");
    try { await onChange({ action: "delete", id }); setDeleting(null); if (editing === id) setEditing(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not delete preset."); }
    finally { setBusy(false); }
  }
  return <Modal title="Coating presets" onClose={onClose}>
    <p className="mb-4 text-sm text-[#aaa]">Save coating names and their usual longevity. Selecting a name on a vehicle fills in the months automatically.</p>
    <button type="button" className={secondary} onClick={() => edit()}><Plus size={15} /> Add preset</button>
    <div className="mt-4 space-y-2">{presets.map(p => <div key={p.id} className={panel + " flex flex-wrap items-center justify-between gap-2 p-3"}>
      <span className="text-sm">{p.name} · {monthlyLongevityLabel(p.longevityMonths)}</span>
      {deleting === p.id ? <span className="flex gap-2"><button disabled={busy} className={secondary + " text-red-400"} onClick={() => void remove(p.id)}>Confirm delete</button>
        <button className={secondary} onClick={() => setDeleting(null)}>Cancel</button></span> :
        <span className="flex gap-2"><button className={secondary} onClick={() => edit(p)}>Edit</button>
          <button className={secondary + " text-red-400"} onClick={() => { setDeleting(p.id); setError(""); }}>Delete</button></span>}
    </div>)}</div>
    {!presets.length && !editing && <p className="mt-4 text-sm text-[#aaa]">No presets yet.</p>}
    {editing && <form onSubmit={save} className={panel + " mt-4 space-y-3 p-4"}>
      <Field label="Coating name"><input required maxLength={100} value={name} onChange={e => setName(e.target.value)} className={control} /></Field>
      <Field label="Longevity (months)"><input required type="number" min="1" max="1200" step="1" value={months} onChange={e => setMonths(e.target.value)} className={control} /></Field>
      <div className="flex gap-2"><button disabled={busy} className={primary}>Save preset</button>
        <button type="button" className={secondary} onClick={() => setEditing(null)}>Cancel</button></div>
    </form>}
    {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
  </Modal>;
}

export function CoatingsView({ data, onChange, onChangePreset }: { data: AdminData; onChange: ChangeCoating; onChangePreset: ChangeCoatingPreset }) {
  const [filter, setFilter] = useState<"All" | "Needs attention" | "Upcoming">("All");
  const [focusGroup, setFocusGroup] = useState<"Overdue" | "Due soon" | "Upcoming" | null>(null);
  const [scrollRequest, setScrollRequest] = useState(0);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [managingPresets, setManagingPresets] = useState(false);
  const firstVehicleRef = useRef<HTMLDivElement>(null);
  const vehicleListRef = useRef<HTMLDivElement>(null);
  const today = useCoatingToday();
  const limit = format(addDays(parseISO(today), 30), "yyyy-MM-dd");
  const all = coatedVehicles(data.coatings ?? [], today);
  const overdue = all.filter(v => nextCoatingAction(v) && nextCoatingAction(v)! < today).length;
  const soon = all.filter(v => nextCoatingAction(v) && nextCoatingAction(v)! >= today && nextCoatingAction(v)! <= limit).length;
  const rows = all.filter(v => (filter === "All" || (filter === "Needs attention" ? nextCoatingAction(v) && nextCoatingAction(v)! <= limit : nextCoatingAction(v) && nextCoatingAction(v)! > limit)) &&
    (focusGroup === null || (focusGroup === "Overdue" ? nextCoatingAction(v) && nextCoatingAction(v)! < today :
      focusGroup === "Due soon" ? nextCoatingAction(v) && nextCoatingAction(v)! >= today && nextCoatingAction(v)! <= limit :
        nextCoatingAction(v) && nextCoatingAction(v)! > limit)) &&
    [data.clients.find(x => x.id === v.clientId)?.name ?? "", vehicleName(data, v.clientId, v.vehicleId),
      ...v.coatings.flatMap(c => [c.coatingType, c.productName ?? ""])]
      .join(" ").toLowerCase().includes(search.toLowerCase()));
  useEffect(() => {
    if (!scrollRequest) return;
    const frame = requestAnimationFrame(() => (firstVehicleRef.current ?? vehicleListRef.current)?.scrollIntoView({ behavior: "smooth", block: "start" }));
    return () => cancelAnimationFrame(frame);
  }, [scrollRequest, rows.length]);
  function showGroup(group: "Overdue" | "Due soon" | "Upcoming") {
    setFocusGroup(group);
    setFilter(group === "Upcoming" ? "Upcoming" : "Needs attention");
    setSearch("");
    setScrollRequest(value => value + 1);
  }
  const active = all.flatMap(v => [...v.coatings, ...v.expiredForReapplication]).find(c => c.id === selected);
  const client = active && data.clients.find(c => c.id === active.clientId);
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className={heading}>Coating maintenance</h1>
      <button className={secondary} onClick={() => setManagingPresets(true)}>Manage coating presets</button></div>
    <p className="mt-2 text-sm text-[#aaa]">Maintenance and reapplication suggestions by vehicle.</p>
    <div className="mt-6 grid gap-3 sm:grid-cols-3">
      {[["Vehicles overdue", overdue, "text-red-300", "Overdue"], ["Due within 30 days", soon, "text-amber-300", "Due soon"], ["Tracked vehicles", all.length, "text-white", "Upcoming"]].map(([label, count, color, group]) =>
        <button key={label} type="button" onClick={() => showGroup(group as "Overdue" | "Due soon" | "Upcoming")}
          className={panel + " w-full scroll-mt-24 p-4 text-left hover:bg-[#242424] focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400"}>
          <span className="block text-xs text-[#aaa]">{label}</span><span className={"mt-2 block text-3xl font-semibold " + color}>{count}</span>
        </button>)}
    </div>
    <div className="mt-7 flex flex-wrap items-center gap-3">
      {(["Needs attention", "Upcoming", "All"] as const).map(f => <button key={f} onClick={() => { setFilter(f); setFocusGroup(null); }}
        className={filter === f ? primary : secondary}>{f}</button>)}
      <input aria-label="Search coated vehicles" placeholder="Search client, vehicle or coating" value={search} onChange={e => setSearch(e.target.value)} className={control + " min-w-48 flex-1"} />
    </div>
    <div ref={vehicleListRef} className="mt-4 scroll-mt-24 space-y-3">
      {rows.map((v, index) => {
        const key = JSON.stringify([v.clientId, v.vehicleId]);
        const owner = data.clients.find(x => x.id === v.clientId);
        const open = expanded === key;
        return <div key={key} ref={index === 0 ? firstVehicleRef : undefined} className={panel + " scroll-mt-24 overflow-hidden"}>
          <button aria-expanded={open} onClick={() => setExpanded(open ? null : key)} className="grid w-full grid-cols-1 items-center gap-3 p-4 text-left hover:bg-[#242424] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_12rem]">
            <span className="min-w-0"><span className="block font-semibold">{owner?.name ?? "Client unavailable"}</span><span className="text-sm text-[#aaa]">{vehicleName(data, v.clientId, v.vehicleId)}</span></span>
            <span className="min-w-0"><span className="block text-sm">{v.coatings.length} active coating{v.coatings.length === 1 ? "" : "s"}</span>
              {!!v.expiredForReapplication.length && <span className="block text-xs text-amber-300">{v.expiredForReapplication.length} expired · reapplication suggested</span>}
              <span className="block text-xs text-[#aaa]">{v.coatings.map(c => c.coatingType).join(" · ")}</span></span>
            <span className="min-w-0">{v.nextDue && <><span className="flex items-center gap-1.5 text-xs text-[#aaa]"><CalendarClock size={14} className="shrink-0" /> Suggested maintenance</span>
              <span className="mt-1 block text-sm">{dateLabel(v.nextDue)}</span></>}
              {v.reapplyOn && <><span className={"flex items-center gap-1.5 text-xs text-amber-300 " + (v.nextDue ? "mt-2" : "")}><CalendarClock size={14} className="shrink-0" /> Reapplication suggested</span>
                <span className="block text-sm">{dateLabel(v.reapplyOn)}</span></>}</span>
            <span className="flex items-center justify-between gap-2 lg:justify-end">{v.reapplyOn && !v.nextDue && <ReapplicationBadge />}
              {v.nextDue && <DueBadge date={v.nextDue} />}<ChevronRight size={16} className={"shrink-0 text-[#aaa] " + (open ? "rotate-90" : "")} /></span>
          </button>
          {open && <div className="space-y-2 border-t border-[#303030] p-4">
            {[...v.coatings, ...v.expiredForReapplication].map(c => <button key={c.id} onClick={() => setSelected(c.id)} className="flex w-full flex-wrap items-center justify-between gap-3 rounded border border-[#303030] bg-[#1c1d1d] p-3 text-left hover:bg-[#262727]">
              <span><span className="block text-sm font-medium">{c.productName || c.coatingType}{c.productName ? " · " + c.coatingType : ""}</span>
                <span className="text-xs text-[#aaa]">Applied {dateLabel(c.appliedOn)} · Longevity {monthlyLongevityLabel(c.longevityMinMonths)}</span></span>
              <span className="flex items-center gap-2 text-xs text-[#aaa]">{coatingExpiryDate(c) && <>Expires {dateLabel(coatingExpiryDate(c)!)} · </>}
                {coatingRecommendation(coatingScheduledDue(c), coatingExpiryDate(c), today).kind === "reapply" ? <>Reapplication suggested {dateLabel(coatingRecommendation(coatingScheduledDue(c), coatingExpiryDate(c), today).date)}</> : <>Due {dateLabel(coatingScheduledDue(c))}</>}<ChevronRight size={14} /></span>
            </button>)}
          </div>}
        </div>;
      })}
      {!rows.length && <div className={panel}><Empty>{all.length ? "No vehicles match this view." : "Add a coating from a client’s vehicle profile to get started."}</Empty></div>}
    </div>
    {active && client && <CoatingScheduleEditor key={active.id} client={client} vehicleId={active.vehicleId} coating={active}
      onClose={() => setSelected(null)} onChange={onChange} />}
    {managingPresets && <CoatingPresetsEditor presets={data.coatingPresets ?? []} onChange={onChangePreset} onClose={() => setManagingPresets(false)} />}
  </>;
}

import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, format, getDay, parseISO, startOfMonth, subMonths } from "date-fns";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { type AdminData, type AdminBooking, clientVehicles, dateKey, makeId, money, todayKey } from "@/lib/testingAdminData";
import { adminAvailability } from "@/lib/testingBackend";
import { filterBookingAddons } from "@/lib/testingBookingAddons";
import { emailKey, formatPhone, matchingClient, phoneKey } from "@/lib/clientContact";
import { bookingOverlapCount, bookingWorkMinutes, durationLabelMinutes } from "@/lib/bookingSchedule";
import { customBookingMinutes } from "@/lib/customBookingDuration";
import { getBookingStartTimes } from "@/lib/bookingDuration";
import { hasClientBookingContact, isBookingEmail, isClientContactEmail } from "@/lib/bookingContact";
import { control, Field, heading, primary, secondary } from "./AdminUI";
import { isAnnualCoatingService, localAnnualMaintenance, maintenanceOptions } from "@/lib/vehicleCoatings";
import { MaintenanceCoatingPicker } from "./MaintenanceCoatingPicker";

const steps = ["Select or create a service", "Select date & time", "Enhancements", "Your details"];
const prompts = ["Choose a service or specify custom parameters", "When should we expect you?", "Any finishing touches?", "Client information"];
const timeLabel = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  return String(hours % 12 || 12).padStart(2, "0") + ":" + String(minutes).padStart(2, "0") + (hours >= 12 ? " PM" : " AM");
};

export function AdminBookingFlow({ data, setData, onDone, connected = false }: {
  data: AdminData; setData: Dispatch<SetStateAction<AdminData>>; onDone: () => void; connected?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [serviceId, setServiceId] = useState("");
  const [custom, setCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [customDuration, setCustomDuration] = useState("");
  const [estimatedHours, setEstimatedHours] = useState("");
  const [date, setDate] = useState(() => { const day = new Date(); if (day.getDay() === 0) day.setDate(day.getDate() + 1); return dateKey(day); });
  const [month, setMonth] = useState(() => startOfMonth(parseISO(date)));
  const [time, setTime] = useState("");
  const [manualTime, setManualTime] = useState(false);
  const [historical, setHistorical] = useState(false);
  const [paidPrice, setPaidPrice] = useState<string | null>(null);
  const [tip, setTip] = useState("");
  const [addons, setAddons] = useState<string[]>([]);
  const [customAddon, setCustomAddon] = useState(false);
  const [addonName, setAddonName] = useState("");
  const [addonPrice, setAddonPrice] = useState("");
  const [quotePrices, setQuotePrices] = useState<Record<string, string>>({});
  const [details, setDetails] = useState({ first: "", last: "", email: "", phone: "", brand: "", model: "", notes: "" });
  const [contactError, setContactError] = useState("");
  const [suppress, setSuppress] = useState(true);
  const [profileId, setProfileId] = useState("");
  const [profileVehicleId, setProfileVehicleId] = useState("");
  const [maintenanceIds, setMaintenanceIds] = useState<string[] | null>(null);
  const [serviceQuote, setServiceQuote] = useState("");
  const [availableTimes, setAvailableTimes] = useState<string[] | null>(null);
  const [slotOptions, setSlotOptions] = useState<Awaited<ReturnType<typeof adminAvailability>>["slots"]>([]);
  const [availabilityError, setAvailabilityError] = useState("");
  const customMinutes = customBookingMinutes(customDuration);
  const overrideMinutes = estimatedHours === "" ? undefined : Math.round(Number(estimatedHours) * 60);
  const validHours = overrideMinutes === undefined || (Number.isFinite(overrideMinutes) && overrideMinutes > 0 && overrideMinutes <= 100000);
  useEffect(() => {
    if (!connected || (custom ? !customMinutes : !serviceId) || !date || historical || !validHours) return;
    let active = true;
    setAvailableTimes(null); setSlotOptions([]); setAvailabilityError("");
    const query = new URLSearchParams({ date });
    if (custom) query.set("customMinutes", String(overrideMinutes ?? customMinutes));
    else {
      query.set("serviceId", serviceId);
      query.set("addonIds", addons.filter((id) => id !== "custom").join(","));
      if (overrideMinutes !== undefined) query.set("durationMinutes", String(overrideMinutes));
    }
    adminAvailability(query).then(({ times, slots }) => {
      if (active) { setAvailableTimes(times); setSlotOptions(slots); setTime((t) => t && !times.includes(t) ? "" : t); }
    }).catch((e) => { if (active) { setAvailableTimes([]); setAvailabilityError(e.message); } });
    return () => { active = false; };
  }, [connected, serviceId, custom, customMinutes, overrideMinutes, validHours, date, addons, historical]);
  const selected = data.catalog.find((c) => c.id === serviceId && c.type === "service");
  const services = data.catalog.filter((c) => c.type === "service" && (c.enabled || c.adminOnly));
  const annual = isAnnualCoatingService(selected?.id) && !custom;
  const profile = data.clients.find(c => c.id === profileId);
  const matchedContact = !annual && (details.email.trim() || details.phone.trim())
    ? matchingClient(data.clients, isClientContactEmail(details.email) ? details.email : "", details.phone) : undefined;
  const profileVehicle = profile && clientVehicles(profile).find(v => v.id === profileVehicleId);
  const maintenance = maintenanceOptions(data.coatings ?? [], profileId, profileVehicleId, date);
  const extras = custom ? [] : filterBookingAddons(
    data.catalog.filter((c) => c.type === "addon" && c.enabled), selected,
  );
  const addonDetails = extras.filter((c) => addons.includes(c.id)).map((c) => ({
    id: c.id, name: c.name, price: c.quote ? Number(quotePrices[c.id] || 0) : c.price,
  }));
  if (addons.includes("custom")) addonDetails.push({ id: "custom", name: addonName.trim(), price: Number(addonPrice || 0) });
  const calculatedPrice = Math.round(((custom ? Number(customPrice || 0) : selected?.quote ? Number(serviceQuote || 0) : selected?.price ?? 0) +
    addonDetails.reduce((sum, a) => sum + a.price, 0)) * 100) / 100;
  useEffect(() => { setPaidPrice(null); }, [calculatedPrice]);
  const validExtras = extras.every((c) => !addons.includes(c.id) || !c.quote || (quotePrices[c.id] !== undefined && quotePrices[c.id] !== "" && Number(quotePrices[c.id]) >= 0));
  const days = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const defaultMinutes = bookingWorkMinutes(date, custom ? customMinutes ?? 0 : selected?.durationMinutes ?? durationLabelMinutes(selected?.duration ?? "2 hours"),
    extras.filter((a) => addons.includes(a.id)).map((a) => ({ duration_min: a.durationMinutes ?? (a.duration ? durationLabelMinutes(a.duration) : 0) })));
  const busy = (day: string, slot: string) => bookingOverlapCount({ id: "new", date: day, time: slot,
    status: "Confirmed", duration: "", estimatedMinutes: overrideMinutes ?? defaultMinutes }, data.bookings) > 0;
  const validService = custom ? !!customName.trim() && customPrice !== "" && Number(customPrice) >= 0 && !!customMinutes :
    !!selected && (!selected.quote || (serviceQuote !== "" && Number.isFinite(Number(serviceQuote)) && Number(serviceQuote) >= 0));
  const validTime = !!time && (historical ? date <= todayKey() : manualTime || (connected ? Boolean(availableTimes?.includes(time)) : !busy(date, time)));
  const validPaid = !historical || ((paidPrice === null || (paidPrice !== "" && Number.isFinite(Number(paidPrice)) && Number(paidPrice) >= 0)) && (tip === "" || Number(tip) >= 0));
  const overlapCount = time && validHours ? bookingOverlapCount({ id: "new", date, time, status: "Confirmed",
    duration: "", estimatedMinutes: overrideMinutes ?? defaultMinutes }, data.bookings) : 0;
  function finish(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validService || !validTime || !validHours || !validPaid) return;
    const clientEmail = isClientContactEmail(details.email) ? emailKey(details.email) : "";
    if (annual && (!profile || !profileVehicle)) return;
    const hasContact = hasClientBookingContact(clientEmail, details.phone);
    if (!hasContact || (details.email.trim() && !isBookingEmail(details.email))) {
      setContactError(!hasContact ? "Enter a client phone number or email." : "Enter a valid client email or leave it blank."); return;
    }
    const existing = annual ? profile : hasContact ? matchingClient(data.clients, clientEmail, details.phone, (details.first + " " + details.last).trim()) : undefined;
    const clientId = existing?.id ?? (hasContact ? makeId() : "");
    const vehicleName = annual ? profileVehicle!.name : (details.brand + " " + details.model).trim();
    const client = { ...existing, id: clientId, name: existing?.name ?? (details.first + " " + details.last).trim(),
      email: existing?.email || clientEmail, phone: existing?.phone || phoneKey(details.phone),
      nameAliases: [...new Set([...(existing?.nameAliases ?? []), (details.first + " " + details.last).trim()].filter(Boolean))],
      emails: [...new Set([...(existing?.emails ?? []), clientEmail].filter(Boolean))],
      phones: [...new Set([...(existing?.phones ?? []), phoneKey(details.phone)].filter(Boolean))],
      vehicle: existing?.vehicle || vehicleName };
    const existingVehicles = existing ? clientVehicles(existing) : [];
    const matchedVehicle = annual ? profileVehicle : existingVehicles.find((v) => v.name.toLowerCase() === vehicleName.toLowerCase());
    const vehicle = vehicleName ? matchedVehicle ?? { id: makeId(), name: vehicleName, color: "", plate: "", notes: "" } : undefined;
    client.vehicles = !vehicle || matchedVehicle ? existingVehicles : [...existingVehicles, vehicle];
    const booking: AdminBooking = {
      id: makeId(), clientId, clientName: hasContact ? undefined : (details.first + " " + details.last).trim(), serviceId: custom ? undefined : selected!.id, service: custom ? customName.trim() : selected!.name, addons,
      date, time, vehicleId: hasContact || annual ? vehicle?.id : undefined, vehicleName: vehicleName || undefined, addonDetails, suppressEmail: historical || suppress || !hasContact,
      ...(annual ? { maintenanceCoatingIds: maintenanceIds ?? maintenance.map(o => o.coating.id) } : {}),
      price: historical && paidPrice !== null ? Number(paidPrice) : calculatedPrice,
      notificationEmail: !historical ? emailKey(details.email) : undefined,
      duration: overrideMinutes ? String(overrideMinutes / 60) + " hours" : custom ? customDuration : selected!.duration,
      estimatedMinutes: overrideMinutes ?? (custom ? customMinutes : undefined), status: historical ? "Completed" : "Confirmed", receipt: false, tip: historical ? Number(tip || 0) : undefined,
      notes: details.notes,
    };
    setData((d) => {
      const next = { ...d, clients: existing ? d.clients.map((c) => c.id === clientId ? client : c) : hasContact ? [...d.clients, client] : d.clients, bookings: [...d.bookings, booking] };
      return annual ? localAnnualMaintenance(next, booking) : next;
    });
    onDone();
  }
  return <div className="max-w-3xl">
    <h1 className={heading + " text-4xl leading-tight"}>Create<br />Appointment.</h1>
    <p className="mt-8 text-xs uppercase text-[#999]">0{step + 1} — {steps[step]}</p>
    <h2 className="mt-3 text-xl font-medium">{prompts[step]}</h2>
    {step === 0 && <div className="mt-5 space-y-2">
      {services.map((service) => <button key={service.id} onClick={() => { setServiceId(service.id); setCustom(false); setAddons([]); setCustomAddon(false); setServiceQuote(""); setMaintenanceIds(null); }} className={"flex w-full items-center justify-between gap-4 border px-5 py-4 text-left " + (!custom && serviceId === service.id ? "border-white bg-white text-black" : "border-[#454545] hover:border-[#999]")}>
        <span><span className="block font-medium">{service.name}</span><span className="mt-1 block text-xs opacity-70">{service.description}{!service.enabled && " · Admin only"}</span></span>
        <span className="shrink-0 text-right text-sm">{service.quote ? "Quote" : "From " + money(service.price)}<span className="mt-1 block text-xs opacity-70">{service.duration}</span></span>
      </button>)}
      {!custom && selected?.quote && <Field label="Service price (€)"><input type="number" min="0" step="0.01" value={serviceQuote} onChange={e => setServiceQuote(e.target.value)} className={control} /></Field>}
      <button onClick={() => { setCustom(true); setAddons([]); setCustomAddon(false); }} className={"w-full border border-dashed px-5 py-4 text-left " + (custom ? "border-white bg-[#252525]" : "border-[#555] text-[#aaa]")}>+ Create entirely custom service</button>
      {custom && <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Service name"><input className={control} value={customName} onChange={(e) => setCustomName(e.target.value)} /></Field>
        <Field label="Price (€)"><input className={control} type="number" min="0" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} /></Field>
        <Field label="Duration"><input className={control} placeholder="e.g. 3 hours" value={customDuration} onChange={(e) => setCustomDuration(e.target.value)} /></Field>
      </div>}
    </div>}
    {step === 1 && <div className="mt-5">
      <label className="mb-5 flex items-center gap-2 text-sm text-[#ccc]">
        <input type="checkbox" checked={historical} onChange={(e) => {
          const enabled = e.target.checked;
          const day = new Date();
          if (!enabled && day.getDay() === 0) day.setDate(day.getDate() + 1);
          setHistorical(enabled); setDate(dateKey(day)); setMonth(startOfMonth(day));
          setTime(enabled ? "08:00" : ""); setManualTime(enabled); setAvailableTimes(null);
        }} /> Log a past completed booking
      </label>
      {historical && <div className="mb-5"><Field label="Completed date"><input type="date" max={todayKey()} value={date} className={control}
        onChange={(e) => { if (e.target.value && e.target.value <= todayKey()) { setDate(e.target.value); setMonth(startOfMonth(parseISO(e.target.value))); } }} /></Field></div>}
      <div className="mb-4 flex items-center justify-between">
        <button aria-label="Previous month" onClick={() => setMonth(subMonths(month, 1))} disabled={!historical && format(month, "yyyy-MM") <= todayKey().slice(0, 7)} className={secondary + " disabled:opacity-30"}><ArrowLeft size={18} /></button>
        <span className="font-medium">{format(month, "MMMM yyyy")}</span>
        <button aria-label="Next month" disabled={historical && format(month, "yyyy-MM") >= todayKey().slice(0, 7)} onClick={() => setMonth(addMonths(month, 1))} className={secondary + " disabled:opacity-30"}><ArrowRight size={18} /></button>
      </div>
      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => <span key={day} className="pb-1 text-center text-xs text-[#aaa]">{day}</span>)}
        {Array.from({ length: getDay(startOfMonth(month)) }, (_, i) => <span key={"blank-" + i} />)}
        {days.map((day) => {
          const key = dateKey(day);
          const disabled = historical ? key > todayKey() : getDay(day) === 0 || key < todayKey();
          const limited = data.bookings.some((b) => b.date === key && b.status !== "Completed");
          return <button key={key} disabled={disabled} onClick={() => { setDate(key); if (!historical) { setTime(""); setManualTime(false); } }} className={"aspect-square rounded-lg border text-sm sm:text-base " + (key === date ? "border-white bg-white text-black" : disabled ? "border-transparent bg-[#1a1a1a] text-[#555]" : limited ? "border-amber-400 text-amber-400" : "border-green-600 text-green-400")}>{day.getDate()}</button>;
        })}
      </div>
      {historical ? <div className="mt-5"><Field label="Time of completed booking"><input type="time" required value={time} onChange={(e) => setTime(e.target.value)} className={control} /></Field></div> : <>
      <p className="mb-3 mt-6 text-xs uppercase text-[#aaa]">Available times</p>
      <Field label="Time slot"><select className={control} value={manualTime ? "custom" : time} onChange={(e) => {
        setManualTime(e.target.value === "custom"); setTime(e.target.value === "custom" ? "" : e.target.value);
      }}>
        <option value="">{connected && availableTimes === null ? "Loading times…" : "Select a time"}</option>
        {(connected ? slotOptions : getBookingStartTimes(date, selected?.name === "Exterior Maintenance Wash" || selected?.name === "Complete Maintenance Detail")
          .map((slot) => ({ time: slot, status: busy(date, slot) ? "booked" as const : "available" as const, booked: busy(date, slot) }))).map((slot) =>
          <option key={slot.time} value={slot.time} disabled={slot.status !== "available"}>{timeLabel(slot.time)}{slot.booked ? " — Booked" : slot.status === "unavailable" ? " — Unavailable" : ""}</option>)}
        <option value="custom">Enter custom time</option>
      </select></Field>
      {availabilityError && <p role="alert" className="mt-2 text-sm text-red-400">{availabilityError}</p>}
      {connected && availableTimes?.length === 0 && !availabilityError && <p className="mt-2 text-sm text-[#aaa]">No times available for this date.</p>}
      {manualTime && <Field label="Custom time"><input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={control} /></Field>}
      {time && busy(date, time) && <p role="status" className="mt-2 text-sm text-amber-300">This time overlaps another booking. You can still continue.</p>}
      </>}
    </div>}
    {step === 2 && <div className="mt-5 space-y-2">
      {extras.length === 0 && <p className="text-sm text-[#aaa]">No optional upgrades for this service.</p>}
      {extras.map((addon) => <div key={addon.id}>
        <button aria-pressed={addons.includes(addon.id)} onClick={() => setAddons((a) => a.includes(addon.id) ? a.filter((id) => id !== addon.id) : [...a, addon.id])} className={"flex w-full items-center justify-between gap-3 border px-5 py-4 text-left " + (addons.includes(addon.id) ? "border-white bg-white text-black" : "border-[#454545]")}>
          <span><span className="block">{addon.name}</span><span className="mt-1 block text-xs opacity-70">{addon.description}</span></span><span className="text-sm">{addon.quote ? "Quote" : "From " + money(addon.price)}</span>
        </button>
        {addon.quote && addons.includes(addon.id) && <Field label="Quoted price (€)"><input type="number" min="0" value={quotePrices[addon.id] ?? ""} onChange={(e) => setQuotePrices({ ...quotePrices, [addon.id]: e.target.value })} className={control} /></Field>}
      </div>)}
      <button onClick={() => { setCustomAddon(!customAddon); if (customAddon) setAddons((a) => a.filter((id) => id !== "custom")); }} className="w-full border border-dashed border-[#555] px-5 py-4 text-left text-[#aaa]">+ Custom add-on</button>
      {customAddon && <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Add-on name"><input value={addonName} onChange={(e) => { setAddonName(e.target.value); setAddons((a) => e.target.value.trim() && addonPrice !== "" ? [...a.filter((id) => id !== "custom"), "custom"] : a.filter((id) => id !== "custom")); }} className={control} /></Field>
        <Field label="Price (€)"><input type="number" min="0" value={addonPrice} onChange={(e) => { setAddonPrice(e.target.value); setAddons((a) => addonName.trim() && e.target.value !== "" && Number(e.target.value) >= 0 ? [...a.filter((id) => id !== "custom"), "custom"] : a.filter((id) => id !== "custom")); }} className={control} /></Field>
      </div>}
    </div>}
    {connected && !historical && step >= 2 && availableTimes && !validTime && <p role="alert" className="mt-3 text-sm text-red-400">This time is unavailable. Go back and choose another time.</p>}
    {step === 3 ? <form onSubmit={finish}>
      {annual && <div className="mt-5 space-y-4">
        <Field label="Client profile"><select required value={profileId} className={control} onChange={e => {
          const c = data.clients.find(x => x.id === e.target.value);
          const [first = "", ...rest] = (c?.name ?? "").split(/\s+/);
          setProfileId(e.target.value); setProfileVehicleId(""); setMaintenanceIds(null);
          setDetails(d => ({ ...d, first, last: rest.join(" ") || first, email: c?.email ?? "", phone: c?.phone ?? "" }));
        }}><option value="">Select a client</option>{data.clients.filter(c => !c.deleted && !c.archived &&
          (data.coatings ?? []).some(x => x.clientId === c.id)).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
        <Field label="Vehicle"><select required value={profileVehicleId} className={control} onChange={e => { setProfileVehicleId(e.target.value); setMaintenanceIds(null); }}>
          <option value="">Select a vehicle</option>{profile && clientVehicles(profile).map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select></Field>
        <MaintenanceCoatingPicker data={data} clientId={profileId} vehicleId={profileVehicleId} date={date} value={maintenanceIds} onChange={setMaintenanceIds} />
      </div>}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {(!annual ? ([["first", "First name"], ["last", "Last name"], ["email", "Email"], ["phone", "Phone number"], ["brand", "Car brand"], ["model", "Car model"]] as const) : []).map(([key, label]) =>
          <Field key={key} label={["email", "phone"].includes(key) || (historical && ["brand", "model"].includes(key)) ? label + " (optional)" : label}><input required={!historical && !["email", "phone"].includes(key)} type={key === "email" ? "email" : key === "phone" ? "tel" : "text"} value={details[key]} onChange={(e) => { setContactError(""); setDetails({ ...details, [key]: e.target.value }); }}
            onBlur={() => { if (key === "phone" && phoneKey(details.phone).length === 10) setDetails((d) => ({ ...d, phone: formatPhone(d.phone) })); }} className={control} /></Field>)}
        <div className="sm:col-span-2"><Field label="Optional notes"><textarea rows={4} value={details.notes} onChange={(e) => setDetails({ ...details, notes: e.target.value })} className={control} /></Field></div>
        <Field label="Estimated hours (optional)"><input type="number" min="0.016" step="any" value={estimatedHours}
          placeholder={String(Math.round(defaultMinutes / 60 * 100) / 100)} onChange={(e) => setEstimatedHours(e.target.value)} className={control} /></Field>
        {historical && <><Field label="Total paid (€)"><input type="number" min="0" step="0.01" value={paidPrice ?? String(calculatedPrice)} onChange={(e) => setPaidPrice(e.target.value)} className={control} /></Field>
          {paidPrice !== null && <button type="button" className="self-end justify-self-start text-sm text-[#aaa] underline hover:text-white" onClick={() => setPaidPrice(null)}>Reset to calculated total</button>}
          <Field label="Tip (€)"><input type="number" min="0" step="0.01" value={tip} onChange={(e) => setTip(e.target.value)} className={control} /></Field></>}
      </div>
      <p className="mt-3 text-sm text-[#aaa]">A phone number or email is required. Either one is enough.</p>
      {matchedContact && <p role="status" className="mt-2 text-sm text-amber-300">
        This contact belongs to {matchedContact.name}. The booking will be linked to that client. If the contact has changed owners, update the existing client first.
      </p>}
      {contactError && <p role="alert" className="mt-2 text-sm text-red-400">{contactError}</p>}
      {!!overlapCount && <p role="status" className="mt-3 text-sm text-amber-300">This time overlaps {overlapCount} other booking{overlapCount === 1 ? "" : "s"}. You can still book it.</p>}
      {!historical && <><label className="mt-4 flex items-center gap-2 text-sm text-[#aaa]"><input type="checkbox" checked={suppress} onChange={(e) => setSuppress(e.target.checked)} /> Suppress client confirmation email</label>
      <p className="mt-2 text-xs text-[#888]">When checked, only the owner receives a booking notification.</p></>}
      <div className="mt-6 flex justify-end gap-3 border-t border-[#444] pt-5"><button type="button" className={secondary} onClick={() => setStep(2)}><ArrowLeft size={15} /> Back</button><button disabled={!validTime || !validHours || !validPaid || (annual && (!profile || !profileVehicle || !(maintenanceIds ?? maintenance.map(o => o.coating.id)).length))} className={primary}>{historical ? "Save to archive" : "Book now"}</button></div>
    </form> : <div className="mt-6 flex justify-end gap-3 border-t border-[#444] pt-5">
      {step > 0 && <button className={secondary} onClick={() => setStep(step - 1)}><ArrowLeft size={15} /> Back</button>}
      <button disabled={step === 0 ? !validService : step === 1 ? !validTime : !validExtras || (customAddon && !addons.includes("custom"))} className={primary} onClick={() => setStep(step + 1)}>Continue <ArrowRight size={15} /></button>
    </div>}
  </div>;
}

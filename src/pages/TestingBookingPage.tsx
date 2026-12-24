import { useEffect, useMemo, useRef, useState } from "react";
import { adminTestingRequest as requestJson } from "@/lib/testingBackend";

const testingBackendEnabled = true;
import { bookingServiceCategory } from "@/lib/testingBookingAddons";
import { addMonths, eachDayOfInterval, endOfMonth, format, isBefore, startOfMonth, startOfWeek, endOfWeek, subMonths } from "date-fns";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { useSearchParams } from "react-router-dom";
import SiteNavigation from "@/components/SiteNavigation";
import { availableBookingAddons, filterBookingAddons } from "@/lib/testingBookingAddons";
import { formatPhone, phoneKey } from "@/lib/clientContact";
import { isAdminBookingEmail, isBookingEmail } from "@/lib/bookingContact";
import "@fontsource-variable/inter";

type Service = {
  id?: string;
  name: string;
  description: string;
  price?: number;
  quote?: boolean;
  duration: string;
};
const services: Service[] = [
  {
    name: "Exterior Maintenance Wash",
    description: "For vehicles already in a regular maintenance routine.",
    price: 30,
    duration: "~ 2 HOURS",
  },
  {
    name: "Complete Maintenance Detail",
    description: "Exterior care with a quick interior refresh.",
    price: 50,
    duration: "~ 3 HOURS",
  },
  {
    name: "Interior Deep Cleaning",
    description: "A deep clean for upholstery, leather, and interior surfaces.",
    price: 100,
    duration: "~ 4 HOURS",
  },
  {
    name: "Full Interior & Exterior Detail",
    description: "A complete interior and exterior reset.",
    price: 120,
    duration: "~ 5 HOURS",
  },
  {
    name: "Premium Full Detail",
    description: "Our most comprehensive detailing service.",
    price: 250,
    duration: "~ 7 HOURS",
  },
  {
    name: "Gloss Enhancement",
    description: "Single-stage finishing polish with a 3-month spray sealant.",
    price: 300,
    duration: "1–2 Working Days",
  },
  {
    name: "Paint Enhancement",
    description: "Two-stage paint correction with a 12-month ceramic sealant.",
    price: 600,
    duration: "2–3 Working Days",
  },
  {
    name: "Paint Correction And Ceramic Coating",
    description: "Multi-stage paint correction with a 2–5 year paint ceramic coating.",
    price: 1500,
    duration: "4–6 Working Days",
  },
];
const steps = ["SERVICE", "ENHANCEMENTS", "SELECT DATE & TIME", "YOUR DETAILS"];
const previewCategories = [
  { title: "Detailing & Cleaning", services: services.slice(0, 5) },
  { title: "Paint Enhancement & Correction", services: services.slice(5) },
];
type Slot = { time: string; status: "available" | "booked" | "not-enough-time" };
type LiveCatalog = {
  services: { id: string; name: string; description: string; base_price: number | null; duration_min: number | null; quote: boolean; category?: "detailing" | "paint"; duration?: string }[];
  addons: { id: string; name: string; description: string; base_price: number | null; duration_min: number | null; quote: boolean; compatible: string[] }[];
};
const slots = ["08:00 AM", "10:00 AM", "12:00 PM", "02:00 PM", "04:00 PM", "06:00 PM"];
const receiptEdge = "polygon(0 0, 100% 0, 100% calc(100% - 12px), " +
  Array.from({ length: 41 }, (_, i) =>
    (100 - i * 2.5) + "% " + (i % 2 === 0 ? "calc(100% - 12px)" : "100%")
  ).join(", ") + ", 0 0)";
const cardStyle = "w-full border px-5 py-5 text-left transition-colors sm:px-6";
const fieldStyle = "peer w-full border border-[#4b4b4b] bg-transparent px-5 py-4 text-lg text-white outline-none focus:border-white";

function initialDate() {
  const day = new Date();
  if (day.getDay() === 0) day.setDate(day.getDate() + 1);
  return format(day, "yyyy-MM-dd");
}

export default function TestingBookingPage() {
  const [searchParams] = useSearchParams();
  const requestedService = ({
    "gloss-enhancement": services[5],
    "paint-enhancement": services[6],
    "paint-correction-ceramic": services[7],
  } as Record<string, Service>)[searchParams.get("service") ?? ""] ?? null;
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<number | null>(() => requestedService ? 1 : null);
  const [service, setService] = useState<Service | null>(requestedService);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [date, setDate] = useState(initialDate);
  const [calendarMonth, setCalendarMonth] = useState(() => startOfMonth(new Date(initialDate() + "T12:00:00")));
  const [time, setTime] = useState("");
  const [details, setDetails] = useState({ first: "", last: "", email: "", phone: "", brand: "", model: "", notes: "" });
  const [complete, setComplete] = useState(false);
  const requestId = useRef<string | null>(null);
  const [catalog, setCatalog] = useState<LiveCatalog | null>(null);
  const [liveTimes, setLiveTimes] = useState<string[] | null>(null);
  const [liveSlots, setLiveSlots] = useState<Slot[] | null>(null);
  const [calendarDays, setCalendarDays] = useState<Record<string, string>>({});
  const monthKey = format(calendarMonth, "yyyy-MM");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  useEffect(() => {
    if (!testingBackendEnabled) return;
    let active = true;
    requestJson<{ catalog: LiveCatalog }>("/api/testing-booking?legacy=1").then(({ catalog: loaded }) => {
      if (!active) return;
      setCatalog(loaded);
      const requestedId = searchParams.get("serviceId");
      if (requestedService || requestedId) {
        const match = loaded.services.find(s => requestedId ? s.id === requestedId : s.name === requestedService?.name);
        if (match) {
          setCategory(match.category ? (match.category === "paint" ? 1 : 0) : bookingServiceCategory(match.name));
          setService({ id: match.id, name: match.name, description: match.description,
            price: match.base_price ?? undefined, quote: match.quote, duration: match.duration || String(match.duration_min ?? 0) + " minutes" });
        } else { setService(null); setCategory(null); }
      }
    }).catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, []);
  const categories = useMemo(() => {
    if (!testingBackendEnabled) return previewCategories;
    const liveServices: Service[] = (catalog?.services ?? []).map((s) => ({
      id: s.id, name: s.name, description: s.description || services.find((p) => p.name === s.name)?.description || "",
      price: s.base_price ?? undefined, quote: s.quote || s.base_price == null,
      duration: s.duration || String(s.duration_min ?? 0) + " minutes",
    }));
    return previewCategories.map((c, i) => ({ ...c, services: liveServices.filter((s) => {
      const row = catalog?.services.find(r => r.id === s.id);
      return (row?.category ? (row.category === "paint" ? 1 : 0) : bookingServiceCategory(s.name)) === i;
    }) }));
  }, [catalog]);
  const isEnquiry = category === 1;
  const detailsStep = isEnquiry ? 2 : 3;
  const needsAvailability = !isEnquiry && step >= 2;
  const inspectionMessage = "We’ll contact you to arrange a visit to inspect your vehicle, then schedule the appointment with you.";
  const defaultAddons = availableBookingAddons(service?.name, category);
  const availableAddons = testingBackendEnabled ? filterBookingAddons(catalog?.addons ?? [], service, category)
    .map((a) => ({ name: a.name, description: a.description || defaultAddons.find((d) => d.name === a.name)?.description || "",
      price: a.quote ? undefined : a.base_price ?? undefined, from: true })) : defaultAddons;
  useEffect(() => {
    if (!needsAvailability || !testingBackendEnabled || !service?.id || !catalog || !date) return;
    let active = true;
    setLiveTimes(null); setLiveSlots(null); setAvailabilityError("");
    const ids = catalog.addons.filter((a) => selectedAddons.includes(a.name)).map((a) => a.id);
    const query = new URLSearchParams({ date, serviceId: service.id, addonIds: ids.join(",") });
    requestJson<{ times: string[]; slots: Slot[] }>("/api/testing-booking?legacy=1&" + query).then(({ times, slots }) => {
      if (!active) return;
      setLiveTimes(times); setLiveSlots(slots);
      setTime((current) => times.includes(current) ? current : "");
    }).catch((e) => { if (active) { setAvailabilityError(e.message); setLiveTimes([]); setTime(""); } });
    return () => { active = false; };
  }, [date, service?.id, catalog, selectedAddons, needsAvailability]);
  useEffect(() => {
    setCalendarDays({});
    if (isEnquiry || step !== 2 || !service?.id || !catalog) return;
    let active = true;
    const ids = catalog.addons.filter(a => selectedAddons.includes(a.name)).map(a => a.id);
    const query = new URLSearchParams({ month: monthKey, serviceId: service.id, addonIds: ids.join(",") });
    requestJson<{ days: Record<string, string> }>("/api/testing-booking?legacy=1&" + query)
      .then(({ days }) => { if (active) setCalendarDays(days); })
      .catch(e => { if (active) setAvailabilityError(e.message); });
    return () => { active = false; };
  }, [monthKey, service?.id, catalog, selectedAddons, isEnquiry, step]);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const canContinue = step === 0 ? Boolean(service)
    : step === 1 ? true
    : step < detailsStep ? Boolean(date && time && liveTimes?.includes(time))
    : Boolean(details.first && details.last && (isAdminBookingEmail(details.email) || isBookingEmail(details.email)) && details.phone && details.brand && details.model &&
      (isEnquiry || !testingBackendEnabled || liveTimes?.includes(time)));

  function toggleAddon(addon: string) {
    setTime("");
    setSelectedAddons(values => values.includes(addon) ? values.filter(x => x !== addon) : [...values, addon]);
  }
  async function next() {
    if (!canContinue || submitting) return;
    setError("");
    if (step !== detailsStep) { setStep(s => s + 1); return; }
    if (!testingBackendEnabled) { setComplete(true); return; }
    if (!service?.id || !catalog) return;
    setSubmitting(true);
    try {
      requestId.current ??= crypto.randomUUID();
      await requestJson("/api/testing-booking?legacy=1", { method: "POST", body: JSON.stringify({
        requestId: requestId.current, name: details.first.trim() + " " + details.last.trim(), email: details.email.trim(), phone: details.phone,
        vehicle: details.brand.trim() + " " + details.model.trim(), notes: details.notes, ...(isEnquiry ? { action: "enquire" } : { date, time }),
        serviceId: service.id, addonIds: catalog.addons.filter((a) => selectedAddons.includes(a.name)).map((a) => a.id),
      }) });
      setComplete(true);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not submit booking."); }
    finally { setSubmitting(false); }
  }
  function reset() {
    requestId.current = null; setComplete(false); setError(""); setStep(0); setCategory(null); setService(null);
    setSelectedAddons([]); setDate(initialDate()); setTime("");
    setCalendarMonth(startOfMonth(new Date(initialDate() + "T12:00:00")));
    setDetails({ first: "", last: "", email: "", phone: "", brand: "", model: "", notes: "" });
  }
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(calendarMonth), { weekStartsOn: 0 }),
    end: endOfWeek(endOfMonth(calendarMonth), { weekStartsOn: 0 }),
  });

  return (
    <div className="min-h-screen bg-[#111212] font-[family-name:'Inter_Variable',Arial,sans-serif] text-white">
      <Helmet><title>Booking Preview | Prime Detailing</title><meta name="robots" content="noindex,nofollow" /></Helmet>
      <SiteNavigation />
      <main className="mx-auto w-[90%] max-w-[1500px] py-10 md:py-14">
        <header className="mb-8 flex items-end justify-between border-b border-[#777] pb-4 md:mb-10">
          <h1 className="text-5xl font-bold leading-[1.05] sm:text-7xl md:text-8xl">Your<br className="sm:hidden" /> Appointment.</h1>
          <div className="pb-1 text-right text-xs text-[#aaa]">STEP<br /><span className="text-sm text-white">0{step + 1}/0{detailsStep + 1}</span></div>
        </header>
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,2.6fr)_minmax(230px,1fr)] lg:gap-[9%]">
          <section className="min-w-0">
            {complete ? (
              <div><h2 className="text-2xl">Thank you, {details.first}.</h2>
                <p className="mt-3 text-[#aaa]">{isEnquiry ? "We received your enquiry. " + inspectionMessage : "Your appointment request has been received."}</p>
                <button onClick={reset} className="mt-6 border border-[#777] px-5 py-3">Start another request</button>
              </div>
            ) : <>
              <p className="mb-3 font-mono text-sm uppercase text-[#aaa]">{step === detailsStep ? steps[3] : steps[step]}</p>
              <h2 className="mb-6 text-3xl font-medium md:text-4xl">
                {step === detailsStep ? (isEnquiry ? "Tell us about your vehicle." : "Let's finalize your booking.") : ["Choose your service.", "Any finishing touches?", "When should we expect you?"][step]}
              </h2>
              {isEnquiry && <p className="mb-6 text-[#aaa]">This is a service enquiry. {inspectionMessage}</p>}
              {step === 0 && (category === null ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {categories.map((item, index) => <button key={item.title} onClick={() => setCategory(index)}
                    className={cardStyle + " flex items-center justify-between border-[#4b4b4b] hover:border-white"}>
                    <span className="text-xl">{item.title}</span><ArrowRight size={20} />
                  </button>)}
                </div>
              ) : (
                <div className="space-y-2">
                  <button onClick={() => { setCategory(null); setService(null); setSelectedAddons([]); }} className="mb-2 inline-flex items-center gap-2 text-sm text-[#aaa] hover:text-white"><ArrowLeft size={16} /> Change category</button>
                  {categories[category].services.map(item => <button key={item.name} aria-pressed={service?.name === item.name}
                    onClick={() => { if (service?.name !== item.name) setSelectedAddons([]); setService(item); }} className={cardStyle + (service?.name === item.name ? " border-white bg-white text-black" : " border-[#4b4b4b] hover:border-white")}>
                    <span className="flex items-center justify-between gap-4"><span><span className="block text-xl">{item.name}</span>
                      <span className="mt-2 block text-base opacity-70">{item.description}</span></span>
                      <span className="shrink-0 text-right text-base">{item.quote ? "Quote" : "From " + item.price + " €"}<span className="mt-1 block text-xs opacity-70">{item.duration}</span></span></span>
                  </button>)}
                </div>
              ))}
              {step === 2 && !isEnquiry && <div className="max-w-[720px]">
                <div className="mb-2 flex items-center justify-between">
                  <button aria-label="Previous month" disabled={!isBefore(startOfMonth(today), calendarMonth)}
                    onClick={() => setCalendarMonth(m => subMonths(m, 1))} className="p-2 disabled:opacity-30"><ArrowLeft size={20} /></button>
                  <span className="text-lg font-medium">{format(calendarMonth, "MMMM yyyy")}</span>
                  <button aria-label="Next month" onClick={() => setCalendarMonth(m => addMonths(m, 1))} className="p-2"><ArrowRight size={20} /></button>
                </div>
                <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                  {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(d => <span key={d} className="pb-2 text-center text-xs text-[#aaa]">{d}</span>)}
                  {days.map(day => {
                    const key = format(day, "yyyy-MM-dd");
                    const outside = day.getMonth() !== calendarMonth.getMonth();
                    const closed = day.getDay() === 0 || isBefore(day, today);
                    const selected = date === key && !closed;
                    const status = calendarDays[key];
                    const full = status === "full";
                    const limited = status === "limited";
                    return <button key={key} type="button" disabled={outside || closed || full || !status} aria-pressed={selected}
                      aria-label={format(day, "EEEE, MMMM d, yyyy") + (full ? ", no available times" : "")}
                      onClick={() => { setDate(key); setTime(""); }}
                      className={"flex aspect-square min-w-0 items-center justify-center rounded-lg border text-base transition-colors disabled:cursor-not-allowed " +
                        (outside ? "invisible" : closed ? "border-[#191a1a] bg-[#191a1a] text-[#555]" : full ? "border-[#191a1a] bg-[#191a1a] text-[#b63d3d]" :
                         selected ? "border-white bg-white text-black" : !status ? "border-[#333] bg-[#191a1a] text-[#666]" :
                         limited ? "border-[#d9ae24] bg-[#202121] text-[#e2bd35] hover:bg-[#292820]" : "border-[#319751] bg-[#202121] text-[#48bd69] hover:bg-[#202b23]")}>
                      {format(day, "d")}
                    </button>;
                  })}
                </div>
                <p className="mb-3 mt-5 text-xs text-[#aaa]">AVAILABLE TIMES</p>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {(liveSlots ?? []).map(slot => <button key={slot.time} disabled={slot.status !== "available"} aria-label={slot.status === "booked" ? slot.time + ", unavailable" : undefined} aria-pressed={time === slot.time} onClick={() => setTime(slot.time)}
                    className={"min-h-11 border px-2 text-sm sm:text-base " + (time === slot.time ? "border-white bg-white text-black" : slot.status === "available" ? "border-[#666] hover:border-white" : "border-[#333] text-[#777]")}>
                    {slot.time}
                  </button>)}
                </div>
                {testingBackendEnabled && liveTimes === null && <p className="mt-3 text-sm text-[#aaa]">Loading availability…</p>}
                {testingBackendEnabled && liveTimes?.length === 0 && <p className="mt-3 text-sm text-[#aaa]">No times available. Please choose another date.</p>}
                {availabilityError && <p role="alert" className="mt-3 text-sm text-red-400">{availabilityError}</p>}
              </div>}
              {step === 1 && <div className="space-y-2">
                {availableAddons.length === 0 && <p className="text-base text-[#aaa]">No optional upgrades for this service.</p>}
                {availableAddons.map(addon => <button key={addon.name} aria-pressed={selectedAddons.includes(addon.name)}
                  onClick={() => toggleAddon(addon.name)} className={cardStyle + (selectedAddons.includes(addon.name) ? " border-white bg-white text-black" : " border-[#4b4b4b] hover:border-white")}>
                  <span className="flex items-center justify-between gap-4"><span><span className="block text-xl">{addon.name}</span>
                    <span className="mt-2 block text-base opacity-70">{addon.description}</span></span><span className="shrink-0 text-base">{addon.price === undefined ? "Quote" : (addon.from ? "From " : "") + addon.price + " €"}</span></span>
                </button>)}
              </div>}
              {step === detailsStep && <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2">
                {([["first", "FIRST NAME"], ["last", "LAST NAME"], ["email", "EMAIL"], ["phone", "PHONE NUMBER"], ["brand", "CAR BRAND"], ["model", "CAR MODEL"]] as const).map(([key, label]) =>
                  <label key={key} className="relative block">
                    <input className={fieldStyle} type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
                      placeholder=" " autoComplete={key === "brand" || key === "model" ? "off" : undefined} value={details[key]} onChange={e => setDetails(d => ({ ...d, [key]: e.target.value }))}
                      onBlur={() => { if (key === "phone" && phoneKey(details.phone).length === 10) setDetails(d => ({ ...d, phone: formatPhone(d.phone) })); }} />
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#aaa] transition-all peer-focus:-top-0 peer-focus:bg-[#111212] peer-focus:px-1 peer-[:not(:placeholder-shown)]:-top-0 peer-[:not(:placeholder-shown)]:bg-[#111212] peer-[:not(:placeholder-shown)]:px-1">{label}</span>
                  </label>)}
                <label className="relative block sm:col-span-2">
                  <textarea placeholder=" " value={details.notes} onChange={e => setDetails(d => ({ ...d, notes: e.target.value }))}
                    className="peer min-h-28 w-full border border-[#4b4b4b] bg-transparent px-5 py-4 text-lg text-white outline-none focus:border-white" />
                  <span className="pointer-events-none absolute left-3 top-4 text-xs text-[#aaa] transition-all peer-focus:-top-2 peer-focus:bg-[#111212] peer-focus:px-1 peer-[:not(:placeholder-shown)]:-top-2 peer-[:not(:placeholder-shown)]:bg-[#111212] peer-[:not(:placeholder-shown)]:px-1">OPTIONAL NOTES</span>
                </label>
              </div>}
              {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
              {!isEnquiry && step === detailsStep && liveTimes && !liveTimes.includes(time) && <p role="alert" className="mt-4 text-sm text-red-400">This time is unavailable for the selected enhancements. Go back and choose another time.</p>}
              <div className="mt-7 flex justify-end gap-3 border-t border-[#777] pt-5">
                <button disabled={step === 0} onClick={() => setStep(s => s - 1)} className="inline-flex min-h-12 items-center gap-2 border border-[#555] px-5 text-sm disabled:opacity-30"><ArrowLeft size={16} /> BACK</button>
                <button disabled={!canContinue || submitting} onClick={next} className="inline-flex min-h-12 items-center gap-2 bg-white px-6 text-sm text-black disabled:opacity-40">{submitting ? "SENDING…" : step === detailsStep ? (isEnquiry ? "SEND ENQUIRY" : "BOOK NOW") : "CONTINUE"} <ArrowRight size={16} /></button>
              </div>
            </>}
          </section>
          <aside className="w-full max-w-[340px] justify-self-end bg-[#fafafa] px-6 pb-10 pt-5 text-[#111] sm:px-8" style={{ clipPath: receiptEdge }}>
            <p className="text-center font-mono text-sm font-bold tracking-[.3em]">PRIME DETAILING</p>
            <p className="mt-1 text-center font-mono text-[9px] tracking-widest text-[#777]">ATHENS GREECE</p>
            <p className="mt-7 text-center font-mono text-[10px] font-bold tracking-widest">{isEnquiry ? "SERVICE ENQUIRY" : "APPOINTMENT REQUEST"}</p>
            <div className="my-6 w-24 border-t border-dashed border-[#777]" />
            <div className="space-y-4 font-mono text-[10px] font-bold uppercase tracking-wider">
              <SummaryRow label="SERVICE" value={service?.name ?? "Not selected"} />
              <div><span className="text-[#888]">ADD-ONS</span>{selectedAddons.length ? selectedAddons.map(a => <p key={a} className="mt-1">+ {a}</p>) : <p className="mt-1">None selected</p>}</div>
              {!isEnquiry && <>
              <SummaryRow label="DATE" value={date ? format(new Date(date + "T12:00:00"), "MMM dd, yyyy") : "Not selected"} />
              <SummaryRow label="TIME" value={time || "Not selected"} />
              </>}
              <SummaryRow label="VEHICLE" value={[details.brand, details.model].filter(Boolean).join(" ") || "Not selected"} />
            </div>
            <div className="my-6 w-24 border-t border-dashed border-[#777]" />
            <p className="text-center font-mono text-[10px] font-bold leading-relaxed tracking-wider">{isEnquiry ? inspectionMessage : "Your appointment is not confirmed until Prime Detailing contacts you."}</p>
            <p className="mt-5 text-center font-mono text-base font-bold tracking-widest">THANK YOU</p>
          </aside>
        </div>
      </main>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between gap-3"><span className="shrink-0 text-[#888]">{label}</span><span className="text-right">{value}</span></div>;
}

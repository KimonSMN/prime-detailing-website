import { useId, useState } from "react";
import { addMonths, eachDayOfInterval, endOfMonth, format, isBefore, startOfMonth, startOfWeek, endOfWeek, subMonths } from "date-fns";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Helmet } from "react-helmet-async";
import SiteNavigation from "@/components/SiteNavigation";
import { vehicleModels } from "@/lib/vehicleSuggestions";
import "@fontsource-variable/inter";

type Service = {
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
    description: "Improve gloss and paint clarity.",
    price: 250,
    duration: "UPON INSPECTION",
  },
  {
    name: "One-Step Paint Correction",
    description: "Reduce visible paint defects with one polishing step.",
    price: 350,
    duration: "UPON INSPECTION",
  },
  {
    name: "Two-Step Paint Correction",
    description: "Restore clarity with a two-step polishing process.",
    price: 700,
    duration: "UPON INSPECTION",
  },
  {
    name: "Multi-Stage Paint Correction",
    description: "Correction planned after inspecting the paint.",
    quote: true,
    duration: "UPON INSPECTION",
  },
  {
    name: "Gyeon Ceramic Coatings",
    description: "Professional long-term protection for polished paintwork.",
    quote: true,
    duration: "1–7 DAYS",
  },
];
const addons: { name: string; description: string; price: number; from?: boolean }[] = [
  { name: "Spray Sealant", description: "Quick gloss and hydrophobic protection. Lasts 3 months.", price: 30 },
  { name: "Exterior Trim Ceramic Coating", description: "UV protection and color restoration. Lasts 3 years.", price: 100, from: true },
  { name: "Window Ceramic Coating", description: "Water repellency for clearer rain driving. Lasts 18 months.", price: 150, from: true },
  { name: "Wheel Ceramic Coating", description: "Protects wheel surfaces and makes cleaning easier.", price: 150, from: true },
  { name: "Headlight Restoration & Ceramic Coating", description: "Remove oxidation and seal for crisp night visibility.", price: 100, from: true },
];
const steps = ["SERVICE", "SELECT DATE & TIME", "ENHANCEMENTS", "YOUR DETAILS"];
const categories = [
  { title: "Detailing & Cleaning", services: services.slice(0, 5) },
  { title: "Paint Enhancement & Correction", services: services.slice(5) },
];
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
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<number | null>(null);
  const [service, setService] = useState<Service | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [date, setDate] = useState(initialDate);
  const [calendarMonth, setCalendarMonth] = useState(() => startOfMonth(new Date(initialDate() + "T12:00:00")));
  const [time, setTime] = useState("");
  const [details, setDetails] = useState({ first: "", last: "", email: "", phone: "", brand: "", model: "", notes: "" });
  const [complete, setComplete] = useState(false);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const canContinue = step === 0 ? Boolean(service)
    : step === 1 ? Boolean(date && time)
    : step === 2 ? true
    : Boolean(details.first && details.last && details.email && details.phone && details.brand && details.model);

  function toggleAddon(addon: string) {
    setSelectedAddons(values => values.includes(addon) ? values.filter(x => x !== addon) : [...values, addon]);
  }
  function next() {
    if (!canContinue) return;
    if (step === 3) setComplete(true);
    else setStep(s => s + 1);
  }
  function reset() {
    setComplete(false); setStep(0); setCategory(null); setService(null);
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
          <div className="pb-1 text-right text-xs text-[#aaa]">STEP<br /><span className="text-sm text-white">0{step + 1}/04</span></div>
        </header>
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,2.6fr)_minmax(230px,1fr)] lg:gap-[9%]">
          <section className="min-w-0">
            {complete ? (
              <div><h2 className="text-2xl">Thank you, {details.first}.</h2>
                <p className="mt-3 text-[#aaa]">Your appointment preview is complete.</p>
                <button onClick={reset} className="mt-6 border border-[#777] px-5 py-3">Start another request</button>
              </div>
            ) : <>
              <p className="mb-3 font-mono text-sm uppercase text-[#aaa]">0{step + 1} — {steps[step]}</p>
              <h2 className="mb-6 text-3xl font-medium md:text-4xl">
                {["Choose your service.", "When should we expect you?", "Any finishing touches?", "Let's finalize your booking."][step]}
              </h2>
              {step === 0 && (category === null ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {categories.map((item, index) => <button key={item.title} onClick={() => setCategory(index)}
                    className={cardStyle + " flex items-center justify-between border-[#4b4b4b] hover:border-white"}>
                    <span className="text-xl">{item.title}</span><ArrowRight size={20} />
                  </button>)}
                </div>
              ) : (
                <div className="space-y-2">
                  <button onClick={() => { setCategory(null); setService(null); }} className="mb-2 inline-flex items-center gap-2 text-sm text-[#aaa] hover:text-white"><ArrowLeft size={16} /> Change category</button>
                  {categories[category].services.map(item => <button key={item.name} aria-pressed={service === item}
                    onClick={() => setService(item)} className={cardStyle + (service === item ? " border-white bg-white text-black" : " border-[#4b4b4b] hover:border-white")}>
                    <span className="flex items-center justify-between gap-4"><span><span className="block text-xl">{item.name}</span>
                      <span className="mt-2 block text-base opacity-70">{item.description}</span></span>
                      <span className="shrink-0 text-base">{item.quote ? "Quote" : item.price + " €"}</span></span>
                  </button>)}
                </div>
              ))}
              {step === 1 && <div className="max-w-[720px]">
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
                    // Preview availability until the booking calendar is connected to live data.
                    const full = day.getDate() % 11 === 0 && key !== format(today, "yyyy-MM-dd");
                    const limited = day.getDate() % 5 === 0 && key !== format(today, "yyyy-MM-dd");
                    return <button key={key} type="button" disabled={outside || closed || full} aria-pressed={selected}
                      aria-label={format(day, "EEEE, MMMM d, yyyy")}
                      onClick={() => { setDate(key); setTime(""); }}
                      className={"flex aspect-square min-w-0 items-center justify-center rounded-lg border text-base transition-colors disabled:cursor-not-allowed " +
                        (outside ? "invisible" : closed ? "border-[#191a1a] bg-[#191a1a] text-[#555]" : selected ? "border-white bg-white text-black" :
                        full ? "border-[#191a1a] bg-[#191a1a] text-[#b63d3d]" : limited ? "border-[#d9ae24] bg-[#202121] text-[#e2bd35] hover:bg-[#292820]" : "border-[#319751] bg-[#202121] text-[#48bd69] hover:bg-[#202b23]")}>
                      {format(day, "d")}
                    </button>;
                  })}
                </div>
                <p className="mb-3 mt-5 text-xs text-[#aaa]">AVAILABLE TIMES</p>
                <div className="grid grid-cols-3 gap-2 sm:gap-3">
                  {slots.map(slot => <button key={slot} disabled={!date} aria-pressed={time === slot} onClick={() => setTime(slot)}
                    className={"min-h-11 border text-sm sm:text-base " + (time === slot ? "border-white bg-white text-black" : "border-[#666] hover:border-white")}>{slot}</button>)}
                </div>
              </div>}
              {step === 2 && <div className="space-y-2">
                {addons.map(addon => <button key={addon.name} aria-pressed={selectedAddons.includes(addon.name)}
                  onClick={() => toggleAddon(addon.name)} className={cardStyle + (selectedAddons.includes(addon.name) ? " border-white bg-white text-black" : " border-[#4b4b4b] hover:border-white")}>
                  <span className="flex items-center justify-between gap-4"><span><span className="block text-xl">{addon.name}</span>
                    <span className="mt-2 block text-base opacity-70">{addon.description}</span></span><span className="shrink-0 text-base">{addon.from ? "From " : ""}{addon.price} €</span></span>
                </button>)}
              </div>}
              {step === 3 && <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2">
                {([["first", "FIRST NAME"], ["last", "LAST NAME"], ["email", "EMAIL"], ["phone", "PHONE NUMBER"]] as const).map(([key, label]) =>
                  <label key={key} className="relative block">
                    <input className={fieldStyle} type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
                      placeholder=" " value={details[key]} onChange={e => setDetails(d => ({ ...d, [key]: e.target.value }))} />
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#aaa] transition-all peer-focus:-top-0 peer-focus:bg-[#111212] peer-focus:px-1 peer-[:not(:placeholder-shown)]:-top-0 peer-[:not(:placeholder-shown)]:bg-[#111212] peer-[:not(:placeholder-shown)]:px-1">{label}</span>
                  </label>)}
                <VehicleField label="CAR BRAND" value={details.brand} options={Object.keys(vehicleModels)} onChange={brand => setDetails(d => ({ ...d, brand }))} />
                <VehicleField label="CAR MODEL" value={details.model} options={vehicleModels[Object.keys(vehicleModels).find(b => b.toLowerCase() === details.brand.trim().toLowerCase()) ?? ""] ?? []} onChange={model => setDetails(d => ({ ...d, model }))} />
                <label className="relative block sm:col-span-2">
                  <textarea placeholder=" " value={details.notes} onChange={e => setDetails(d => ({ ...d, notes: e.target.value }))}
                    className="peer min-h-28 w-full border border-[#4b4b4b] bg-transparent px-5 py-4 text-lg text-white outline-none focus:border-white" />
                  <span className="pointer-events-none absolute left-3 top-4 text-xs text-[#aaa] transition-all peer-focus:-top-2 peer-focus:bg-[#111212] peer-focus:px-1 peer-[:not(:placeholder-shown)]:-top-2 peer-[:not(:placeholder-shown)]:bg-[#111212] peer-[:not(:placeholder-shown)]:px-1">OPTIONAL NOTES</span>
                </label>
              </div>}
              <div className="mt-7 flex justify-end gap-3 border-t border-[#777] pt-5">
                <button disabled={step === 0} onClick={() => setStep(s => s - 1)} className="inline-flex min-h-12 items-center gap-2 border border-[#555] px-5 text-sm disabled:opacity-30"><ArrowLeft size={16} /> BACK</button>
                <button disabled={!canContinue} onClick={next} className="inline-flex min-h-12 items-center gap-2 bg-white px-6 text-sm text-black disabled:opacity-40">{step === 3 ? "BOOK NOW" : "CONTINUE"} <ArrowRight size={16} /></button>
              </div>
            </>}
          </section>
          <aside className="w-full max-w-[340px] justify-self-end bg-[#fafafa] px-6 pb-10 pt-5 text-[#111] sm:px-8" style={{ clipPath: receiptEdge }}>
            <p className="text-center font-mono text-sm font-bold tracking-[.3em]">PRIME DETAILING</p>
            <p className="mt-1 text-center font-mono text-[9px] tracking-widest text-[#777]">ATHENS GREECE</p>
            <p className="mt-7 text-center font-mono text-[10px] font-bold tracking-widest">APPOINTMENT REQUEST</p>
            <div className="my-6 w-24 border-t border-dashed border-[#777]" />
            <div className="space-y-4 font-mono text-[10px] font-bold uppercase tracking-wider">
              <SummaryRow label="SERVICE" value={service?.name ?? "Not selected"} />
              <div><span className="text-[#888]">ADD-ONS</span>{selectedAddons.length ? selectedAddons.map(a => <p key={a} className="mt-1">+ {a}</p>) : <p className="mt-1">None selected</p>}</div>
              <SummaryRow label="DATE" value={date ? format(new Date(date + "T12:00:00"), "MMM dd, yyyy") : "Not selected"} />
              <SummaryRow label="TIME" value={time || "Not selected"} />
              <SummaryRow label="VEHICLE" value={[details.brand, details.model].filter(Boolean).join(" ") || "Not selected"} />
            </div>
            <div className="my-6 w-24 border-t border-dashed border-[#777]" />
            <p className="text-center font-mono text-[10px] font-bold leading-relaxed tracking-wider">Your appointment is not confirmed until Prime Detailing contacts you.</p>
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

function VehicleField({ label, value, options, onChange }: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const matches = options.filter(option => option.toLowerCase().startsWith(value.trim().toLowerCase())).slice(0, 8);
  const show = open && matches.length > 0 && !matches.some(option => option.toLowerCase() === value.trim().toLowerCase());

  function choose(option: string) {
    onChange(option);
    setOpen(false);
    setActive(-1);
  }

  return (
    <div className="relative">
      <label className="relative block">
        <input
          className={fieldStyle}
          placeholder=" "
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={show}
          aria-controls={show ? id : undefined}
          aria-activedescendant={show && active >= 0 ? id + "-" + active : undefined}
          value={value}
          onFocus={() => setOpen(true)}
          onBlur={() => { setOpen(false); setActive(-1); }}
          onChange={event => { onChange(event.target.value); setOpen(true); setActive(-1); }}
          onKeyDown={event => {
            if (event.key === "Escape") { setOpen(false); setActive(-1); }
            else if (show && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
              event.preventDefault();
              setActive(index => event.key === "ArrowDown" ? (index + 1) % matches.length : (index <= 0 ? matches.length - 1 : index - 1));
            } else if (show && event.key === "Enter" && active >= 0) {
              event.preventDefault();
              choose(matches[active]);
            }
          }}
        />
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#aaa] transition-all peer-focus:-top-0 peer-focus:bg-[#111212] peer-focus:px-1 peer-[:not(:placeholder-shown)]:-top-0 peer-[:not(:placeholder-shown)]:bg-[#111212] peer-[:not(:placeholder-shown)]:px-1">{label}</span>
      </label>
      {show && <div id={id} role="listbox" aria-label={label + " suggestions"} className="absolute inset-x-0 top-full z-20 mt-1 max-h-56 overflow-y-auto border border-[#555] bg-[#191a1a] shadow-lg">
        {matches.map((option, index) => <div key={option} id={id + "-" + index} role="option" aria-selected={active === index}
          onMouseDown={event => event.preventDefault()} onClick={() => choose(option)}
          className={"cursor-pointer px-4 py-3 text-base hover:bg-white/10 " + (active === index ? "bg-white/10" : "")}>{option}</div>)}
      </div>}
    </div>
  );
}

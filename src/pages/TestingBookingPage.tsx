import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { Helmet } from "react-helmet-async";
import {
  format,
  parseISO,
  startOfMonth,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  startOfWeek,
  endOfWeek,
} from "date-fns";
import { el, enGB } from "date-fns/locale";
import { useTranslation } from "react-i18next";
import SiteNavigation from "@/components/SiteNavigation";
import { useStudio } from "@/lib/useStudio";
import { adminTestingRequest } from "@/lib/testingBackend";
import { athensDateKey, getBookingStartTimes } from "@/lib/bookingDuration";
import { formatPhone, phoneKey } from "@/lib/clientContact";
import { availableUpgrades, conflicts, estimate, sizes, type Size } from "@/lib/studioCatalog";
import "@fontsource-variable/inter";

const receiptEdge =
  "polygon(0 0, 100% 0, 100% calc(100% - 12px), " +
  Array.from({ length: 41 }, (_, i) => 100 - i * 2.5 + "% " + (i % 2 === 0 ? "calc(100% - 12px)" : "100%")).join(", ") +
  ", 0 0)";
const cardStyle = "w-full border px-5 py-5 text-left transition-colors sm:px-6";
const fieldStyle =
  "peer w-full border border-[#4b4b4b] bg-transparent px-5 py-4 text-lg text-white outline-none focus:border-white";

const card = (pressed: boolean) =>
  cardStyle + (pressed ? " border-white bg-white text-black" : " border-[#4b4b4b] hover:border-white");
const labelClass =
  "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs uppercase text-[#aaa] transition-all peer-focus:top-0 peer-focus:bg-[#111212] peer-focus:px-1 peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:bg-[#111212] peer-[:not(:placeholder-shown)]:px-1";
type CalendarDay = { status: "open" | "limited" | "full"; times: { time: string; until: string }[] };

export default function TestingBookingPage() {
  const { catalog, revision, isError, t, name, cost, money, timing, description, lines } = useStudio();
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === "el" ? el : enGB;
  const [params] = useSearchParams();
  const [id, setId] = useState(params.get("service") ?? "");
  const selected = catalog?.items.find((s) => s.id === id && s.mode !== "upgrade");
  const [group, setGroup] = useState("");
  const category = selected?.category ?? group;
  const [step, setStep] = useState(0);
  const [size, setSize] = useState<Size | undefined>(sizes.find((s) => s === params.get("size")));
  const [ids, setIds] = useState<string[]>([]);
  const today = parseISO(athensDateKey(new Date()));
  const [month, setMonth] = useState(() => startOfMonth(today));
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [details, setDetails] = useState({
    first: "",
    last: "",
    email: "",
    phone: "",
    brand: "",
    model: "",
    notes: "",
  });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [complete, setComplete] = useState(false);
  const [requestId] = useState(() => crypto.randomUUID());
  const title = useRef<HTMLHeadingElement>(null);
  const options = catalog && selected ? availableUpgrades(catalog, selected) : [];
  const result = selected && catalog && size ? estimate(catalog, id, size, ids) : null;
  const vehicle = [details.brand.trim(), details.model.trim()].filter(Boolean).join(" ");
  const query = new URLSearchParams({
    serviceId: id,
    size: size ?? "",
    addonIds: ids.join(","),
    month: format(month, "yyyy-MM"),
  });
  const calendar = useQuery({
    queryKey: ["studio-month", query.toString(), revision],
    enabled: !!result?.bookable && step === 2,
    queryFn: () => adminTestingRequest<{ days: Record<string, CalendarDay> }>("/api/testing-booking?" + query),
    retry: 1,
  });
  const calendarDays = calendar.data?.days;
  const slot = calendarDays?.[date]?.times.find((s) => s.time === time);
  const action = result?.bookable ? "submit" : selected?.mode === "consultation" ? "consultation" : "quote";
  const showAppointment = !selected || (result ? result.bookable : selected.mode === "appointment");
  const starting = result && (!result.service.sizes || result.addons.some((a) => !a.sizes && a.mode !== "upgrade"));
  const total =
    !size && ids.length
      ? t("chooseSize")
      : result
        ? (starting && result.price != null ? t("from") + " " : "") + money(result.price)
        : selected
          ? cost(selected)
          : "";
  const canContinue = [
    !!selected,
    !!result && !!details.brand.trim() && !!details.model.trim(),
    !!result && (!result.bookable || !!slot),
    !!details.first.trim() && !!details.last.trim() && !!details.email.trim() && !!details.phone.trim(),
  ][step];
  const steps = [
    "serviceLabel",
    options.length ? "enhancements" : "vehicle",
    result?.bookable ? "schedule" : "summary",
    "contact",
  ];
  const headings = [
    "service",
    options.length ? "finishing" : "vehicle",
    result?.bookable ? "when" : "review",
    "finalize",
  ];
  function go(next: number) {
    setFailed(false);
    setStep(next);
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView();
    });
  }
  function choose(serviceId: string, categoryId: string) {
    setGroup(categoryId);
    setId(serviceId);
    setIds([]);
    setTime("");
    setDate("");
  }
  async function submit() {
    if (!result || busy || (result.bookable && !slot)) return;
    setBusy(true);
    setFailed(false);
    try {
      await adminTestingRequest("/api/testing-booking", {
        method: "POST",
        body: JSON.stringify({
          action: result.bookable ? "book" : "quote",
          requestId,
          revision,
          serviceId: id,
          addonIds: ids,
          size,
          vehicle,
          name: details.first.trim() + " " + details.last.trim(),
          email: details.email,
          phone: details.phone,
          notes: details.notes,
          ...(result.bookable ? { date, time } : {}),
        }),
      });
      setComplete(true);
      title.current?.scrollIntoView();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }
  function input(key: Exclude<keyof typeof details, "notes">) {
    return (
      <label key={key} className="relative block min-w-0">
        <input
          className={fieldStyle}
          type={key === "email" ? "email" : key === "phone" ? "tel" : "text"}
          required
          placeholder=" "
          maxLength={key === "email" ? 320 : key === "phone" ? 100 : 99}
          autoComplete={
            { first: "given-name", last: "family-name", email: "email", phone: "tel", brand: "off", model: "off" }[key]
          }
          value={details[key]}
          onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
          onBlur={() => {
            if (key === "phone" && phoneKey(details.phone).length === 10)
              setDetails((d) => ({ ...d, phone: formatPhone(d.phone) }));
          }}
        />
        <span className={labelClass}>{t(key === "model" ? "carModel" : key)}</span>
      </label>
    );
  }
  return (
    <div className="min-h-screen bg-[#111212] font-[family-name:'Inter_Variable',Arial,sans-serif] text-white [overflow-wrap:anywhere]">
      <Helmet>
        <title>{t("appointment") + " | Prime Detailing"}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <SiteNavigation />
      <main className="mx-auto w-[90%] max-w-[1500px] py-10 md:py-14">
        <header className="mb-8 flex items-end justify-between gap-3 border-b border-[#777] pb-4 md:mb-10">
          <h1
            ref={title}
            tabIndex={-1}
            className="scroll-mt-8 text-balance text-[clamp(1.75rem,9.25vw,3rem)] font-bold leading-[1.05] outline-none sm:text-7xl md:text-8xl"
          >
            {t("appointment")}
          </h1>
          {!complete && (
            <div className="shrink-0 pb-1 text-right text-xs uppercase text-[#aaa]">
              {t("step")}
              <br />
              <span className="text-sm text-white">0{step + 1}/04</span>
            </div>
          )}
        </header>
        {isError ? (
          <p role="alert">{t("error")}</p>
        ) : !catalog ? (
          <p role="status">{t("loading")}</p>
        ) : (
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,2.6fr)_minmax(230px,1fr)] lg:gap-[9%]">
            {complete ? (
              <div role="status">
                <h2 className="text-2xl">{t("received")}</h2>
                <p className="mt-3 text-[#aaa]">{t(result?.bookable ? "pending" : "manual")}</p>
                <a className="mt-6 inline-block border border-[#777] px-5 py-3" href="/testing-booking">
                  {t("again")}
                </a>
              </div>
            ) : (
              <form
                className="min-w-0"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!canContinue || busy) return;
                  if (step < 3) go(step + 1);
                  else void submit();
                }}
              >
                <p className="mb-3 font-mono text-sm uppercase text-[#aaa]">
                  0{step + 1} — {t(steps[step])}
                </p>
                <h2 className="mb-6 text-3xl font-medium md:text-4xl">{t(headings[step])}</h2>
                {step === 0 &&
                  (!category ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {catalog.categories.map((c) => (
                        <button
                          type="button"
                          className={card(false) + " flex items-center justify-between gap-4"}
                          key={c.id}
                          onClick={() => choose("", c.id)}
                        >
                          <span className="text-xl">{name(c)}</span>
                          <ArrowRight className="shrink-0" size={20} />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={() => choose("", "")}
                        className="mb-2 inline-flex items-center gap-2 text-sm text-[#aaa] hover:text-white"
                      >
                        <ArrowLeft size={16} />
                        {t("changeCategory")}
                      </button>
                      {catalog.items
                        .filter((s) => s.category === category && s.mode !== "upgrade")
                        .map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            aria-pressed={id === s.id}
                            onClick={() => {
                              if (id !== s.id) choose(s.id, category);
                            }}
                            className={card(id === s.id)}
                          >
                            <span className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-4">
                              <span>
                                <span className="block text-xl">{name(s)}</span>
                                <span className="mt-2 block text-base opacity-70">{description(s)}</span>
                              </span>
                              <span className="shrink-0 text-base sm:max-w-[32%] sm:text-right">
                                {cost(s, size)}
                                <span className="mt-1 block text-xs opacity-70">{timing(s)}</span>
                              </span>
                            </span>
                          </button>
                        ))}
                    </div>
                  ))}
                {step === 1 && selected && (
                  <>
                    <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2">
                      {input("brand")}
                      {input("model")}
                    </div>
                    <fieldset className="my-7">
                      <legend className="mb-3 text-xs uppercase text-[#aaa]">{t("size")}</legend>
                      <div className="grid grid-cols-3 gap-2">
                        {sizes.map((s) => (
                          <button
                            type="button"
                            key={s}
                            onClick={() => {
                              setSize(s);
                              setTime("");
                            }}
                            aria-pressed={size === s}
                            className={card(size === s) + " !px-2 !py-4 !text-center text-sm sm:text-base"}
                          >
                            {t(s)}
                            {selected.sizes && <span className="mt-1 block opacity-70">{cost(selected, s)}</span>}
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    {!!options.length && (
                      <fieldset className="space-y-2">
                        <legend className="mb-3 text-xs uppercase text-[#aaa]">{t("upgrades")}</legend>
                        {options.map((a) => {
                          const checked = ids.includes(a.id);
                          const disabled = !checked && options.some((b) => ids.includes(b.id) && conflicts(a, b));
                          return (
                            <button
                              type="button"
                              key={a.id}
                              aria-pressed={checked}
                              disabled={disabled}
                              onClick={() => {
                                setIds(checked ? ids.filter((x) => x !== a.id) : [...ids, a.id]);
                                setTime("");
                              }}
                              className={card(checked) + " disabled:cursor-not-allowed disabled:opacity-50"}
                            >
                              <span className="flex items-center justify-between gap-4">
                                <span>
                                  <span className="block text-xl">{name(a)}</span>
                                  <span className="mt-2 block opacity-70">
                                    {disabled
                                      ? t("unavailable")
                                      : a.years
                                        ? timing(a)
                                        : a.surface
                                          ? null
                                          : description(a)}
                                  </span>
                                </span>
                                <span className="shrink-0 text-base">{cost(a, size)}</span>
                              </span>
                            </button>
                          );
                        })}
                      </fieldset>
                    )}
                  </>
                )}
                {step === 2 &&
                  result &&
                  (result.bookable ? (
                    <div className="max-w-[720px]">
                      <div className="mb-2 flex items-center justify-between">
                        {[-1, 0, 1].map((n) =>
                          n === 0 ? (
                            <span key={n} className="text-lg font-medium">
                              {format(month, "MMMM yyyy", { locale })}
                            </span>
                          ) : (
                            <button
                              type="button"
                              key={n}
                              aria-label={t(n < 0 ? "prevMonth" : "nextMonth")}
                              disabled={n < 0 && month <= startOfMonth(today)}
                              onClick={() => {
                                setMonth(addMonths(month, n));
                                setDate("");
                                setTime("");
                              }}
                              className="p-2 disabled:opacity-30"
                            >
                              {n < 0 ? <ArrowLeft size={20} /> : <ArrowRight size={20} />}
                            </button>
                          ),
                        )}
                      </div>
                      <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                        {eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(month) }).map((d) => (
                          <span key={d.getDay()} className="pb-2 text-center text-xs text-[#aaa]">
                            {format(d, "EEE", { locale })}
                          </span>
                        ))}
                        {eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(endOfMonth(month)) }).map(
                          (day) => {
                            const key = format(day, "yyyy-MM-dd");
                            const outside = day.getMonth() !== month.getMonth();
                            const closed = day.getDay() === 0 || day < today;
                            const status = calendarDays?.[key]?.status;
                            const full = status === "full";
                            return (
                              <button
                                key={key}
                                type="button"
                                disabled={outside || closed || full || !status}
                                aria-pressed={date === key}
                                aria-label={format(day, "PPPP", { locale })}
                                onClick={() => {
                                  setDate(key);
                                  setTime("");
                                }}
                                className={
                                  "flex aspect-square min-w-0 items-center justify-center rounded-lg border text-base transition-colors disabled:cursor-not-allowed " +
                                  (outside
                                    ? "invisible"
                                    : closed
                                      ? "border-[#191a1a] bg-[#191a1a] text-[#555]"
                                      : full
                                        ? "border-[#191a1a] bg-[#191a1a] text-[#b63d3d]"
                                        : date === key
                                          ? "border-white bg-white text-black"
                                          : !status
                                            ? "border-[#333] bg-[#191a1a] text-[#666]"
                                            : status === "limited"
                                              ? "border-[#d9ae24] bg-[#202121] text-[#e2bd35] hover:bg-[#292820]"
                                              : "border-[#319751] bg-[#202121] text-[#48bd69] hover:bg-[#202b23]")
                                }
                              >
                                {format(day, "d")}
                              </button>
                            );
                          },
                        )}
                      </div>
                      <p className="mb-3 mt-5 text-xs uppercase text-[#aaa]" role="status">
                        {t(
                          calendar.isError
                            ? "failed"
                            : !calendarDays
                              ? "loading"
                              : !date
                                ? "chooseDay"
                                : calendarDays[date]?.times.length
                                  ? "times"
                                  : "empty",
                        )}
                      </p>
                      {date && (
                        <div className="grid grid-cols-3 gap-2 sm:gap-3">
                          {getBookingStartTimes(date).map((start) => {
                            const available = calendarDays?.[date]?.times.some((s) => s.time === start);
                            return (
                              <button
                                type="button"
                                key={start}
                                disabled={!available}
                                aria-pressed={time === start}
                                onClick={() => setTime(start)}
                                className={
                                  "min-h-11 border px-2 text-sm sm:text-base " +
                                  (time === start
                                    ? "border-white bg-white text-black"
                                    : available
                                      ? "border-[#666] hover:border-white"
                                      : "border-[#333] text-[#777]")
                                }
                              >
                                {start}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-5 leading-relaxed">
                      <h3 className="text-xl font-medium">{name(result.service)}</h3>
                      <p>{description(result.service)}</p>
                      <ul className="space-y-2 text-neutral-300">
                        {lines(result.service).map((line, i) => (
                          <li className="flex gap-2" key={i}>
                            {line.startsWith("# ") ? (
                              <strong>{line.slice(2)}</strong>
                            ) : (
                              <>
                                <Check size={17} className="mt-1 shrink-0" />
                                {line}
                              </>
                            )}
                          </li>
                        ))}
                      </ul>
                      {result.addons.map((a) => (
                        <p key={a.id}>
                          + {name(a)} · {cost(a, size)}
                        </p>
                      ))}
                      <p className="border-t border-neutral-700 pt-4 text-xl">
                        {t("estimate")} · {total}
                      </p>
                      <p>{t("manual")}</p>
                    </div>
                  ))}
                {step === 3 && (
                  <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2">
                    {input("first")}
                    {input("last")}
                    {input("email")}
                    {input("phone")}
                    <label className="relative block sm:col-span-2">
                      <textarea
                        placeholder=" "
                        value={details.notes}
                        maxLength={5000}
                        onChange={(e) => setDetails({ ...details, notes: e.target.value })}
                        className={fieldStyle + " min-h-28"}
                      />
                      <span className={labelClass + " !top-5 peer-focus:!top-0 peer-[:not(:placeholder-shown)]:!top-0"}>
                        {t("notes")}
                      </span>
                    </label>
                  </div>
                )}
                {step > 0 && <p className="mt-5 text-sm leading-relaxed text-neutral-400">{t("inspection")}</p>}
                {failed && (
                  <p role="alert" className="mt-4 text-sm text-red-400">
                    {t("failed")}
                  </p>
                )}
                <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-[#777] pt-5">
                  <button
                    type="button"
                    disabled={step === 0 || busy}
                    onClick={() => go(step - 1)}
                    className="inline-flex min-h-12 items-center gap-2 border border-[#555] px-5 text-sm uppercase disabled:opacity-30"
                  >
                    <ArrowLeft size={16} />
                    {t("previous")}
                  </button>
                  <button
                    key={step}
                    disabled={!canContinue || busy}
                    type="submit"
                    className="inline-flex min-h-12 items-center gap-2 bg-white px-6 text-sm uppercase text-black disabled:opacity-40"
                  >
                    {t(busy ? "sending" : step === 3 ? action : "next")}
                    <ArrowRight size={16} />
                  </button>
                </div>
              </form>
            )}
            <aside
              aria-live="polite"
              className="w-full max-w-[340px] justify-self-center bg-[#fafafa] px-6 pb-10 pt-5 text-[#111] sm:px-8 lg:sticky lg:top-6 lg:justify-self-end"
              style={{ clipPath: receiptEdge }}
            >
              <p className="text-center font-mono text-sm font-bold tracking-[.3em]">PRIME DETAILING</p>
              <p className="mt-1 text-center font-mono text-[9px] tracking-widest text-[#777]">ATHENS GREECE</p>
              <p className="mt-7 text-center font-mono text-[10px] font-bold uppercase tracking-widest">
                {t(showAppointment ? "appointmentRequest" : action)}
              </p>
              <div className="my-6 w-24 border-t border-dashed border-[#777]" />
              <div className="space-y-4 font-mono text-[10px] font-bold uppercase tracking-wider">
                <SummaryRow label={t("serviceLabel")} value={selected ? name(selected) : t("notSelected")} />
                <div>
                  <span className="text-[#666]">{t("enhancements")}</span>
                  {ids.length ? (
                    options
                      .filter((a) => ids.includes(a.id))
                      .map((a) => (
                        <p key={a.id} className="mt-1">
                          + {name(a)} · {cost(a, size)}
                        </p>
                      ))
                  ) : (
                    <p className="mt-1">{t("none")}</p>
                  )}
                </div>
                {showAppointment && (
                  <>
                    <SummaryRow
                      label={t("date")}
                      value={date ? format(parseISO(date), "PP", { locale }) : t("notSelected")}
                    />
                    <SummaryRow label={t("time")} value={time || t("notSelected")} />
                  </>
                )}
                {slot && <SummaryRow label={t("until")} value={slot.until} />}
                <SummaryRow
                  label={t("vehicle")}
                  value={[vehicle, size && t(size)].filter(Boolean).join(" · ") || t("notSelected")}
                />
                {selected && timing(selected) && <p>{timing(selected)}</p>}
                {!!result?.minutes && <SummaryRow label={t("duration")} value={result.minutes + " " + t("minutes")} />}
                {selected && <SummaryRow label={t("estimate")} value={total} />}
              </div>
              <div className="my-6 w-24 border-t border-dashed border-[#777]" />
              <p className="text-center font-mono text-[10px] font-bold leading-relaxed tracking-wider">
                {t(showAppointment ? "confirmation" : "reserve")}
              </p>
              <p className="mt-5 text-center font-mono text-base font-bold uppercase tracking-widest">{t("thanks")}</p>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-[#666]">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

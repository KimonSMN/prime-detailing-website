import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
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
import { Skeleton } from "@/components/ui/skeleton";
import { useStudio } from "@/lib/useStudio";
import { adminTestingRequest, isLocalTestingPreview, testingCatalogueRequest } from "@/lib/testingBackend";
import { athensDateKey, getBookingStartTimes } from "@/lib/bookingDuration";
import { formatPhone, phoneKey } from "@/lib/clientContact";
import {
  availableUpgrades,
  conflicts,
  bookingEstimate,
  isInspectionEnquiry,
  testingServiceGroups,
  sizes,
} from "@/lib/studioCatalog";
import "@fontsource-variable/inter";

const emptyDetails = {
  first: "",
  last: "",
  email: "",
  phone: "",
  brand: "",
  model: "",
  notes: "",
};
const bookingLayout = "grid items-start gap-10 lg:grid-cols-[minmax(0,2.6fr)_minmax(230px,1fr)] lg:gap-[9%]";
const skeletonTone = "bg-white/[.08] motion-reduce:animate-none";
const cardStyle =
  "w-full border px-5 py-5 text-left transition-[opacity,background-color,border-color,color] duration-300 motion-reduce:transition-none sm:px-6";
const fieldStyle =
  "peer w-full border border-[#4b4b4b] bg-transparent px-5 py-4 text-lg text-white outline-none focus:border-white";

const card = (pressed: boolean) =>
  cardStyle + (pressed ? " border-white bg-white text-black" : " border-[#4b4b4b] hover:border-white");
const labelClass =
  "pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs uppercase text-[#aaa] transition-all peer-focus:top-0 peer-focus:bg-[#111212] peer-focus:px-1 peer-[:not(:placeholder-shown)]:top-0 peer-[:not(:placeholder-shown)]:bg-[#111212] peer-[:not(:placeholder-shown)]:px-1";
type CalendarDay = { status: "open" | "limited" | "full" | "closed"; times: { time: string; until: string }[] };

export default function TestingBookingPage() {
  const { catalog, revision, isError, t, name, cost, money, timing, description } = useStudio();
  const { i18n } = useTranslation();
  const locale = i18n.resolvedLanguage === "el" ? el : enGB;
  const [params] = useSearchParams();
  const [id, setId] = useState(params.get("service") ?? "");
  const groups = testingServiceGroups(catalog)
    .map((group) => ({ ...group, items: group.items.filter((item) => !item.surface) }))
    .filter((group) => group.items.length > 0);
  const selectedGroup = groups.find((g) => g.items.some((item) => item.id === id));
  const selected = selectedGroup?.items.find((item) => item.id === id);
  const [group, setGroup] = useState(params.get("category") ?? "");
  const category = selectedGroup?.id ?? group;
  const [step, setStep] = useState(0);
  const size = sizes.find((s) => s === params.get("size"));
  const [ids, setIds] = useState<string[]>([]);
  const today = parseISO(athensDateKey(new Date()));
  const [month, setMonth] = useState(() => startOfMonth(today));
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [details, setDetails] = useState(emptyDetails);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [complete, setComplete] = useState(false);
  const [requestId] = useState(() => crypto.randomUUID());
  const title = useRef<HTMLHeadingElement>(null);
  const options = catalog && selected ? availableUpgrades(catalog, selected) : [];
  const selectionUnavailable =
    !!catalog && ((!!id && !selected) || ids.some((id) => !options.some((option) => option.id === id)));
  useEffect(() => {
    if (!selectionUnavailable || complete) return;
    if (!selected) {
      setId("");
      setGroup("");
    }
    setIds([]);
    setTime("");
    setStep(0);
    setFailed(true);
  }, [selectionUnavailable, selected, complete]);
  const result = selected && catalog && !selectionUnavailable ? bookingEstimate(catalog, id, size, ids) : null;
  const isEnquiry = result ? !result.canUseCalendar : !!selected && isInspectionEnquiry(selected);
  const detailsStep = isEnquiry ? 2 : 3;
  const vehicle = [details.brand.trim(), details.model.trim()].filter(Boolean).join(" ");
  const query = new URLSearchParams({
    serviceId: id,
    ...(size ? { size } : {}),
    addonIds: ids.join(","),
    month: format(month, "yyyy-MM"),
  });
  const calendar = useQuery({
    queryKey: ["studio-month", query.toString(), revision],
    enabled: !!result && !isEnquiry && step >= 2,
    queryFn: () => testingCatalogueRequest<{ days: Record<string, CalendarDay> }>(query),
    retry: 1,
  });
  const calendarDays = calendar.data?.days;
  const calendarLoading = calendar.isPending;
  const slot = calendarDays?.[date]?.times.find((s) => s.time === time);
  const action = isEnquiry ? "sendEnquiry" : "submit";
  const canContinue =
    step === 0 || step === 1
      ? !!selected
      : step < detailsStep
        ? !!slot
        : (isEnquiry || !!slot) &&
          !!details.brand.trim() &&
          !!details.model.trim() &&
          !!details.first.trim() &&
          !!details.last.trim() &&
          !!details.email.trim() &&
          !!details.phone.trim();
  const headings = ["service", "finishing", "when", "finalize"];
  function go(next: number) {
    setFailed(false);
    setStep(next);
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      title.current?.scrollIntoView();
    });
  }
  function goBack() {
    if (step === 0 || busy) return;
    if (step === 1) {
      setIds([]);
    } else if (step === detailsStep) {
      setDetails(emptyDetails);
    } else {
      setDate("");
      setTime("");
    }
    go(step - 1);
  }
  function choose(serviceId: string, categoryId: string) {
    setGroup(categoryId);
    setId(serviceId);
    const requestedAddon = params.get("addon");
    const service = groups.find((group) => group.id === categoryId)?.items.find((item) => item.id === serviceId);
    setIds(
      catalog &&
        service &&
        requestedAddon &&
        availableUpgrades(catalog, service).some((item) => item.id === requestedAddon)
        ? [requestedAddon]
        : [],
    );
    setTime("");
    setDate("");
  }
  async function submit() {
    if (isLocalTestingPreview || !result || busy || (!isEnquiry && !slot)) return;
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
          notes: [
            !result.bookable && !isEnquiry && date && time
              ? "Preferred arrival (subject to confirmation): " + date + " " + time
              : "",
            details.notes,
          ]
            .filter(Boolean)
            .join("\n"),
          ...(!isEnquiry ? { date, time } : {}),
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
              <span className="text-sm text-white">
                {step + 1}/{detailsStep + 1}
              </span>
            </div>
          )}
        </header>
        {isLocalTestingPreview && (
          <p className="mb-6 text-sm text-neutral-300">
            Local preview uses sample services and availability. Requests cannot be submitted.
          </p>
        )}
        {isError ? (
          <p role="alert">{t("error")}</p>
        ) : !catalog ? (
          <div className={bookingLayout} aria-busy="true">
            <span className="sr-only" role="status">{t("loading")}</span>
            <div aria-hidden="true">
              <Skeleton className={skeletonTone + " mb-6 h-9 w-3/5 max-w-80 rounded-none md:h-10"} />
              <div className="grid gap-3 sm:grid-cols-2">
                {[0, 1].map((key) => (
                  <div key={key} className="space-y-3 border border-white/10 px-5 py-5 sm:px-6">
                    <Skeleton className={skeletonTone + " h-6 w-3/5 rounded-none"} />
                    <Skeleton className={skeletonTone + " h-4 w-4/5 rounded-none"} />
                  </div>
                ))}
              </div>
            </div>
            <div aria-hidden="true" className="w-full max-w-[410px] space-y-4 justify-self-center rounded-2xl bg-[#1b1b1b] p-5 sm:p-6 lg:justify-self-end">
              <Skeleton className={skeletonTone + " h-3 w-20"} />
              <Skeleton className={skeletonTone + " h-6 w-2/3"} />
              <Skeleton className={skeletonTone + " h-4 w-1/2"} />
            </div>
          </div>
        ) : (
          <div className={bookingLayout}>
            {complete ? (
              <div role="status">
                <h2 className="text-2xl">{t("received")}</h2>
                <p className="mt-3 text-[#aaa]">
                  {t(isEnquiry ? "inspectionEnquiry" : result?.bookable ? "pending" : "manual")}
                </p>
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
                  if (step < detailsStep) go(step + 1);
                  else void submit();
                }}
              >
                <h2 className="mb-6 text-3xl font-medium md:text-4xl">
                  {t(headings[step === detailsStep ? 3 : step])}
                </h2>
                {isEnquiry && <p className="mb-6 text-neutral-300">{t("inspectionEnquiry")}</p>}
                {step === 0 &&
                  (!category ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {groups.map((c) => (
                        <button
                          type="button"
                          className={card(false) + " flex items-center justify-between gap-4"}
                          key={c.id}
                          onClick={() => choose("", c.id)}
                        >
                          <span className="text-xl">{t("groups." + c.id + ".name")}</span>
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
                      {groups
                        .find((g) => g.id === category)
                        ?.items.map((s) => (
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
                                setTime("");
                                setIds(checked ? ids.filter((x) => x !== a.id) : [...ids, a.id]);
                              }}
                              className={
                                card(checked) +
                                " disabled:cursor-not-allowed disabled:border-neutral-700 disabled:bg-neutral-900 disabled:text-neutral-400 disabled:opacity-40"
                              }
                            >
                              <span className="flex items-center justify-between gap-4">
                                <span>
                                  <span className="block text-xl">{name(a)}</span>
                                  <span className="mt-2 block opacity-70">
                                    {disabled
                                      ? t("unavailable")
                                      : a.description ===
                                          "Additional surface protection, available separately by enquiry."
                                        ? t("enhancementHelp." + a.id, { defaultValue: description(a) })
                                        : description(a)}
                                  </span>
                                </span>
                                <span className="shrink-0 text-base">
                                  {cost(a, size)}
                                  {a.years && <span className="mt-1 block text-xs">{timing(a)}</span>}
                                </span>
                              </span>
                            </button>
                          );
                        })}
                      </fieldset>
                    )}
                  </>
                )}
                {step === 2 && !isEnquiry && result && (
                  <div className="max-w-[720px]">
                    {!result.bookable && <p className="mb-5 text-sm text-neutral-400">{t("preferred")}</p>}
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
                    <div className="grid grid-cols-7 gap-1.5 sm:gap-2" aria-busy={calendarLoading}>
                      {eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(month) }).map((d) => (
                        <span key={d.getDay()} className="pb-2 text-center text-xs text-[#aaa]">
                          {format(d, "EEE", { locale })}
                        </span>
                      ))}
                      {eachDayOfInterval({ start: startOfWeek(month), end: endOfWeek(endOfMonth(month)) }).map(
                        (day) => {
                          const key = format(day, "yyyy-MM-dd");
                          const outside = day.getMonth() !== month.getMonth();
                          if (calendarLoading) {
                            return (
                              <Skeleton
                                key={key}
                                aria-hidden="true"
                                className={skeletonTone + " aspect-square rounded-lg" + (outside ? " invisible" : "")}
                              />
                            );
                          }
                          const closed = day.getDay() === 0 || day < today || calendarDays?.[key]?.status === "closed";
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
                    {calendarLoading ? (
                      <div className="mb-3 mt-5">
                        <span className="sr-only" role="status">{t("loading")}</span>
                        <Skeleton aria-hidden="true" className={skeletonTone + " h-4 w-32 rounded-none"} />
                        <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-3" aria-hidden="true">
                          {[0, 1, 2].map((key) => (
                            <Skeleton key={key} className={skeletonTone + " h-11 rounded-none"} />
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="mb-3 mt-5 text-xs uppercase text-[#aaa]" role="status">
                        {t(
                          calendar.isError
                            ? "failed"
                            : !date
                              ? "chooseDay"
                              : calendarDays?.[date]?.times.length
                                ? "times"
                                : "empty",
                        )}
                      </p>
                    )}
                    {date && !calendarLoading && (
                      <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        {getBookingStartTimes(date).map((start) => {
                          const available = calendarDays?.[date]?.times.some((s) => s.time === start);
                          return (
                            <button
                              type="button"
                              key={format(parseISO(date + "T" + start), locale === el ? "HH:mm" : "hh:mm a", {
                                locale,
                              })}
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
                              {format(parseISO(date + "T" + start), locale === el ? "HH:mm" : "hh:mm a", { locale })}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
                {step === detailsStep && (
                  <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2">
                    {input("first")}
                    {input("last")}
                    {input("email")}
                    {input("phone")}
                    <div className="sm:col-span-2">
                      <div className="grid gap-x-5 gap-y-7 sm:grid-cols-2">
                        {input("brand")}
                        {input("model")}
                      </div>
                    </div>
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
                {step === 1 && !options.length && <p>{t("none")}</p>}
                {failed && (
                  <p role="alert" className="mt-4 text-sm text-red-400">
                    {t("failed")}
                  </p>
                )}
                <div className="mt-7 flex flex-wrap justify-end gap-3 border-t border-[#777] pt-5">
                  <button
                    type="button"
                    disabled={step === 0 || busy}
                    onClick={goBack}
                    className="inline-flex min-h-12 items-center gap-2 border border-[#555] px-5 text-sm uppercase disabled:opacity-30"
                  >
                    <ArrowLeft size={16} />
                    {t("previous")}
                  </button>
                  <button
                    key={step}
                    disabled={!canContinue || busy || (isLocalTestingPreview && step === detailsStep)}
                    type="submit"
                    className="inline-flex min-h-12 items-center gap-2 bg-white px-6 text-sm uppercase text-black disabled:opacity-40"
                  >
                    {busy ? (
                      <>
                        <span className="sr-only" role="status">{t("sending")}</span>
                        <Skeleton aria-hidden="true" className="h-4 w-24 rounded-none bg-black/35 motion-reduce:animate-none" />
                      </>
                    ) : (
                      <>
                        {t(step === detailsStep ? action : "next")}
                        <ArrowRight size={16} />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
            <aside
              aria-labelledby="booking-summary"
              aria-live="polite"
              className="w-full max-w-[410px] justify-self-center rounded-2xl bg-[#1b1b1b] p-5 text-white sm:p-6 lg:sticky lg:top-6 lg:justify-self-end"
            >
              <h2 id="booking-summary" className="text-[11px] font-medium uppercase tracking-[.15em] text-neutral-400">
                {t("summary")}
              </h2>
              {selected ? (
                <>
                  <p className="mt-4 text-[22px] font-semibold leading-tight">{name(selected)}</p>
                  {vehicle && <p className="mt-4 text-sm text-neutral-200">{vehicle}</p>}
                  {timing(selected) && <p className="mt-4 text-sm text-neutral-200">{timing(selected)}</p>}
                  {!!result?.addons.length && (
                    <ul className="mt-4 space-y-3 text-sm text-neutral-200">
                      {result.addons.map((addon) => (
                        <li key={addon.id} className="flex items-baseline justify-between gap-4">
                          <span>{name(addon)}</span>
                          <span className="shrink-0 text-right">{cost(addon, size)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-4 border-t border-neutral-700 pt-4">
                    <p className="text-sm text-neutral-200">{t("estimate")}</p>
                    <p className="mt-1 text-[22px] font-semibold leading-tight">
                      {result?.price != null && (!result.bookable || !size) && t("from") + " "}
                      {money(result?.price ?? null)}
                    </p>
                  </div>
                  <p className="mt-4 text-sm text-neutral-200">
                    {!isEnquiry && date && time
                      ? format(parseISO(date + "T" + time), "PP · p", { locale })
                      : t("reserve")}
                  </p>
                  {result?.bookable && slot && (
                    <p className="mt-1 text-sm text-neutral-300">
                      {t("until")} · {slot.until}
                    </p>
                  )}
                  <p className="mt-4 text-sm leading-relaxed text-neutral-400">
                    {t("inspection")}
                    {selected.labour ? " " + t("hoursNote") : ""}
                  </p>
                </>
              ) : (
                <p className="mt-4 text-sm text-neutral-300">{t("service")}</p>
              )}
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

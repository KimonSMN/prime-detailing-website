import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { StudioPage } from "@/components/Studio";
import { useStudio, eyebrow, pill } from "@/lib/useStudio";
import { adminTestingRequest } from "@/lib/testingBackend";
import { athensDateKey } from "@/lib/bookingDuration";
import { availableUpgrades, conflicts, estimate, sizes, type Size } from "@/lib/studioCatalog";

const field =
  "mt-2 block min-h-12 w-full min-w-0 border border-neutral-600 bg-[#111212] px-4 py-3 text-white [color-scheme:dark] focus:border-white";
const row = "flex w-full items-center justify-between gap-4 border border-neutral-700 p-5 text-left hover:border-white";
type Slot = { time: string; until: string };

export default function TestingBookingPage() {
  const { catalog, revision, isError, t, name, cost, money, timing, description } = useStudio();
  const [params] = useSearchParams();
  const [id, setId] = useState(params.get("service") ?? "");
  const selected = catalog?.items.find((s) => s.id === id && s.mode !== "upgrade");
  const [group, setGroup] = useState("");
  const category = selected?.category ?? group;
  const [step, setStep] = useState(0);
  const [vehicle, setVehicle] = useState("");
  const [size, setSize] = useState<Size | undefined>(sizes.find((s) => s === params.get("size")));
  const [ids, setIds] = useState<string[]>([]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [contact, setContact] = useState({ name: "", email: "", phone: "", notes: "" });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [complete, setComplete] = useState(false);
  const [requestId] = useState(() => crypto.randomUUID());
  const title = useRef<HTMLHeadingElement>(null);
  const options = catalog && selected ? availableUpgrades(catalog, selected) : [];
  const result = selected && catalog && size ? estimate(catalog, id, size, ids) : null;
  const query = new URLSearchParams({ serviceId: id, size: size ?? "", addonIds: ids.join(","), date });
  const slots = useQuery({
    queryKey: ["studio-times", query.toString(), revision],
    enabled: !!date && !!result?.bookable && step === 2,
    queryFn: () => adminTestingRequest<{ slots: Slot[] }>("/api/testing-booking?" + query),
    retry: 1,
  });
  const slot = slots.data?.slots.find((s) => s.time === time);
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
          ...contact,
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
  const action = result?.bookable ? "submit" : selected?.mode === "consultation" ? "consultation" : "quote";
  const starting = result && (!result.service.sizes || result.addons.some((a) => !a.sizes && a.mode !== "upgrade"));
  return (
    <StudioPage title={t("appointment")} error={isError} loading={!catalog}>
      <div className="mx-auto w-[90%] max-w-[1500px] py-10 md:py-14">
        <header className="mb-9 flex items-end justify-between gap-3 border-b border-neutral-600 pb-5">
          <h1
            className="scroll-mt-24 text-[clamp(2.5rem,6vw,6rem)] font-bold leading-[1.05] outline-none"
            tabIndex={-1}
            ref={title}
          >
            {t("appointment")}
          </h1>
          {!complete && <span className={eyebrow + " shrink-0 whitespace-nowrap"}>0{step + 1}/04</span>}
        </header>
        {complete ? (
          <div role="status" className="max-w-2xl space-y-6">
            <h2 className="text-3xl">{t("received")}</h2>
            <p>{t(result?.bookable ? "pending" : "manual")}</p>
            <a className={pill} href="/testing-booking">
              {t("again")}
            </a>
          </div>
        ) : (
          catalog && (
            <div className="grid items-start gap-9 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] lg:gap-[7%]">
              <form
                className="min-w-0 space-y-6"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (step < 3) go(step + 1);
                  else void submit();
                }}
              >
                {step === 0 && (
                  <>
                    <h2 className="text-3xl font-medium">
                      {t(selected ? "vehicle" : category ? "service" : "choose")}
                    </h2>
                    {!category ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        {catalog.categories.map((c) => (
                          <button
                            type="button"
                            className={row + (c.featured ? " bg-white/10" : "")}
                            key={c.id}
                            onClick={() => choose("", c.id)}
                          >
                            <span>
                              <strong className="text-xl">{name(c)}</strong>
                              <span className="mt-3 block text-sm text-neutral-400">{description(c)}</span>
                            </span>
                            <ArrowRight className="shrink-0" size={18} />
                          </button>
                        ))}
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="inline-flex items-center gap-2 text-sm text-neutral-300"
                          onClick={() => choose("", "")}
                        >
                          <ArrowLeft size={16} />
                          {t("back")}
                        </button>
                        {selected && (
                          <button type="button" className="ml-5 text-sm underline" onClick={() => choose("", category)}>
                            {t("service")}
                          </button>
                        )}
                        <div className="space-y-2">
                          {catalog.items
                            .filter(
                              (s) =>
                                s.category === category && s.mode !== "upgrade" && (!selected || s.id === selected.id),
                            )
                            .map((s) => (
                              <button
                                type="button"
                                key={s.id}
                                aria-pressed={id === s.id}
                                className={row + (id === s.id ? " border-white bg-white/10" : "")}
                                onClick={() => {
                                  if (!selected) choose(s.id, category);
                                }}
                              >
                                <span>
                                  {name(s)}
                                  <span className="mt-1 block text-sm text-neutral-400">{timing(s)}</span>
                                </span>
                                <span className="shrink-0">{cost(s)}</span>
                              </button>
                            ))}
                        </div>
                      </>
                    )}
                    {selected && (
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label>
                          {t("model")}
                          <input
                            className={field}
                            required
                            maxLength={200}
                            value={vehicle}
                            onChange={(e) => setVehicle(e.target.value)}
                          />
                        </label>
                        <label>
                          {t("size")}
                          <select
                            className={field}
                            required
                            value={size ?? ""}
                            onChange={(e) => {
                              setSize(e.target.value as Size);
                              setTime("");
                            }}
                          >
                            <option value="" disabled>
                              {t("chooseSize")}
                            </option>
                            {sizes.map((s) => (
                              <option key={s} value={s}>
                                {t(s)}
                                {selected.sizes && " · " + cost(selected, s)}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    )}
                  </>
                )}
                {step === 1 && result && (
                  <>
                    <h2 className="text-3xl">{t(options.length ? "upgrades" : "estimate")}</h2>
                    <p className="text-neutral-300">{description(result.service)}</p>
                    <div className="space-y-2">
                      {options.map((a) => {
                        const checked = ids.includes(a.id);
                        const disabled = !checked && result.addons.some((b) => conflicts(a, b));
                        return (
                          <label key={a.id} className={row + (disabled ? " opacity-50" : " cursor-pointer")}>
                            <input
                              type="checkbox"
                              className="size-5 shrink-0 accent-white"
                              checked={checked}
                              disabled={disabled}
                              onChange={() => {
                                setIds(checked ? ids.filter((x) => x !== a.id) : [...ids, a.id]);
                                setTime("");
                              }}
                            />
                            <span className="flex-1">
                              {name(a)}
                              <span className="block text-sm text-neutral-400">
                                {disabled ? t("unavailable") : timing(a)}
                              </span>
                            </span>
                            <span className="shrink-0 text-sm">{cost(a, size)}</span>
                          </label>
                        );
                      })}
                    </div>
                    {(options.some((a) => a.years) || result.service.years || result.service.featured) && (
                      <p className="text-sm text-neutral-400">{t("coating")}</p>
                    )}
                  </>
                )}
                {step === 2 && (
                  <>
                    {result?.bookable ? (
                      <fieldset className="space-y-4">
                        <legend className="text-3xl">{t("schedule")}</legend>
                        <label className="block">
                          {t("date")}
                          <input
                            type="date"
                            className={field}
                            min={athensDateKey(new Date())}
                            required
                            value={date}
                            onChange={(e) => {
                              setDate(e.target.value);
                              setTime("");
                            }}
                          />
                        </label>
                        {date && (
                          <div aria-live="polite">
                            {slots.isError ? (
                              t("failed")
                            ) : slots.isFetching ? (
                              t("loading")
                            ) : !slots.data?.slots.length ? (
                              t("empty")
                            ) : (
                              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                                {slots.data.slots.map((s) => (
                                  <button
                                    type="button"
                                    className={
                                      "min-h-12 border border-neutral-600 " +
                                      (time === s.time ? "bg-white text-black" : "")
                                    }
                                    key={s.time}
                                    aria-pressed={time === s.time}
                                    onClick={() => setTime(s.time)}
                                  >
                                    {s.time}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </fieldset>
                    ) : (
                      <p className="text-neutral-300">{t("manual")}</p>
                    )}
                    <h2 className="text-3xl">{t("contact")}</h2>
                    {(["name", "email", "phone", "notes"] as const).map((key) => (
                      <label className="block" key={key}>
                        {t(key)}
                        {key === "notes" ? (
                          <textarea
                            className={field}
                            rows={3}
                            maxLength={5000}
                            value={contact.notes}
                            onChange={(e) => setContact({ ...contact, notes: e.target.value })}
                          />
                        ) : (
                          <input
                            className={field}
                            type={key === "phone" ? "tel" : key === "email" ? "email" : "text"}
                            required
                            maxLength={key === "phone" ? 100 : key === "email" ? 320 : 200}
                            autoComplete={key === "phone" ? "tel" : key}
                            value={contact[key]}
                            onChange={(e) => setContact({ ...contact, [key]: e.target.value })}
                          />
                        )}
                      </label>
                    ))}
                  </>
                )}
                {step === 3 && (
                  <>
                    <h2 className="text-3xl">{t("review")}</h2>
                    <div className="space-y-2">
                      {Object.values(contact).map((value, i) => (
                        <p key={i}>{value}</p>
                      ))}
                    </div>
                    <p>{t(result?.bookable ? "pending" : "manual")}</p>
                  </>
                )}
                {failed && (
                  <p role="alert" className="text-red-300">
                    {t("failed")}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-4">
                  {step > 0 && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => go(step - 1)}
                      className="inline-flex items-center gap-2 py-3"
                    >
                      <ArrowLeft size={16} />
                      {t("previous")}
                    </button>
                  )}
                  {selected && (
                    <button
                      key={step}
                      type="submit"
                      className={pill + " ml-auto"}
                      disabled={
                        busy || (step === 0 && (!vehicle.trim() || !size)) || (step >= 2 && !!result?.bookable && !slot)
                      }
                    >
                      {t(step === 3 ? action : "next")}
                    </button>
                  )}
                </div>
              </form>
              {selected && (
                <aside
                  aria-live="polite"
                  className={
                    "space-y-4 rounded-2xl bg-[#1b1b1b] p-6 lg:sticky lg:top-24 " +
                    (step === 3 ? "max-lg:order-first" : "")
                  }
                >
                  <p className={eyebrow}>{t("summary")}</p>
                  <Link
                    to={"/testing-services/" + selected.id}
                    className="block text-2xl font-semibold hover:underline"
                  >
                    {name(selected)}
                  </Link>
                  <p>
                    {vehicle}
                    {size && " · " + t(size)}
                  </p>
                  <p>{timing(selected)}</p>
                  {result?.addons.map((a) => (
                    <p key={a.id} className="flex justify-between gap-2 text-sm">
                      <span>{name(a)}</span>
                      <span className="shrink-0">{cost(a, size)}</span>
                    </p>
                  ))}
                  <p className="border-t border-neutral-700 pt-4">
                    {t("estimate")}
                    <strong className="mt-1 block text-2xl">
                      {result
                        ? (starting && result.price != null ? t("from") + " " : "") + money(result.price)
                        : cost(selected)}
                    </strong>
                  </p>
                  <p className="text-sm">
                    {result?.minutes ? t("duration") + " · " + result.minutes + " " + t("minutes") : t("reserve")}
                  </p>
                  {slot && (
                    <p>
                      {date} · {time}
                      <br />
                      {t("until")} · {slot.until}
                    </p>
                  )}
                  <p className="text-sm leading-relaxed text-neutral-400">{t("inspection")}</p>
                </aside>
              )}
            </div>
          )
        )}
      </div>
    </StudioPage>
  );
}

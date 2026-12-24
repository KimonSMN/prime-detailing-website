import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";
import { StudioPage } from "@/components/Studio";
import { useStudio, studioImage, pill } from "@/lib/useStudio";
import { availableUpgrades, includedTreatments, sizes, type Size } from "@/lib/studioCatalog";

export default function TestingServiceDetailPage() {
  const { serviceId } = useParams();
  const { catalog, isError, t, name, description, cost, timing, lines } = useStudio();
  const [size, setSize] = useState<Size>();
  const item = catalog?.items.find((s) => s.id === serviceId && s.mode !== "upgrade");
  const category = catalog?.categories.find((g) => g.id === item?.category);
  const options = item && catalog ? availableUpgrades(catalog, item) : [];
  const treatments = item && catalog ? includedTreatments(catalog, item) : [];
  return (
    <StudioPage title={item ? name(item) : t("services")} error={isError} loading={!catalog}>
      <div className="mx-auto w-[90%] max-w-[1245px] py-10 lg:py-16">
        <Link
          to={"/testing-services" + (category ? "?category=" + category.id : "")}
          className="inline-flex items-center gap-2 text-sm text-neutral-300"
        >
          <ArrowLeft size={16} />
          {category ? name(category) : t("back")}
        </Link>
        {catalog && !item && <p className="mt-12">{t("missing")}</p>}
        {item && (
          <div className="mt-10 grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="space-y-6 lg:sticky lg:top-28">
              <img className="aspect-video w-full rounded-[20px] object-cover" src={studioImage(item.image)} alt="" />
              <h1 className="text-[clamp(2rem,4vw,4rem)] font-bold leading-[1.05]">{name(item)}</h1>
              <p className="leading-relaxed text-neutral-300">{description(item)}</p>
              {item.sizes && (
                <fieldset>
                  <legend className="mb-3 text-sm text-neutral-300">{t("size")}</legend>
                  <div className="inline-flex flex-wrap gap-1 rounded-3xl bg-white/10 p-1">
                    {sizes.map((s) => (
                      <button
                        key={s}
                        onClick={() => setSize(s)}
                        aria-pressed={size === s}
                        className={
                          "rounded-full px-4 py-3 text-sm " + (size === s ? "bg-white text-black" : "hover:bg-white/10")
                        }
                      >
                        {t(s)}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              <div className="flex flex-wrap items-center gap-3">
                <strong className="text-3xl">{cost(item, size)}</strong>
                <span>{timing(item)}</span>
              </div>
              <Link className={pill} to={"/testing-booking?service=" + item.id + (size ? "&size=" + size : "")}>
                {t(item.mode === "consultation" ? "consultation" : item.mode === "appointment" ? "book" : "quote")}
              </Link>
              <p className="text-sm leading-relaxed text-neutral-400">{t("inspection")}</p>
            </div>
            <div className="space-y-9">
              {lines(item).length > 0 && (
                <section>
                  <h2 className="mb-4 text-2xl font-semibold">{t("included")}</h2>
                  <ul>
                    {lines(item).map((line, i) => (
                      <li className="flex gap-3 py-2" key={i}>
                        {line.startsWith("# ") ? (
                          <strong className="mt-3">{line.slice(2)}</strong>
                        ) : (
                          <>
                            <Check size={17} className="mt-1 shrink-0 text-neutral-400" />
                            {line}
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {treatments.map((part) => (
                <section key={part.id} className="border-t border-neutral-700 pt-7">
                  <h2 className="text-2xl font-semibold">{name(part)}</h2>
                  <p className="mt-3 leading-relaxed text-neutral-300">{description(part)}</p>
                  <ul className="mt-4 space-y-3 text-neutral-300">
                    {lines(part).map((line, i) => (
                      <li key={i} className="flex items-start gap-3">
                        <Check size={16} className="mt-1 shrink-0 text-neutral-400" />
                        {line}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              {options.length > 0 && (
                <section>
                  <h2 className="mb-4 text-2xl font-semibold">{t("upgrades")}</h2>
                  {options.map((a) => (
                    <div
                      key={a.id}
                      className="flex justify-between gap-5 border-t border-neutral-800 py-3 text-neutral-300"
                    >
                      <span>
                        {name(a)}
                        {a.mode === "upgrade" && (
                          <small className="mt-1 block text-neutral-400">{description(a)}</small>
                        )}
                        {a.years && <small className="block">{timing(a)}</small>}
                      </span>
                      <span className="shrink-0">{cost(a, size)}</span>
                    </div>
                  ))}
                </section>
              )}
              {item.category === "signature" && (
                <section className="border-t border-neutral-700 pt-7">
                  <h2 className="text-2xl font-semibold">{t("planning")}</h2>
                  <p className="mt-3 leading-relaxed text-neutral-300">
                    {item.days ? t("stay", { days: item.days }) : t("consultTime")}
                  </p>
                  <p className="mt-2 leading-relaxed text-neutral-300">{t("manual")}</p>
                  <Link className={pill + " mt-6"} to={"/testing-booking?service=" + item.id}>
                    {t(item.mode === "consultation" ? "consultation" : "quote")}
                  </Link>
                </section>
              )}
              {category && item.category !== "signature" && (
                <p className="border-t border-neutral-700 pt-6 leading-relaxed text-neutral-400">
                  {description(category)}
                </p>
              )}
              {!item.years && (options.some((a) => a.years) || item.covers.includes("paint")) && (
                <p className="text-sm text-neutral-400">{t("coating")}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </StudioPage>
  );
}

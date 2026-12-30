import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Check } from "lucide-react";
import { AutoDetailShowcase } from "@/components/AutoDetailShowcase";
import { StudioPage } from "@/components/Studio";
import { useStudio, studioImage, pill } from "@/lib/useStudio";
import {
  availableUpgrades,
  isInspectionEnquiry,
  testingServiceGroups,
  sizes,
  type Size,
} from "@/lib/studioCatalog";

export default function TestingServiceDetailPage() {
  const { serviceId } = useParams();
  const { catalog, isError, t, name, description, cost, timing, lines } =
    useStudio();
  const [size, setSize] = useState<Size>();
  const group = testingServiceGroups(catalog).find((g) =>
    g.items.some((service) => service.id === serviceId),
  );
  const item = group?.items.find((service) => service.id === serviceId);
  const options = item && catalog ? availableUpgrades(catalog, item) : [];
  const pricing = item && (
    <>
      {item.sizes && (
        <fieldset>
          <legend className="mb-3 text-sm text-neutral-300">
            {t("size")}
          </legend>
          <div className="inline-flex flex-wrap gap-1 rounded-3xl bg-white/10 p-1">
            {sizes.map((s) => (
              <button
                key={s}
                onClick={() => setSize(s)}
                aria-pressed={size === s}
                className={
                  "rounded-full px-4 py-3 text-sm " +
                  (size === s
                    ? "bg-white text-black"
                    : "hover:bg-white/10")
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
      <Link
        className={pill}
        to={
          item.surface && group
            ? "/testing-booking?" +
              new URLSearchParams({
                category: group.id,
                addon: item.id,
              })
            : "/testing-booking?service=" +
              item.id +
              (size ? "&size=" + size : "")
        }
      >
        {t(
          isInspectionEnquiry(item)
            ? "sendEnquiry"
            : item.mode === "appointment"
              ? "book"
              : "quote",
        )}
      </Link>
      <p className="text-sm leading-relaxed text-neutral-400">
        {t("inspection")}
      </p>
    </>
  );
  return (
    <StudioPage
      title={item ? name(item) : t("services")}
      error={isError}
      loading={!catalog}
    >
      <div className="mx-auto w-[90%] max-w-[1245px] py-10 lg:py-16">
        <Link
          to={"/testing-services" + (group ? "?category=" + group.id : "")}
          className="inline-flex items-center gap-2 text-sm text-neutral-300"
        >
          <ArrowLeft size={16} />
          {group ? t("groups." + group.id + ".name") : t("back")}
        </Link>
        {catalog && !item && <p className="mt-12">{t("missing")}</p>}
        {item && group?.id === "auto" && (
          <AutoDetailShowcase
            service={item}
            title={name(item)}
            description={description(item)}
            hero={studioImage(item.image)}
            lines={lines(item)}
            premium={group.items.filter((service) => ["exterior-premium", "interior-premium"].includes(service.id))}
            upgrades={options.map((upgrade) => ({ id: upgrade.id, name: name(upgrade), description: description(upgrade) }))}
            pricing={
              <div className="grid items-start gap-8 lg:grid-cols-2 lg:gap-14">
                <div className="space-y-6">{pricing}</div>
                {options.length > 0 && (
                  <div>
                    <h3 className="mb-2 text-lg font-semibold">Optional upgrade prices</h3>
                    <dl className="divide-y divide-white/10">
                      {options.map((upgrade) => (
                        <div key={upgrade.id} className="flex justify-between gap-4 py-3 text-sm text-neutral-300">
                          <dt>{name(upgrade)}</dt>
                          <dd className="shrink-0">{cost(upgrade, size)}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </div>
            }
          />
        )}
        {item && group?.id !== "auto" && (
          <div className="mt-10 grid items-start gap-12 lg:grid-cols-2 lg:gap-16">
            <div className="space-y-6 lg:sticky lg:top-28">
              <img
                className="aspect-video w-full rounded-[20px] object-cover"
                src={studioImage(item.image)}
                alt=""
              />
              <h1 className="text-[clamp(2rem,4vw,4rem)] font-bold leading-[1.05]">
                {name(item)}
              </h1>
              <p className="leading-relaxed text-neutral-300">
                {description(item)}
              </p>
              {pricing}
            </div>
            <div className="space-y-9">
              {lines(item).length > 0 && (
                <section>
                  <h2 className="mb-4 text-2xl font-semibold">
                    {t("included")}
                  </h2>
                  <ul>
                    {lines(item).map((line, i) => (
                      <li className="flex gap-3 py-2" key={i}>
                        {line.startsWith("# ") ? (
                          <strong className="mt-3">{line.slice(2)}</strong>
                        ) : (
                          <>
                            <Check
                              size={17}
                              className="mt-1 shrink-0 text-neutral-400"
                            />
                            {line}
                          </>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {options.length > 0 && (
                <section>
                  <h2 className="mb-4 text-2xl font-semibold">
                    {t("upgrades")}
                  </h2>
                  {options.map((a) => (
                    <div
                      key={a.id}
                      className="flex justify-between gap-5 border-t border-neutral-800 py-3 text-neutral-300"
                    >
                      <span>
                        {name(a)}
                        {a.mode === "upgrade" && (
                          <small className="mt-1 block text-neutral-400">
                            {description(a)}
                          </small>
                        )}
                        {a.years && (
                          <small className="block">{timing(a)}</small>
                        )}
                      </span>
                      <span className="shrink-0">{cost(a, size)}</span>
                    </div>
                  ))}
                </section>
              )}
              {!item.years &&
                (options.some((a) => a.years) ||
                  item.covers.includes("paint")) && (
                  <p className="text-sm text-neutral-400">{t("coating")}</p>
                )}
            </div>
          </div>
        )}
      </div>
    </StudioPage>
  );
}

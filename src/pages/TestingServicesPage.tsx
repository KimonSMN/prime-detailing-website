import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, ArrowUpRight } from "lucide-react";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import { availableUpgrades } from "@/lib/studioCatalog";
import { StudioPage } from "@/components/Studio";
import { useStudio, studioImage, pill, eyebrow } from "@/lib/useStudio";

export default function TestingServicesPage() {
  const { catalog, isError, t, name, description, cost, timing, lines } = useStudio();
  const [params, setParams] = useSearchParams();
  const [request, setRequest] = useState(0);
  const target = useRef<HTMLElement>(null);
  const lenis = useSmoothScroll();
  const group = catalog?.categories.find((g) => g.id === params.get("category"));
  const items = catalog?.items.filter((t) => t.category === group?.id && t.mode !== "upgrade") ?? [];
  const surfaces = items.filter((t) => t.surface);

  useEffect(() => {
    if (!group) return;
    const frame = requestAnimationFrame(() => {
      const node = target.current;
      if (!node) return;
      node.focus({ preventScroll: true });
      if (lenis?.current) {
        lenis.current.resize();
        lenis.current.scrollTo(node, { duration: 1 });
      } else node.scrollIntoView();
    });
    return () => cancelAnimationFrame(frame);
  }, [group, request, lenis]);

  return (
    <StudioPage title={t("services")} error={isError} loading={!catalog}>
      <section
        id="categories"
        className="mx-auto flex min-h-[calc(100svh-73px)] w-[90%] max-w-[1500px] flex-col justify-center py-12 md:py-16"
      >
        <p className={eyebrow}>{t("explore")}</p>
        <h1 className="mb-12 mt-5 max-w-[17ch] text-balance text-[clamp(2.5rem,6vw,6rem)] font-bold leading-[1.05]">
          {t("choose")}
        </h1>
        <div className="grid gap-x-9 gap-y-7 md:grid-cols-2">
          {!catalog && [1, 2, 3, 4].map((n) => <div key={n} className="min-h-44 border-t border-neutral-700" />)}
          {catalog?.categories.map((g, i) => (
            <button
              key={g.id}
              aria-pressed={group?.id === g.id}
              onClick={() => {
                setParams({ category: g.id }, { replace: true });
                setRequest((r) => r + 1);
              }}
              className="group border-t border-neutral-600 py-5 text-left hover:border-white"
            >
              <span className={eyebrow + " flex items-center justify-between"}>
                0{i + 1} / {t("category")}
                <ArrowDown size={18} className="transition-transform group-hover:translate-y-1" />
              </span>
              <span className="mt-6 block text-3xl font-medium leading-tight sm:text-4xl xl:text-5xl">{name(g)}</span>
              <span className="mt-3 block max-w-xl leading-relaxed text-neutral-400">{description(g)}</span>
            </button>
          ))}
        </div>
      </section>
      {group && (
        <section ref={target} tabIndex={-1} aria-label={name(group)} className="scroll-mt-[73px] outline-none">
          {items
            .filter((item) => !item.surface)
            .map((item, i) => (
              <article key={item.id} className={i % 2 ? "bg-[#0d0d0d]" : "bg-[#151616]"}>
                <div className="mx-auto grid w-[90%] max-w-[1245px] items-center gap-8 py-14 md:grid-cols-2 md:gap-14 md:py-[clamp(5rem,8vw,9rem)]">
                  <img
                    className={
                      "aspect-video w-full rounded-[20px] object-cover " +
                      (i % 2 ? "" : "md:col-start-2 md:row-start-1")
                    }
                    loading={i ? "lazy" : "eager"}
                    src={studioImage(item.image)}
                    alt=""
                  />
                  <div className="md:px-4">
                    <h2 className="text-[2rem] font-bold leading-tight">{name(item)}</h2>
                    <p className="mt-3 leading-relaxed text-neutral-300">{description(item)}</p>
                    <p className="mt-5 text-lg font-medium">
                      {cost(item)}{" "}
                      <span className="text-sm text-neutral-400">{timing(item) && " · " + timing(item)}</span>
                    </p>
                    <ul className="mt-4 list-disc pl-5 leading-relaxed text-neutral-300">
                      {lines(item)
                        .filter((line) => !line.startsWith("# "))
                        .slice(0, item.category === "signature" ? undefined : 4)
                        .map((line, j) => (
                          <li key={j}>{line}</li>
                        ))}
                    </ul>
                    {item.category === "signature" &&
                      availableUpgrades(catalog, item).map((upgrade) => (
                        <p className="mt-4 text-sm leading-relaxed text-neutral-300" key={upgrade.id}>
                          {t("optional")} · {name(upgrade)} (+{cost(upgrade)})
                        </p>
                      ))}
                    <Link to={"/testing-services/" + item.id} className={pill + " mt-8"}>
                      {t("more", { name: name(item) })}
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          {surfaces.length > 0 && (
            <div className="mx-auto w-[90%] max-w-[1245px] py-16">
              <h2 className="mb-8 text-3xl font-semibold">{t("treatments")}</h2>
              <div className="grid gap-x-12 md:grid-cols-2">
                {surfaces.map((item) => (
                  <Link
                    key={item.id}
                    to={"/testing-services/" + item.id}
                    className="flex items-center justify-between gap-4 border-t border-neutral-700 py-5 hover:border-white"
                  >
                    {name(item)}
                    <span className="flex shrink-0 items-center gap-3 text-sm text-neutral-300">
                      {cost(item)}
                      <ArrowUpRight size={16} />
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
          <a href="#categories" className="mx-auto flex w-fit items-center gap-3 py-10">
            {t("back")}
            <ArrowUp size={18} />
          </a>
        </section>
      )}
    </StudioPage>
  );
}

import { adminTestingRequest } from "@/lib/testingBackend";
import {
  sections as defaultSections,
  serviceDetailPath,
  serviceSectionsFromCatalog,
  type LiveTestingService,
  type Service,
} from "@/lib/testingServiceContent";
import { ArrowDown, ArrowRight, Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import SiteNavigation from "@/components/SiteNavigation";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";
import "@fontsource-variable/inter";

export default function TestingServicesPage() {
  const [catalog, setCatalog] = useState<LiveTestingService[] | null>(null);
  const [catalogError, setCatalogError] = useState("");
  const [activeSection, setActiveSection] = useState<number | null>(null);
  const [scrollRequest, setScrollRequest] = useState(0);
  const optionsRef = useRef<HTMLElement>(null);
  const pendingCategoryScroll = useRef(false);
  const lenisRef = useSmoothScroll();

  useEffect(() => {
    let active = true;
    adminTestingRequest<{ catalog: { services: LiveTestingService[] } }>("/api/testing-booking")
      .then(({ catalog: loaded }) => { if (active) setCatalog(loaded.services); })
      .catch((error) => { if (active) setCatalogError(error.message); });
    return () => { active = false; };
  }, []);

  const sections = useMemo(() => serviceSectionsFromCatalog(catalog ?? []), [catalog]);

  useEffect(() => {
    if (!pendingCategoryScroll.current || activeSection === null) return;
    pendingCategoryScroll.current = false;
    requestAnimationFrame(() => {
      const target = optionsRef.current;
      if (!target) return;
      if (lenisRef?.current) {
        // The category click mounts the longer service list. Refresh Lenis's
        // page bounds before asking it to scroll, or the first tap can stop at
        // the old page bottom while the browser scrollbar appears.
        lenisRef.current.resize();
        lenisRef.current.scrollTo(target, { offset: -16, duration: 1 });
      }
      else target.scrollIntoView({
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        block: "start",
      });
    });
  }, [activeSection, scrollRequest, lenisRef]);

  function chooseCategory(index: number) {
    pendingCategoryScroll.current = true;
    setActiveSection(index);
    setScrollRequest((request) => request + 1);
  }

  return (
    <div className="min-h-screen bg-[#0d0d0d] font-[family-name:'Inter_Variable',Arial,sans-serif] text-white">
      <Helmet>
        <title>Our Services | Prime Detailing</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <SiteNavigation />
      <main>
        {catalogError && <p role="alert" className="p-5 text-red-400">{catalogError}</p>}
        {!catalog && !catalogError && <p role="status" className="sr-only">Loading services…</p>}
        <section
          id="category-selection"
          className="mx-auto flex min-h-[calc(100svh-65px)] w-[min(1500px,90%)] flex-col justify-center py-12 sm:py-16 md:min-h-[calc(100svh-73px)]"
        >
          <p className="mb-5 font-mono text-xs uppercase tracking-[.18em] text-[#aaa]">
            Explore our services
          </p>
          <h1 className="mb-10 text-balance text-8xl font-bold leading-[1.05] max-[700px]:text-[clamp(2.75rem,11vw,5.25rem)] sm:mb-14">
            Choose your
            <br />
            service category.
          </h1>
          <div className="grid gap-8 md:grid-cols-2">
            {sections.map((section, index) => (
              <button
                key={section.slug}
                type="button"
                aria-label={`View ${section.title} services`}
                aria-pressed={activeSection === index}
                disabled={!catalog}
                onClick={() => chooseCategory(index)}
                className={`group border-t py-6 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-wait disabled:opacity-60 ${activeSection === index ? "border-white" : "border-[#777] hover:border-white"}`}
              >
                <span className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 font-mono text-xs tracking-widest text-[#aaa]">
                  <span>0{index + 1} /</span>
                  <span>SERVICE CATEGORY</span>
                  <ArrowDown
                    className="justify-self-end transition-transform group-hover:translate-y-1"
                    size={18}
                  />
                </span>
                <span className="mt-8 block text-[clamp(1.75rem,7.8vw,3rem)] font-medium leading-[1.05] sm:text-5xl">
                  {index === 0 ? (
                    <>
                      Detailing &amp;
                      <br />
                      Cleaning
                    </>
                  ) : (
                    <>
                      Paint Enhancement &amp;
                      <br />
                      Correction
                    </>
                  )}
                </span>
                <span className="mt-3 block max-w-lg text-base text-[#999]">
                  {section.description}
                </span>
                <span className="mt-7 block text-xs uppercase tracking-widest text-[#888]">
                  {catalog ? `${section.services.length} services` : "Loading services…"}
                </span>
              </button>
            ))}
          </div>
        </section>

        {activeSection !== null && (
          <section
            ref={optionsRef}
            aria-labelledby="service-list-heading"
            className="scroll-mt-4 border-t border-[#444] bg-[#111] py-10 sm:py-14"
          >
            <div className="mx-auto w-[min(1500px,90%)]">
              <header className="mb-5 flex flex-wrap items-end justify-between gap-5 border-b border-[#333] pb-6 sm:mb-8 sm:pb-8">
                <div>
                  <p className="font-mono text-xs tracking-widest text-[#aaa]">
                    0{activeSection + 1} — SELECTED CATEGORY
                  </p>
                  <h2 id="service-list-heading" className="mt-3 text-balance text-4xl font-semibold leading-tight sm:text-6xl">
                    {sections[activeSection].title}
                  </h2>
                  <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#999] sm:text-base">
                    {sections[activeSection].description}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const target = document.getElementById("category-selection");
                    if (lenisRef?.current && target) lenisRef.current.scrollTo(target, { offset: -12, duration: 0.8 });
                    else target?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className="min-h-11 rounded-md border border-[#444] px-4 text-sm text-[#ddd] hover:border-[#777] hover:bg-white/[.04]"
                >
                  Change category
                </button>
              </header>

              {sections[activeSection].services.length ? (
                <div className="grid items-stretch gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                  {sections[activeSection].services.map((service, index) => (
                    <ServicePackageCard key={service.slug} service={service} index={index} />
                  ))}
                </div>
              ) : (
                <p className="py-10 text-sm text-[#aaa]">There are no services in this category yet.</p>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function ServicePackageCard({ service, index }: { service: Service; index: number }) {
  const allHighlights = service.included.flatMap((group) => group.items.map((item) => ({ group: group.title, item })));
  const highlights = allHighlights.slice(0, 6);

  return (
    <article className="flex min-w-0 flex-col rounded-xl border border-[#303030] bg-[#181818] p-5 transition-colors hover:border-[#555] sm:p-6">
      <p className="font-mono text-xs tracking-[.16em] text-[#999]">
        {String(index + 1).padStart(2, "0")} / SERVICE PACKAGE
      </p>
      <h3 className="mt-4 text-xl font-semibold leading-snug sm:text-2xl">{service.title}</h3>
      <p className="mt-3 min-h-[4.5rem] text-sm leading-relaxed text-[#aaa]">{service.description}</p>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-b border-[#333] pb-5">
        {service.price && <div>
          <p className="text-xs uppercase tracking-wider text-[#999]">{service.priceFrom ? "Starting from" : "Price"}</p>
          <p className="mt-1 text-3xl font-semibold tracking-tight text-white">{service.price}</p>
        </div>}
        {service.duration && <div className="text-right">
          <p className="text-xs uppercase tracking-wider text-[#999]">Duration</p>
          <p className="mt-1 text-sm font-medium text-white">{service.duration}</p>
        </div>}
      </div>
      {!!highlights.length && <div className="flex-1 py-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#999]">Included</p>
        <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#bbb]">
          {highlights.map(({ item }, itemIndex) => (
            <li key={`${itemIndex}-${item}`} className="flex items-start gap-2">
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-sky-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        {allHighlights.length > highlights.length && <p className="mt-3 text-xs text-[#999]">+ {allHighlights.length - highlights.length} more in package details</p>}
      </div>}
      {!highlights.length && <div className="min-h-28 flex-1 py-5 text-sm text-[#999]">Package information available on the detail page.</div>}
      <Link
        to={serviceDetailPath(service)}
        className="mt-auto inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-md bg-white px-4 text-center text-sm font-bold text-black hover:bg-neutral-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        More about {service.title}
        <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
      </Link>
    </article>
  );
}

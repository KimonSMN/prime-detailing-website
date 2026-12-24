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
      <SiteNavigation variant="services" />
      <main>
        {catalogError && <p role="alert" className="p-5 text-red-400">{catalogError}</p>}
        {!catalog && !catalogError && <p role="status" className="sr-only">Loading services…</p>}
        <section
          id="category-selection"
          className="mx-auto w-[min(1644px,86%)] pb-16 pt-10 sm:pb-20 sm:pt-12"
        >
          <h1 className="mb-12 max-w-[780px] text-balance text-[clamp(2.4rem,4.27vw,5.125rem)] font-medium leading-[1.08] max-[420px]:text-[2.125rem] sm:mb-16">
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
          <section ref={optionsRef} aria-labelledby="service-list-heading" className="scroll-mt-4 bg-[#0d0d0d]">
            <header className="mx-auto flex w-[min(1500px,90%)] flex-wrap items-end justify-between gap-5 py-10 sm:py-14">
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
              <div>
                {sections[activeSection].services.map((service, index) => (
                  <ServiceShowcase key={service.slug} service={service} index={index} />
                ))}
              </div>
            ) : (
              <p className="mx-auto w-[min(1500px,90%)] border-t border-[#333] py-10 text-sm text-[#aaa]">
                There are no services in this category yet.
              </p>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function ServiceShowcase({ service, index }: { service: Service; index: number }) {
  const allHighlights = service.included.flatMap((group) => group.items);
  const highlights = allHighlights.slice(0, 5);
  const imageOnRight = index % 2 === 1;

  return (
    <article className={`border-t border-[#333] last:border-b ${imageOnRight ? "bg-[#111]" : "bg-[#0d0d0d]"}`}>
      <div className="mx-auto grid w-[min(1500px,90%)] items-center gap-7 py-10 sm:gap-10 sm:py-14 md:grid-cols-2 md:gap-12 lg:gap-16 lg:py-20">
        <div className={`relative order-1 aspect-[4/3] overflow-hidden rounded-lg border border-[#303030] bg-[#181818] ${imageOnRight ? "md:order-2" : ""}`}>
          <img src={service.image} alt="" className="absolute inset-0 size-full object-cover" loading="lazy" />
        </div>
        <div className={`order-2 min-w-0 md:py-4 ${imageOnRight ? "md:order-1" : ""}`}>
          <h3 className="text-balance text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">
            {service.title}
          </h3>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#aaa] sm:text-base">
            {service.description}
          </p>
          {(service.price || service.duration) && (
            <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
              {service.price && <p className="text-sm text-[#999]">
                {service.priceFrom ? "Starting from" : "Price"}{" "}
                <span className="font-semibold text-white">{service.price}</span>
              </p>}
              {service.duration && <p className="text-sm text-[#999]">
                Estimated duration <span className="font-semibold text-white">{service.duration}</span>
              </p>}
            </div>
          )}
          {!!highlights.length && (
            <ul className="mt-5 space-y-2 text-sm leading-relaxed text-[#bbb] sm:text-base">
              {highlights.map((item, itemIndex) => (
                <li key={`${itemIndex}-${item}`} className="flex items-start gap-2">
                  <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-sky-400" />
                  <span>{item}</span>
                </li>
              ))}
              {allHighlights.length > highlights.length && (
                <li className="pl-6 text-sm text-[#999]">
                  + {allHighlights.length - highlights.length} more in package details
                </li>
              )}
            </ul>
          )}
          <Link
            to={serviceDetailPath(service)}
            className="mt-6 inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-white px-5 text-center text-sm font-bold text-black hover:bg-neutral-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            More about {service.title}
            <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </Link>
        </div>
      </div>
    </article>
  );
}

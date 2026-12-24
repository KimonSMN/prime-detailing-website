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
      if (lenisRef?.current) lenisRef.current.scrollTo(target, { offset: -16, duration: 1 });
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
        {!catalog && !catalogError && <p role="status" className="p-5">Loading services…</p>}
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
                <div className="divide-y divide-[#333]">
                  {sections[activeSection].services.map((service, index) => (
                    <ServicePreview key={service.slug} service={service} index={index} />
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

function ServicePreview({ service, index }: { service: Service; index: number }) {
  const highlights = service.included.flatMap((group) => group.items.map((item) => `${group.title}: ${item}`)).slice(0, 3);
  const imageFirstOnDesktop = index % 2 === 0;

  return (
    <article className="grid items-center gap-6 py-8 sm:gap-8 sm:py-12 md:grid-cols-2 md:gap-10 md:py-16 lg:gap-14 lg:py-20">
      <div className={`relative aspect-[4/3] overflow-hidden rounded-lg border border-[#303030] bg-[#181818] ${imageFirstOnDesktop ? "md:order-1" : "md:order-2"}`}>
        <img src={service.image} alt="" loading="lazy" className="absolute inset-0 size-full object-cover" />
      </div>
      <div className={`min-w-0 ${imageFirstOnDesktop ? "md:order-2" : "md:order-1"}`}>
        <p className="font-mono text-xs tracking-[.16em] text-[#999]">
          {String(index + 1).padStart(2, "0")} / SERVICE
        </p>
        <h3 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{service.title}</h3>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-[#aaa]">{service.description}</p>
        <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#aaa]">
          {service.price && <p>{service.priceFrom ? "Starting from " : "Price "}<strong className="text-white">{service.price}</strong></p>}
          {service.duration && <p>Duration <strong className="text-white">{service.duration}</strong></p>}
        </div>
        {!!highlights.length && (
          <ul className="mt-5 space-y-2 text-sm leading-relaxed text-[#bbb]">
            {highlights.map((item, itemIndex) => (
              <li key={`${itemIndex}-${item}`} className="flex items-start gap-2">
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-sky-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        )}
        <Link
          to={serviceDetailPath(service)}
          className="mt-6 inline-flex min-h-11 max-w-full items-center gap-2 rounded-md bg-white px-5 text-left text-sm font-bold text-black hover:bg-neutral-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span className="min-w-0 break-words">More about {service.title}</span>
          <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>
      </div>
    </article>
  );
}

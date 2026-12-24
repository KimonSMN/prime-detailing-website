import { adminTestingRequest } from "@/lib/testingBackend";
import {
  serviceDetailPath,
  serviceSectionsFromCatalog,
  type LiveTestingService,
  type Service,
} from "@/lib/testingServiceContent";
import { ArrowDown, ChevronUp } from "lucide-react";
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
      target.focus({ preventScroll: true });
      if (lenisRef?.current) {
        // The category click mounts the longer service list. Refresh Lenis's
        // page bounds before asking it to scroll, or the first tap can stop at
        // the old page bottom while the browser scrollbar appears.
        lenisRef.current.resize();
        lenisRef.current.scrollTo(target, { duration: 1 });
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
      <div className="sticky top-0 z-10 bg-[#0d0d0d]">
        <SiteNavigation />
      </div>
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
            tabIndex={-1}
            className="bg-[#151616] outline-none"
          >
            <h2 id="service-list-heading" className="sr-only">{sections[activeSection].title}</h2>
            <div className="sticky top-[calc(100dvh-3.5rem)] z-[1] h-0">
              <button
                type="button"
                aria-label="Change category"
                title="Change category"
                onClick={() => {
                  document.querySelector<HTMLButtonElement>('#category-selection [aria-pressed="true"]')?.focus({ preventScroll: true });
                  if (lenisRef?.current) lenisRef.current.scrollTo(0, { duration: 0.8 });
                  else window.scrollTo({ top: 0 });
                }}
                className="ml-auto mr-2 grid size-11 place-items-center rounded-full focus-visible:outline-white"
              >
                <span className="grid size-8 place-items-center rounded-full border border-[#444] bg-[#181818] text-white hover:bg-[#303030]">
                  <ChevronUp size={16} aria-hidden="true" />
                </span>
              </button>
            </div>
            {sections[activeSection].services.length ? (
              sections[activeSection].services.map((service, index) => (
                <ServiceRow key={service.slug} service={service} index={index} />
              ))
            ) : (
              <p className="mx-auto w-[90%] max-w-[1245px] py-32">There are no services in this category yet.</p>
            )}
          </section>
        )}
      </main>
    </div>
  );
}

// Keep links compact and vary the photos for packages sharing a detail image.
const showcase = new Map<string, { topic: string; photo?: string }>([
  ["Exterior Maintenance Wash", { topic: "exterior washing" }],
  ["Complete Maintenance Detail", { topic: "maintenance", photo: "/hero/hero-1080.webp" }],
  ["Interior Deep Cleaning", { topic: "interior cleaning" }],
  ["Full Interior & Exterior Detail", { topic: "full detailing" }],
  ["Full Interior and Exterior Detail", { topic: "full detailing" }],
  ["Premium Full Detail", { topic: "premium detailing" }],
  ["Gloss Enhancement", { topic: "polishing" }],
  ["Paint Enhancement", { topic: "paint enhancement", photo: "/hero/hero-1080.webp" }],
  ["Paint Correction And Ceramic Coating", { topic: "ceramic coating" }],
]);

function ServiceRow({ service, index }: { service: Service; index: number }) {
  const imageOnLeft = index % 2 === 1;
  const presentation = showcase.get(service.title);
  const price = service.priceFrom ? `From ${service.price}` : service.price;
  const terms = [price, service.duration].filter(Boolean).join(" · ");
  const highlights = service.included.flatMap((group) => group.items).slice(0, terms ? 3 : 4);

  return (
    <article className={imageOnLeft ? "bg-[#0d0d0d]" : "bg-[#151616]"}>
      <div className={`mx-auto grid w-[90%] max-w-[1245px] items-center gap-7 pb-14 md:grid-cols-2 md:gap-[2%] md:pb-[min(10vw,150px)] ${
        index === 0 ? "pt-[82px] md:pt-[90px]" : "pt-14 md:pt-[min(10vw,150px)]"
      }`}>
        <img
          src={presentation?.photo ?? service.image}
          alt=""
          loading={index === 0 ? "eager" : "lazy"}
          className={`aspect-video w-full rounded-[20px] object-cover ${imageOnLeft ? "" : "md:order-last"}`}
        />
        <div className="min-w-0 text-base font-light leading-[26px] [overflow-wrap:anywhere] lg:px-[6.15%]">
          <h3 className="text-[28px] font-bold leading-tight lg:text-[32px]">{service.title}</h3>
          {service.description && <p className="mt-3 text-[#aaa]">{service.description}</p>}
          {(terms || highlights.length > 0) && (
            <ul className="mt-6 list-disc pl-[18px] text-[#bbb]">
              {highlights.map((item, i) => <li key={i}>{item}</li>)}
              {terms && <li className="text-white">{terms}</li>}
            </ul>
          )}
          <Link
            to={serviceDetailPath(service)}
            className="mt-8 inline-flex min-h-[54px] max-w-full items-center justify-center rounded-full bg-white px-7 py-3 text-center text-[15px] font-bold leading-5 text-black transition-colors hover:bg-neutral-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white sm:mt-12 sm:px-10"
          >
            More about {presentation?.topic ?? service.title}
          </Link>
        </div>
      </div>
    </article>
  );
}

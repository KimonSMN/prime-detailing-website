import { sections as defaultSections, type Service } from "@/lib/testingServiceContent";
import { adminTestingRequest } from "@/lib/testingBackend";
import { ArrowDown, ArrowRight, Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Ref } from "react";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";

import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import SiteNavigation from "@/components/SiteNavigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import "@fontsource-variable/inter";

type LiveService = { id: string; name: string; description: string; base_price: number; quote: boolean;
  duration?: string; detailDescription?: string; included?: { title: string; items: string[] }[]; category?: "detailing" | "paint" };

export default function TestingServicesPage() {
  const [catalog, setCatalog] = useState<LiveService[] | null>(null);
  const [catalogError, setCatalogError] = useState("");
  useEffect(() => {
    let active = true;
    adminTestingRequest<{ catalog: { services: LiveService[] } }>("/api/testing-booking")
      .then(({ catalog }) => { if (active) setCatalog(catalog.services); })
      .catch(e => { if (active) setCatalogError(e.message); });
    return () => { active = false; };
  }, []);
  const sections = useMemo(() => defaultSections.map((section, index) => ({
    ...section,
    services: (catalog ?? []).filter(item =>
      (item.category ?? (defaultSections[1].services.some(t => t.title === item.name) ? "paint" : "detailing")) === (index === 0 ? "detailing" : "paint")
    ).map((item): Service => {
      const template = defaultSections.flatMap(s => s.services).find(s => s.title === item.name);
      return {
        slug: item.id, tabTitle: item.name, title: item.name,
        image: template?.image ?? section.services[0].image,
        description: item.detailDescription ?? template?.description ?? item.description,
        included: item.included ?? template?.included ?? [],
        price: item.quote ? "Quote" : item.base_price + "€", priceFrom: !item.quote,
        duration: item.duration,
        action: { label: "Reserve appointment slot", to: "/testing-booking?serviceId=" + encodeURIComponent(item.id) },
      };
    }),
  })), [catalog]);
  const optionsRef = useRef<HTMLElement>(null);
  const serviceViewRef = useRef<HTMLDivElement>(null);
  const actionRef = useRef<HTMLAnchorElement>(null);
  const actionBarRef = useRef<HTMLDivElement>(null);
  const pendingCategoryScroll = useRef(false);
  const [scrollRequest, setScrollRequest] = useState(0);
  const [activeSection, setActiveSection] = useState(0);
  const [activeService, setActiveService] = useState<Service | null>(null);
  const lenisRef = useSmoothScroll();
  useEffect(() => {
    if (!pendingCategoryScroll.current || !activeService) return;
    pendingCategoryScroll.current = false;
    let cancelled = false;
    const scrollToAction = async () => {
      const image = serviceViewRef.current?.querySelector("img");
      if (image && !image.complete) {
        try {
          await image.decode();
        } catch {
          /* Continue with reserved image dimensions. */
        }
      }
      await document.fonts.ready;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (cancelled) return;
          const target = actionRef.current;
          if (!target) return;
          lenisRef?.current?.resize();
          const pageBottom = Math.max(
            document.documentElement.scrollHeight,
            document.body.scrollHeight,
          );
          const barHeight =
            actionBarRef.current?.getBoundingClientRect().height ?? 64;
          const targetTop = target.getBoundingClientRect().top + window.scrollY;
          const targetHeight = target.getBoundingClientRect().height;
          const top = Math.min(
            Math.max(0, pageBottom - window.innerHeight),
            Math.max(
              0,
              targetTop - window.innerHeight + barHeight + targetHeight + 8,
            ),
          );
          if (lenisRef?.current)
            lenisRef.current.scrollTo(top, { duration: 1.2 });
          else
            window.scrollTo({
              top,
              behavior: window.matchMedia("(prefers-reduced-motion: reduce)")
                .matches
                ? "auto"
                : "smooth",
            });
        }),
      );
    };
    void scrollToAction();
    return () => {
      cancelled = true;
    };
  }, [activeSection, activeService, scrollRequest]);
  function chooseCategory(index: number) {
    pendingCategoryScroll.current = true;
    setScrollRequest((request) => request + 1);
    setActiveSection(index);
    setActiveService(sections[index].services[0] ?? null);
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
        <section className="mx-auto flex min-h-[calc(100svh-73px)] w-[min(1500px,90%)] flex-col justify-center py-16">
          <p className="mb-5 font-mono text-xs uppercase tracking-[.18em] text-[#aaa]">
            Explore our services
          </p>
          <h1 className="mb-14 text-8xl font-bold leading-[1.05] max-[700px]:text-8xl">
            Choose your
            <br />
            service category.
          </h1>
          <div className="grid gap-8 md:grid-cols-2">
            {sections.map((section, index) => (
              <button
                key={section.slug}
                onClick={() => chooseCategory(index)}
                className="group border-t border-[#777] py-6 text-left transition-colors hover:border-white"
              >
                <span className="grid grid-cols-[auto_1fr_auto] items-center gap-x-2 font-mono text-xs tracking-widest text-[#aaa]">
                  <span>0{index + 1} /</span>
                  <span>SERVICE CATEGORY</span>
                  <ArrowDown
                    className="justify-self-end transition-transform group-hover:translate-y-1"
                    size={18}
                  />
                </span>
                <span
                  className={`mt-8 block text-5xl font-medium leading-[1.05] ${index === 0 ? "max-w-[13ch]" : "max-w-none whitespace-nowrap text-5xl"}`}
                >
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
                  {section.services.length} services
                </span>
              </button>
            ))}
          </div>
        </section>
        <section
          ref={optionsRef}
          className="scroll-mt-4 border-t border-[#444] bg-[#111] px-0 pb-80 pt-12 md:pt-16"
        >
          <div className="mx-auto w-[min(1500px,90%)]">
            <p className="font-mono text-xs tracking-widest text-[#aaa]">
              0{activeSection + 1} — SELECT A SERVICE
            </p>
            <h2 className="mt-3 text-6xl">{sections[activeSection].title}</h2>
            <div className="mt-6 overflow-x-auto border-b border-[#444]">
              <div className="flex min-w-max">
                {sections[activeSection].services.map((service) => (
                  <button
                    key={service.slug}
                    onClick={() => {
                      pendingCategoryScroll.current = true;
                      setScrollRequest((request) => request + 1);
                      setActiveService(service);
                    }}
                    className={`border-b-2 px-4 py-3 text-left text-xl font-semibold ${activeService?.slug === service.slug ? "border-white bg-white/[.06] text-white" : "border-transparent text-[#999] hover:text-white"}`}
                  >
                    {service.tabTitle}
                  </button>
                ))}
              </div>
            </div>
            {activeService && (
              <div ref={serviceViewRef} className="mt-7 scroll-mt-6">
                <ServiceDetails service={activeService} actionRef={actionRef} />
              </div>
            )}
          </div>
        </section>
      </main>
      {/* {activeService && (
        <div ref={actionBarRef} className="fixed inset-x-0 bottom-0 z-40 border-t border-white/20 bg-[#0d0d0d]/95 px-5 py-3 backdrop-blur-md md:px-[5%]">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4">
            <p className="truncate text-sm text-[#aaa]">Selected: <span className="text-white">{activeService.title}</span></p>
            <Link to={activeService.action.to} className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-md bg-white px-5 text-xs font-bold uppercase text-black hover:bg-neutral-200">
              {activeService.action.label}<ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      )} */}
    </div>
  );
}

export function ServiceDetails({
  service,
  actionRef,
}: {
  service: Service;
  actionRef?: Ref<HTMLAnchorElement>;
}) {
  return (
    <article className="grid items-start gap-8 lg:grid-cols-[1.1fr_.9fr] lg:gap-10">
      <div>
        <h3 className="text-4xl font-bold leading-tight">{service.title}</h3>
        {service.price && (
          <div className="mt-2 flex items-baseline gap-3 text-lg text-[#9f9f9f]">
            {service.priceFrom !== false && <span>FROM</span>}
            <span className="text-5xl font-normal leading-none text-white">
              {service.price}
            </span>
          </div>
        )}
        {service.duration && <p className="mt-3 text-base text-[#aaa]">{service.duration}</p>}
        <p className="mt-5 max-w-3xl text-lg leading-relaxed text-[#9f9f9f]">
          {service.description}
        </p>
        <div className="mt-8 grid gap-6 rounded-lg border border-[#2d2d2d] bg-[#181818] p-4 sm:grid-cols-2">
          {service.included.map(({ title, items }) => (
            <div key={title}>
              <h4 className="border-b border-[#2d2d2d] pb-2 text-base font-bold uppercase">
                {title}
              </h4>
              <ul className="mt-3 space-y-2 text-base leading-snug text-[#9f9f9f]">
                {items.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-green-500"
                    />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <Link
          ref={actionRef}
          to={service.action.to}
          className="mt-6 inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-white px-5 text-sm font-bold uppercase text-black hover:bg-neutral-200"
        >
          {service.action.label}
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      </div>
      <img
        src={service.image}
        alt=""
        className="max-h-[560px] w-full object-cover"
      />
    </article>
  );
}

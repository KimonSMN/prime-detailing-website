import { ArrowDown, ArrowRight, Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Ref } from "react";
import { useSmoothScroll } from "@/components/SmoothScrollProvider";

import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import SiteNavigation from "@/components/SiteNavigation";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import maintenancePhoto from "@/assets/services/maintenance-wash.png";
import fullDetailPhoto from "@/assets/home/full.png";
import paintPhoto from "@/assets/home/paint.png";
import ceramicPhoto from "@/assets/home/ceramic.png";
import "@fontsource-variable/inter";

export type Service = {
  slug: string;
  tabTitle: string;
  title: string;
  image: string;
  description: string;
  included: { title: string; items: string[] }[];
  price?: string;
  priceFrom?: boolean;
  action: { label: string; to: string };
};

export type ServiceSection = {
  slug: string;
  title: string;
  description: string;
  services: Service[];
};

const reserve = { label: "Reserve appointment slot", to: "/testing-booking" };
const quote = { label: "Request a quote", to: "/paint-correction-booking" };

export const sections: ServiceSection[] = [
  {
    slug: "detailing-cleaning",
    title: "Detailing & Cleaning",
    description: "Exterior care, interior cleaning, and full detailing.",
    services: [
      {
        slug: "exterior-maintenance-wash",
        tabTitle: "Exterior Maintenance",
        title: "Exterior Maintenance Wash",
        image: maintenancePhoto,
        description:
          "A careful exterior wash to remove road grime and leave paint protected with a one-month wax.",
        included: [
          {
            title: "Exterior included",
            items: [
              "Pre-wash with alkaline soap",
              "Contact wash with pH-neutral soap",
              "Removal of tar and bug residue",
              "Detailed wash of wheel faces and barrels",
              "Detailed wash of wheel wells",
              "Application of one-month paint wax",
            ],
          },
        ],
        price: "30€",
        action: reserve,
      },
      {
        slug: "complete-maintenance-detail",
        tabTitle: "Complete Maintenance",
        title: "Complete Maintenance Detail",
        image: fullDetailPhoto,
        description:
          "Exterior maintenance with a quick interior refresh for a clean, tidy vehicle.",
        included: [
          {
            title: "Exterior included",
            items: [
              "Pre-wash with alkaline soap",
              "Contact wash with pH-neutral soap",
              "Removal of tar and bug residue",
              "Detailed wash of wheel faces and barrels",
              "Detailed wash of wheel wells",
              "Application of one-month paint wax",
            ],
          },
          {
            title: "Interior included",
            items: [
              "Quick interior wipe-down",
              "Quick vacuum",
              "Window cleaning",
              "Shampoo of surfaces wherever needed",
            ],
          },
        ],
        price: "50€",
        action: reserve,
      },
      {
        slug: "interior-deep-cleaning",
        tabTitle: "Interior Deep Cleaning",
        title: "Interior Deep Cleaning",
        image: fullDetailPhoto,
        description:
          "A deep interior clean for fabric, leather, and hard surfaces, finished with protective products.",
        included: [
          {
            title: "Deep cleaning",
            items: [
              "Interior vacuum of surfaces",
              "Shampoo of all surfaces",
              "Leather deep cleaning",
              "Extraction of fabric seats and mats",
            ],
          },
          {
            title: "Finish and protection",
            items: ["Leather conditioner", "Matte-finish plastic protectant"],
          },
        ],
        price: "100€",
        action: reserve,
      },
      {
        slug: "full-interior-exterior-detail",
        tabTitle: "Full Interior & Exterior",
        title: "Full Interior and Exterior Detail",
        image: fullDetailPhoto,
        description:
          "A thorough interior and exterior detail with paint decontamination and three-month paint protection.",
        included: [
          {
            title: "Exterior included",
            items: [
              "Alkaline pre-wash to remove road grime",
              "Acidic pre-wash to remove water spots",
              "Contact wash with pH-neutral soap",
              "Removal of resin, bug residue, and tar",
              "Detailed wash of wheel faces, barrels, and wheel wells",
              "Chemical paint decontamination",
              "Application of three-month paint sealant",
            ],
          },
          {
            title: "Interior included",
            items: [
              "Interior vacuum of surfaces",
              "Shampoo of all surfaces",
              "Leather deep cleaning",
              "Extraction of fabric seats and mats",
              "Leather conditioner and matte-finish plastic protectant",
            ],
          },
        ],
        price: "120€",
        action: reserve,
      },
      {
        slug: "premium-full-detail",
        tabTitle: "Premium Full Detail",
        title: "Premium Full Detail",
        image: fullDetailPhoto,
        description:
          "Our most comprehensive detail, including wheel removal, steam cleaning, and added windshield protection.",
        included: [
          {
            title: "Exterior included",
            items: [
              "Alkaline pre-wash to remove road grime",
              "Acidic pre-wash to remove water spots",
              "Contact wash with pH-neutral soap",
              "Removal of resin, bug residue, and tar",
              "Wheel removal and detailed wheel and wheel-well wash",
              "Chemical paint decontamination",
              "Six-month paint sealant",
              "Three-month front windshield sealant",
            ],
          },
          {
            title: "Interior included",
            items: [
              "Interior vacuum of surfaces",
              "Shampoo of all surfaces",
              "Leather deep cleaning",
              "Extraction of seats, mats, flooring, pillars, and seatbelts",
              "Steam cleaning to disinfect surfaces",
              "Leather conditioner and matte-finish plastic protectant",
            ],
          },
        ],
        price: "250€",
        action: reserve,
      },
    ],
  },
  {
    slug: "paint-enhancement-correction",
    title: "Paint Enhancement & Correction",
    description: "Gloss polishing, paint correction, and ceramic protection.",
    services: [
      {
        slug: "gloss-enhancement",
        tabTitle: "Gloss Enhancement",
        title: "Gloss Enhancement",
        image: paintPhoto,
        description:
          "A paint polishing service focused on enhancing gloss. The final scope depends on the condition of the paintwork.",
        included: [
          {
            title: "Service",
            items: ["Paint inspection", "Gloss enhancement polishing"],
          },
        ],
        price: "250€",
        action: quote,
      },
      {
        slug: "one-step-correction",
        tabTitle: "One-Step Correction",
        title: "One-Step Paint Correction",
        image: paintPhoto,
        description:
          "A single polishing step to improve paint clarity and reduce visible defects. Final results depend on paint condition.",
        included: [
          {
            title: "Service",
            items: [
              "Paint inspection",
              "One-step machine polishing",
              "Final finish check",
            ],
          },
        ],
        price: "350€",
        action: quote,
      },
      {
        slug: "two-step-correction",
        tabTitle: "Two-Step Correction",
        title: "Two-Step Paint Correction",
        image: paintPhoto,
        description:
          "A two-step polishing process for a more substantial improvement in paint clarity and finish.",
        included: [
          {
            title: "Service",
            items: [
              "Paint inspection",
              "Two-step machine polishing",
              "Final finish check",
            ],
          },
        ],
        price: "700€",
        action: quote,
      },
      {
        slug: "multi-stage-correction",
        tabTitle: "Multi-Stage Correction",
        title: "Multi-Stage Paint Correction",
        image: paintPhoto,
        description:
          "The number of polishing stages and the scope of correction are determined after inspecting the vehicle.",
        included: [
          {
            title: "Service",
            items: [
              "Paint inspection",
              "Correction plan based on paint condition",
              "Final finish check",
            ],
          },
        ],
        price: "Upon inspection",
        priceFrom: false,
        action: quote,
      },
      {
        slug: "ceramic-coatings",
        tabTitle: "Ceramic Coatings",
        title: "Gyeon Ceramic Coatings",
        image: ceramicPhoto,
        description:
          "Ceramic coating options for paint, wheels, trim, glass, and leather. Contact us for details and availability.",
        included: [
          {
            title: "Available coatings",
            items: [
              "Gyeon Infinite — 5+ years",
              "Gyeon Rim Coating",
              "Gyeon Plastics and Rubber Coating",
              "Gyeon Window Coating",
              "Gyeon Leather Coating",
            ],
          },
        ],
        action: quote,
      },
    ],
  },
];

export default function TestingServicesPage() {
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
    setActiveService(sections[index].services[0]);
  }
  return (
    <div className="min-h-screen bg-[#0d0d0d] font-[family-name:'Inter_Variable',Arial,sans-serif] text-white">
      <Helmet>
        <title>Our Services | Prime Detailing</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <SiteNavigation />
      <main>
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

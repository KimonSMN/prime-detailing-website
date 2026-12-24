import SectionStatement from "@/components/SectionStatement";
import SectionLabel from "@/components/SectionLabel";
import ClientReviews from "@/components/ClientReviews";
import { ArrowRight, CornerDownRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import hero from "../assets/home/hero.png";
import paint from "../assets/home/paint.png";
import ceramic from "../assets/home/ceramic.png";
import full from "../assets/home/full.png";
import SiteNavigation from "../components/SiteNavigation";
import SiteFooter from "../components/SiteFooter";
import { emailLink } from "../lib/contact";
import "@fontsource-variable/inter";

const contentWidth = "mx-auto w-[86%] max-w-[1650px] max-[700px]:w-[90%]";
const sectionFrame = cn(contentWidth, "border-b-2 border-[#727272]");

const services = [
  {
    title: "Paint Correction",
    image: paint,
    previewDescription:
      "Sharper reflections and clearer paint. Multi-stage polishing reduces swirl marks, scratches, and oxidation.",
    description:
      "Eliminate swirl marks, deep scratches and oxidation. Multi-stage machine polishing restores mirror clarity and depth to your vehicle's clear coat.",
  },
  {
    title: "Ceramic Coating",
    image: ceramic,
    previewDescription:
      "Water beads and rolls off a glossier finish. A ceramic coating helps shield the paint from UV exposure, chemicals, and road grime.",
    description:
      "Ultra-durable, nano-ceramic protection engineered to guard against UV rays, chemicals, and environmental contaminants with intense hydrophobic shine.",
  },
  {
    title: "Full Detail",
    image: full,
    previewDescription:
      "A deep clean inside and out. We lift grime from the paint and clean the cabin, including the surfaces you touch every day.",
    description:
      "An exhaustive reconditioning program. Complete exterior decontamination combined with deep interior sanitization to reset your vehicle to showroom standard.",
  },
];

export default function HomePage({
  selectedWork,
}: {
  selectedWork?: ReactNode;
}) {
  const portfolioLayout = Boolean(selectedWork);

  return (
    <div
      className={cn(
        "bg-[#0d0d0d] leading-[normal] text-white [font-synthesis:none] [&_a:focus-visible]:outline [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-[5px] [&_a:focus-visible]:outline-white",
        portfolioLayout
          ? "font-[family-name:'Inter_Variable',Arial,sans-serif]"
          : "font-[Inter,Arial,sans-serif]",
      )}
    >
      <header
        className="relative isolate grid min-h-[100svh] grid-rows-[auto_1fr_auto] bg-black after:absolute after:inset-0 after:-z-10 after:bg-[linear-gradient(90deg,#000c_26.35%,#0003)] after:content-['']"
        id="home"
      >
        <img
          className="absolute inset-0 -z-20 size-full object-cover opacity-[.85]"
          src={hero}
          alt=""
          fetchPriority="high"
        />
        <SiteNavigation />
        <div className={cn(contentWidth, "self-center py-1.5")}>
          <h1 className="text-9xl font-bold leading-[1.05] max-[700px]:text-[clamp(3rem,15.5vw,5.75rem)]">
            <span className="block">Protect.</span>
            <span className="ml-[.33em] block">Restore.</span>
            <span className="block">Perfect.</span>
          </h1>
          <p className="mt-[.55em] text-2xl font-bold">Detailing in Athens</p>
        </div>
        <p className="mb-1.5 justify-self-center p-2 text-base motion-safe:animate-scroll-cue motion-reduce:animate-none">
          SCROLL TO EXPLORE
        </p>
      </header>

      <main>
        <section
          className={cn(
            sectionFrame,
            portfolioLayout
              ? "border-b border-white/15 py-16 text-center md:py-28"
              : "pt-[max(48px,4.7vw)] pb-[max(54px,8.5vw)] text-center",
          )}
          id="about"
        >
          <SectionLabel as="h2">About Prime Detailing</SectionLabel>
          <SectionStatement as="p" className="mx-auto my-[.65em] max-w-[17em]">
            We bring every vehicle to life through craftsmanship and precision.
            Trusted by owners who demand perfection, protection, and
            uncompromising quality.
          </SectionStatement>
          <SectionAction href="#contact">Who We Are</SectionAction>
        </section>

        <section
          className={cn(
            sectionFrame,
            portfolioLayout
              ? "border-b border-white/15 py-16 md:py-28"
              : "pt-[max(25px,2.8vw)] pb-[max(25px,3.5vw)]",
          )}
          id="services"
        >
          <SectionLabel as="h2" className="mb-[max(24px,3.3vw)]">
            Services Collection
          </SectionLabel>
          <div
            className={portfolioLayout ? "space-y-6 md:space-y-8" : "space-y-4"}
          >
            {services.map(
              ({ title, image, description, previewDescription }, index) => (
                <article
                  className="grid gap-3 min-[701px]:grid-cols-2 min-[701px]:gap-5"
                  key={title}
                >
                  <div className="flex flex-col items-start justify-center bg-[#181818] px-5 py-6 sm:px-7 sm:py-8 md:px-10 lg:px-14 lg:py-12">
                    <span className="font-mono text-xs font-medium tracking-widest text-[#a3a3a3]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-3 text-3xl font-bold sm:text-4xl">{title}</h3>
                    <p className="mt-4 max-w-[34em] text-base leading-relaxed text-[#b7b7b7] sm:text-lg">
                      {portfolioLayout ? previewDescription : description}
                    </p>
                    <a
                      className="group mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold sm:text-lg"
                      href={emailLink(`Enquiry about ${title}`)}
                    >
                      <span className="relative inline-block after:absolute after:-bottom-2 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-current after:content-[''] after:transition-transform after:duration-300 after:ease-out group-hover:after:scale-x-100 group-focus-visible:after:scale-x-100 motion-reduce:after:transition-none">
                        INQUIRE ABOUT SERVICE
                      </span>
                      <ArrowRight
                        className="size-[1.1em] shrink-0 transition-transform duration-300 ease-out group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transition-none"
                        aria-hidden="true"
                      />
                    </a>
                  </div>
                  <div
                    className={cn(
                      "relative row-start-1 aspect-[825/463] self-stretch overflow-hidden",
                      index % 2 === 0 && "min-[701px]:col-start-2",
                    )}
                  >
                    <img
                      className={cn(
                        "absolute inset-0 h-full",
                        index === 0
                          ? "ml-[-19.24%] w-[119.26%] max-w-none object-fill"
                          : "w-full object-cover",
                      )}
                      src={image}
                      alt=""
                      loading="lazy"
                    />
                  </div>
                </article>
              ),
            )}
          </div>
        </section>

        {selectedWork}

        <ClientReviews id={portfolioLayout ? "client-stories" : "collection"} />

        <section
          className={cn(sectionFrame, "border-t-2 py-14 text-left md:py-24")}
          id="contact"
        >
          <SectionLabel>Where Precision Meets Perfection</SectionLabel>
          <SectionStatement className="my-[.55em]">
            Every exceptional finish begins
            <br /> with understanding
          </SectionStatement>
          <SectionAction
            href={emailLink("Prime Detailing appointment enquiry")}
          >
            Get in Touch
          </SectionAction>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function SectionAction({ href, children }: { href: string; children: string }) {
  return (
    <a
      className={cn(
        "relative isolate inline-flex min-h-14 max-w-full items-center gap-[.75em] overflow-hidden bg-white px-5 py-3 font-mono text-sm font-medium tracking-[.08em] text-[#0d0d0d] uppercase sm:px-8 sm:text-base",
        "before:pointer-events-none before:absolute before:inset-y-0 before:left-0 before:-z-10 before:w-1/2 before:-translate-x-full before:bg-gradient-to-br before:from-transparent before:via-neutral-300/70 before:to-transparent before:content-['']",
        "motion-safe:before:transition-transform motion-safe:before:duration-500 motion-safe:before:ease-out motion-safe:hover:before:translate-x-[220%] motion-safe:focus-visible:before:translate-x-[220%]",
      )}
      href={href}
    >
      <CornerDownRight className="size-[1.15em] shrink-0" aria-hidden="true" />
      {children}
    </a>
  );
}

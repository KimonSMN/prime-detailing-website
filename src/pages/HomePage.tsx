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
const eyebrow =
  "text-base font-normal before:mr-[.55em] before:inline-block before:size-[.32em] before:rotate-45 before:bg-[#d9d9d9] before:align-[.13em] before:content-['']";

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
        <div
          className={cn(contentWidth, "self-center py-1.5")}
        >
          <h1 className="text-8xl font-bold leading-[1.05] max-[700px]:text-8xl">
            <span className="block">Protect.</span>
            <span className="ml-[.33em] block">Restore.</span>
            <span className="block">Perfect.</span>
          </h1>
          <p className="mt-[.55em] text-xl font-bold">
            Detailing in Athens
          </p>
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
              ? "border-b border-white/15 py-16 md:py-28"
              : "pt-[max(48px,4.7vw)] pb-[max(54px,8.5vw)] text-center",
          )}
          id="about"
        >
          <h2 className={eyebrow}>ABOUT PRIME DETAILING</h2>
          <p
            className={cn(
              "mt-[1.3em] mb-[1.6em] max-w-[20.7em] text-4xl",
              !portfolioLayout && "mx-auto",
            )}
          >
            We bring every vehicle to life through craftsmanship and precision.
            Trusted by owners who demand perfection, protection, and
            uncompromising quality.
          </p>
          <a
            className={cn(
              eyebrow,
              "inline-flex min-w-[max(145px,14vw)] items-center justify-center rounded-[9px] border border-white bg-white/10 px-[.9em] py-[.5em] hover:bg-white/20",
            )}
            href="#contact"
          >
            WHO WE ARE
          </a>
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
          <h2 className={cn(eyebrow, "mb-[max(24px,3.3vw)]")}>
            SERVICES COLLECTION
          </h2>
          <div
            className={portfolioLayout ? "space-y-6 md:space-y-8" : "space-y-4"}
          >
            {services.map(
              ({ title, image, description, previewDescription }, index) => (
                <article
                  className={cn(
                    "grid overflow-hidden bg-[#181818] min-[701px]:grid-cols-2",
                    portfolioLayout
                      ? "rounded-sm"
                      : "rounded-xl border border-white/10",
                  )}
                  key={title}
                >
                  <div className="flex flex-col items-start justify-center px-3 py-2.5">
                    <span className="font-mono text-xs font-medium tracking-widest text-[#a3a3a3]">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-3 text-3xl font-bold">
                      {title}
                    </h3>
                    <p className="mt-4 max-w-[34em] text-base leading-relaxed text-[#b7b7b7]">
                      {portfolioLayout ? previewDescription : description}
                    </p>
                    <a
                      className="group mt-6 inline-flex items-center gap-2 text-base font-semibold"
                      href={emailLink(`Enquiry about ${title}`)}
                    >
                      <span className="relative inline-block after:absolute after:-bottom-1 after:left-0 after:h-px after:w-full after:origin-left after:scale-x-0 after:bg-current after:content-[''] after:transition-transform after:duration-300 after:ease-out group-hover:after:scale-x-100 group-focus-visible:after:scale-x-100 motion-reduce:after:transition-none">
                        INQUIRE ABOUT SERVICE
                      </span>
                      <span className="transition-transform duration-300 ease-out group-hover:translate-x-1 group-focus-visible:translate-x-1 motion-reduce:transition-none">
                        →
                      </span>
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

        <section
          className={cn(
            sectionFrame,
            "grid grid-cols-[13.1%_1fr] items-start gap-x-[5.8%] gap-y-[max(18px,2.4vw)] pt-[max(22px,2vw)] pb-[max(70px,10vw)] max-[700px]:grid-cols-[auto_1fr] max-[700px]:gap-x-4",
          )}
          id={portfolioLayout ? "client-stories" : "collection"}
        >
          <h2
            className={cn(eyebrow, "whitespace-nowrap max-[700px]:text-[12px]")}
          >
            CLIENT STORIES
          </h2>
          <span className="text-base">01 / 01</span>
          <div
            className="aspect-[216/282] bg-[#d9d9d9] max-[700px]:w-20"
            aria-hidden="true"
          />
          <figure>
            <blockquote className="text-4xl font-semibold">
              “ I took my new Volvo XC40 and I was completely satisfied! The car
              was polished and ceramic coated and the result speaks for itself!!
              I highly recommend them. ”
            </blockquote>
            <figcaption className="mt-[2.5em] text-xl">
              Giorgos Georgas{" "}
              <small className="mt-[1.1em] block text-[.625em] font-semibold">
                LAWYER
              </small>
            </figcaption>
          </figure>
        </section>

        <section
          className={cn(
            sectionFrame,
            "px-[1.75%] pt-[max(30px,4vw)] pb-[max(45px,6vw)]",
          )}
          id="contact"
        >
          <p className={eyebrow}>WHERE PRECISION MEETS PERFECTION</p>
          <h2 className="my-[.55em] text-4xl font-medium">
            Every exceptional finish begins
            <br /> with understanding
          </h2>
          <a
            className="inline-block min-w-[max(110px,10.4vw)] bg-white px-[1em] py-[.55em] text-center text-xs text-[#0d0d0d] hover:bg-[#ddd]"
            href={emailLink("Prime Detailing appointment enquiry")}
          >
            → GET IN TOUCH
          </a>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

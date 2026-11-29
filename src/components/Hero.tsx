// src/components/Hero.tsx
import { Button } from "@/components/ui/button";
import { useTranslation } from "react-i18next";
import { ArrowRight, Snowflake, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";

const Hero = ({
  showChristmasOffer = false,
}: {
  showChristmasOffer?: boolean;
}) => {
  const { t } = useTranslation();

  return (
    <section
      className="
        relative
        min-h-[calc(100svh-4rem)] md:min-h-[calc(100vh-4rem)]
        flex items-center justify-center
        overflow-hidden
      "
      aria-label={t("hero.sectionLabel", "Prime Detailing hero")}
    >
      {/* Background */}
      <div className="absolute inset-0 h-full w-full overflow-hidden">
        <picture>
          <source
            type="image/avif"
            srcSet="/hero/hero-720.avif 720w, /hero/hero-1080.avif 1080w, /hero/hero-1600.avif 1600w"
            sizes="100vw"
          />
          <source
            type="image/webp"
            srcSet="/hero/hero-720.webp 720w, /hero/hero-1080.webp 1080w, /hero/hero-1600.webp 1600w"
            sizes="100vw"
          />
          <img
            src="/hero/hero-720.webp"
            alt=""
            className="
              absolute inset-0 h-full w-full object-cover
              opacity-50 md:opacity-20 lg:opacity-20 -scale-x-100
              object-center sm:object-right
              translate-x-0 sm:translate-x-24
            "
            width={1600}
            height={900}
            loading="eager"
            fetchPriority="high"
            decoding="async"
          />
        </picture>

        <div
          className="absolute inset-0 bg-gradient-to-r from-black via-black/50 sm:via-black/80 to-transparent"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-gradient-to-b from-zinc-950/70 via-zinc-950/40 to-zinc-900/60"
          aria-hidden="true"
        />
      </div>

      {/* Content */}
      <div
        className="
          relative z-10 w-full max-w-6xl mx-auto
          px-5 py-12 sm:px-6 lg:px-8
          flex items-center justify-center md:justify-start
          animate-fade-in
        "
      >
        <div className="text-center md:text-left max-w-xl sm:max-w-2xl">
          <p className="text-sm sm:text-base md:text-lg text-zinc-200/90 font-light tracking-wide mb-3 ml-1">
            Detailing in Cholargos
          </p>

          <h1
            className="
              text-5xl sm:text-6xl md:text-7xl lg:text-8xl
              font-extrabold tracking-tight text-zinc-100
              leading-[1.02] sm:leading-[0.98]
              mb-8 sm:mb-10
            "
          >
            Perfection in
            <br />
            <span className="text-secondary">Every Detail</span>
          </h1>

          <div
            className="
              flex flex-col sm:flex-row gap-3 sm:gap-4
              justify-center md:justify-start
              items-stretch sm:items-center md:items-start
              animate-slide-up
            "
          >
            <Button
              asChild
              variant="hero"
              size="lg"
              className="
                rounded-3xl text-base sm:text-lg
                px-12 py-3 h-auto
                hover:bg-secondary-hover bg-secondary text-black
                w-full sm:w-auto
              "
            >
              <Link
                to="/booking"
                aria-label={t(
                  "hero.cta.contactAria",
                  "Contact Prime Detailing to book",
                )}
                className="w-full"
              >
                {t("hero.btn.book", "Book Appointment")}
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              size="lg"
              className="
                border-zinc-700 text-zinc-200
                hover:bg-zinc-800 hover:text-zinc-200
                rounded-3xl
                px-12 py-3 h-auto text-base sm:text-lg
                w-full sm:w-auto
              "
            >
              <Link
                to="/services"
                aria-label={t(
                  "hero.cta.servicesAria",
                  "View detailing services in Athens",
                )}
                className="w-full"
              >
                {t("hero.btn.services", "View Services")}
              </Link>
            </Button>
          </div>

          {showChristmasOffer && (
            <div className="relative mt-8 max-w-xl overflow-hidden rounded-2xl border border-red-400/20 bg-gradient-to-br from-[#241113] via-[#190e10] to-zinc-950 p-5 text-left shadow-2xl backdrop-blur-xl sm:p-6">
              {/* Ambient Christmas glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-20 -top-24 size-64 rounded-full bg-red-600/20 blur-[80px]"
              />

              {/* Golden top accent */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/80 to-transparent"
              />

              {/* Decorative snowflake */}
              <Snowflake
                aria-hidden="true"
                strokeWidth={0.75}
                className="pointer-events-none absolute -right-8 -top-8 size-40 rotate-12 text-amber-100/[0.07]"
              />

              <div className="relative z-10">
                {/* Offer label and dates */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles
                      aria-hidden="true"
                      className="size-4 text-amber-200"
                    />

                    <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-200 sm:text-xs">
                      {t("christmasOffer.label", "Christmas Special")}
                    </span>
                  </div>

                  <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[10px] font-medium text-red-100/80 sm:text-xs">
                    {t("christmasOffer.dates")}
                  </span>
                </div>

                {/* Offer title */}
                <h2 className="mt-4 text-xl font-semibold leading-tight tracking-tight text-white sm:text-2xl">
                  {t("christmasOffer.title")}
                </h2>

                {/* Offer description */}
                <p className="mt-2 max-w-md text-sm leading-relaxed text-zinc-300/80">
                  {t("christmasOffer.description")}
                </p>

                {/* Booking button */}
                <Link
                  to="/booking?service=full-detail"
                  className="
          group mt-5 inline-flex w-full items-center
          justify-between gap-6 rounded-lg
          bg-gradient-to-r from-[#f3dfb2] to-[#c8a46d]
          px-5 py-3
          text-sm font-semibold text-zinc-950
          shadow-lg shadow-amber-950/20
          transition-all duration-300
          hover:-translate-y-0.5
          hover:brightness-110
          hover:shadow-amber-200/10
          active:scale-[0.98]
          focus-visible:outline focus-visible:outline-2
          focus-visible:outline-offset-4
          focus-visible:outline-amber-200
          motion-reduce:transform-none
          sm:w-auto
        "
                >
                  {t("christmasOffer.book")}

                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 transition-transform duration-300 group-hover:translate-x-1 motion-reduce:transform-none"
                  />
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      <div
        className="
          hidden lg:block
          absolute bottom-3 left-1/2 -translate-x-1/2
          animate-bounce
        "
        aria-hidden="true"
      >
        <div className="w-6 h-10 border-2 rounded-full flex justify-center border-secondary">
          <div className="w-1 h-3 rounded-full mt-2 animate-pulse bg-secondary"></div>
        </div>
      </div>

      <noscript>
        <div className="sr-only">
          Prime Detailing — Kleious 39 &amp; Aetideon 46, Cholargos 15561 —
          (+30) 693 994 9788
        </div>
      </noscript>

      {showChristmasOffer && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[5] overflow-hidden motion-reduce:hidden"
        >
          <div className="snowflake"></div>
          <div className="snowflake"></div>
          <div className="snowflake"></div>
          <div className="snowflake"></div>
          <div className="snowflake"></div>
          <div className="snowflake"></div>
          <div className="snowflake"></div>
          <div className="snowflake"></div>
          <div className="snowflake"></div>
          <div className="snowflake"></div>
        </div>
      )}
    </section>
  );
};

export default Hero;

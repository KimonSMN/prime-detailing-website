import { googleReviews } from "@/lib/googleReviews";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { Star } from "lucide-react";
import { useTranslation } from "react-i18next";

const ReviewsCarousel = () => {
  const { t } = useTranslation();
  const [emblaRef] = useEmblaCarousel(
    { loop: true, align: "start", skipSnaps: false },
    [Autoplay({ delay: 5000, stopOnInteraction: true })],
  );

  return (
    <section
      id="reviews"
      className="px-4 py-14 pb-0 md:py-20 md:pb-0 bg-muted/20"
      aria-label={t("reviews.aria", "Google reviews")}
    >
      {/* Headings can be centered on mobile, left on md+ */}
      <div className="max-w-6xl mx-auto text-center md:text-left">
        <div className="mb-8">
          <h2 className="text-3xl md:text-4xl font-extrabold tracking-tight text-foreground">
            {t("reviews.heading", "What Clients Say on Google")}
          </h2>
        </div>

        <div className="overflow-hidden" ref={emblaRef}>
          <ul className="flex gap-4">
            {googleReviews.map((r, idx) => (
              <li
                key={idx}
                className="
                  min-w-0 flex-[0_0_100%] md:flex-[0_0_48%] lg:flex-[0_0_31%]
                  rounded-2xl border bg-card p-6
                "
              >
                {/* Force ALL review card content to be left-aligned on every breakpoint */}
                <div className="text-left">
                  <div className="flex items-center justify-between mb-3">
                    <p className="font-medium text-foreground">{r.author}</p>
                  </div>

                  {/* Stars left on both mobile + desktop */}
                  <div className="flex items-center gap-1 mb-2 justify-start">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-4 w-4 ${
                          i < r.rating
                            ? "text-yellow-400 fill-yellow-400"
                            : "text-muted-foreground"
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>

                  <p className="text-foreground leading-relaxed">{r.text}</p>

                  {r.authorUrl && (
                    <a
                      href={r.authorUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-block text-sm text-zinc-400 underline"
                    >
                      {t("reviews.viewOnGoogle", "View on Google")}
                    </a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Attribution can follow the heading alignment (center on mobile, left on md+) */}
        <p className="mt-4 text-center md:text-left text-xs text-zinc-400">
          {t(
            "reviews.attribution",
            "These reviews are taken from our Google Business Profile",
          )}
        </p>
      </div>
    </section>
  );
};

export default ReviewsCarousel;

import SectionStatement from "@/components/SectionStatement";
import SectionLabel from "@/components/SectionLabel";
import AutoScroll from "embla-carousel-auto-scroll";
import useEmblaCarousel from "embla-carousel-react";
import { ArrowLeft, ArrowRight, ArrowUpRight, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { googleBusinessProfileUrl, googleReviews } from "@/lib/googleReviews";

const reviews = Array.from(
  new Map(googleReviews.map((review) => [review.authorUrl, review])).values(),
);

const midpoint = Math.ceil(reviews.length / 2);
const forwardReviews = reviews.slice(0, midpoint);
const backwardReviews = reviews.slice(midpoint);

const arrowButton =
  "grid size-11 place-items-center border border-white/20 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

function useReviewCarousel(direction: "forward" | "backward") {
  return useEmblaCarousel(
    { align: "start", loop: true, breakpoints: { "(max-width: 767px)": { active: false } } },
    [
      AutoScroll({
        direction,
        speed: 1,
        startDelay: 0,
        stopOnMouseEnter: true,
        stopOnInteraction: false,
        breakpoints: { "(prefers-reduced-motion: reduce)": { active: false } },
      }),
    ],
  );
}

export default function ClientReviews({ id }: { id: string }) {
  const [forwardRef] = useReviewCarousel("forward");
  const [backwardRef] = useReviewCarousel("backward");
  const [mobileRef, mobileCarousel] = useEmblaCarousel({
    align: "start",
    loop: true,
    breakpoints: {
      "(min-width: 768px)": { active: false },
      "(prefers-reduced-motion: reduce)": { duration: 0 },
    },
  });
  const titleId = `${id}-heading`;

  return (
    <section
      id={id}
      aria-labelledby={titleId}
      className="bg-[#0d0d0d] py-14 text-white md:py-24"
    >
      <div className="mx-auto w-[86%] max-w-[1650px] max-[700px]:w-[90%]">
        <SectionLabel className="mb-6">Client Stories</SectionLabel>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6 md:mb-12">
          <div>
            <SectionStatement id={titleId} className="max-w-[13em]">
              What our clients say about us
            </SectionStatement>
            <a
              className="mt-5 inline-flex items-center gap-2 text-sm font-medium underline underline-offset-4"
              href={googleBusinessProfileUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              See all reviews on Google
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </a>
          </div>
          <div className="flex gap-2 md:hidden">
            <button
              type="button"
              className={arrowButton}
              onClick={() => mobileCarousel?.scrollPrev()}
              aria-label="Previous reviews"
            >
              <ArrowLeft aria-hidden="true" className="size-5" />
            </button>
            <button
              type="button"
              className={arrowButton}
              onClick={() => mobileCarousel?.scrollNext()}
              aria-label="Next reviews"
            >
              <ArrowRight aria-hidden="true" className="size-5" />
            </button>
          </div>
        </div>
      </div>
      <div className="mx-auto w-[86%] max-[700px]:w-[90%] md:hidden">
        <ReviewRow carouselRef={mobileRef} reviews={reviews} label="Google reviews" />
      </div>
      <div className="hidden space-y-5 md:block">
        <ReviewRow carouselRef={forwardRef} reviews={forwardReviews} label="Google reviews, first row" />
        <ReviewRow carouselRef={backwardRef} reviews={backwardReviews} label="Google reviews, second row" />
      </div>
    </section>
  );
}

function ReviewRow({
  carouselRef,
  reviews,
  label,
}: {
  carouselRef: ReturnType<typeof useEmblaCarousel>[0];
  reviews: typeof googleReviews;
  label: string;
}) {
  return (
    <div ref={carouselRef} className="w-full overflow-hidden">
      <ul
        className="flex touch-pan-y md:-ml-5"
        aria-label={label}
      >
        {reviews.map(({ author, authorUrl, rating, text }) => (
          <li
            key={authorUrl}
            className="min-w-0 flex-[0_0_100%] md:flex-[0_0_46%] md:pl-5 xl:flex-[0_0_31%]"
          >
            <article className="flex h-full flex-col border border-white/15 bg-[#181818] p-6 sm:p-8">
              <div className="mb-6 flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="grid size-10 shrink-0 place-items-center rounded-full bg-neutral-800 font-semibold text-white"
                >
                  {author.trim().charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <h3 className="break-words font-semibold">{author}</h3>
                  <span
                    role="img"
                    aria-label={`${rating} out of 5 stars`}
                    className="mt-1 flex gap-0.5 text-amber-400"
                  >
                    {Array.from({ length: 5 }, (_, index) => (
                      <Star
                        key={index}
                        aria-hidden="true"
                        className={cn(
                          "size-3.5",
                          index < rating && "fill-current",
                        )}
                      />
                    ))}
                  </span>
                </div>
              </div>
              <blockquote className="mb-7 text-sm leading-relaxed text-neutral-300 md:text-base">
                {text}
              </blockquote>
              <a
                className="mt-auto inline-flex items-center gap-2 self-start text-sm font-medium underline underline-offset-4"
                href={authorUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read on Google
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </a>
            </article>
          </li>
        ))}
      </ul>
    </div>
  );
}

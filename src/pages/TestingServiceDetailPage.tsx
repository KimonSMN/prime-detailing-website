import { adminTestingRequest } from "@/lib/testingBackend";
import {
  liveServiceCategory,
  serviceFromCatalog,
  type LiveTestingService,
} from "@/lib/testingServiceContent";
import { ArrowDown, ArrowLeft, ArrowRight, Check } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, useParams } from "react-router-dom";
import SiteNavigation from "@/components/SiteNavigation";
import "@fontsource-variable/inter";

export default function TestingServiceDetailPage() {
  const { serviceId } = useParams<{ serviceId: string }>();
  const [catalog, setCatalog] = useState<LiveTestingService[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    adminTestingRequest<{ catalog: { services: LiveTestingService[] } }>("/api/testing-booking")
      .then(({ catalog: loaded }) => { if (active) setCatalog(loaded.services); })
      .catch((reason) => { if (active) setError(reason.message); });
    return () => { active = false; };
  }, []);

  const catalogEntry = catalog?.find((item) => item.id === serviceId);
  const service = useMemo(() => catalogEntry ? serviceFromCatalog(catalogEntry) : null, [catalogEntry]);
  const category = catalogEntry ? (liveServiceCategory(catalogEntry) === "paint" ? "Paint Enhancement & Correction" : "Detailing & Cleaning") : "Services";

  return (
    <div className="min-h-screen bg-[#0d0d0d] font-[family-name:'Inter_Variable',Arial,sans-serif] text-white">
      <Helmet>
        <title>{service ? `${service.title} | Prime Detailing` : "Service Details | Prime Detailing"}</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <SiteNavigation />
      <main className="mx-auto w-[min(1500px,90%)] pb-16 sm:pb-24">
        <div className="py-5 sm:py-7">
          <Link to="/testing-services" className="inline-flex min-h-11 items-center gap-2 text-sm text-[#aaa] hover:text-white">
            <ArrowLeft aria-hidden="true" className="size-4" /> All services
          </Link>
        </div>

        {!catalog && !error && <p role="status" className="py-8 text-[#aaa]">Loading service details…</p>}
        {error && <p role="alert" className="py-8 text-red-400">{error}</p>}
        {catalog && !service && !error && <div className="py-8">
          <h1 className="text-3xl font-semibold">Service not found</h1>
          <p className="mt-3 text-[#aaa]">This service may have been removed from the catalogue.</p>
          <Link to="/testing-services" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md bg-white px-5 text-sm font-bold text-black">
            Browse services <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </div>}

        {service && (
          <>
            <section className="grid items-center gap-7 border-b border-[#333] pb-10 sm:gap-10 sm:pb-14 md:grid-cols-2 md:gap-12 md:pb-20">
              <div className="relative order-1 aspect-[4/3] overflow-hidden rounded-lg border border-[#303030] bg-[#181818]">
                <img src={service.image} alt="" className="absolute inset-0 size-full object-cover" fetchPriority="high" />
              </div>
              <div className="order-2 min-w-0 md:py-5">
                <p className="font-mono text-xs uppercase tracking-[.16em] text-[#999]">{category}</p>
                <h1 className="mt-3 text-balance text-[clamp(2.5rem,8vw,4.5rem)] font-semibold leading-[1.05]">{service.title}</h1>
                <p className="mt-5 max-w-2xl text-base leading-relaxed text-[#aaa] sm:text-lg">{service.description}</p>
                <div className="mt-6 flex flex-wrap gap-x-7 gap-y-3">
                  {service.price && <div>
                    <p className="text-xs uppercase tracking-wider text-[#999]">{service.priceFrom ? "Starting price" : "Price"}</p>
                    <p className="mt-1 text-2xl font-semibold">{service.price}</p>
                  </div>}
                  {service.duration && <div>
                    <p className="text-xs uppercase tracking-wider text-[#999]">Estimated duration</p>
                    <p className="mt-1 text-2xl font-semibold">{service.duration}</p>
                  </div>}
                </div>
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link
                    to={service.action.to}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    Reserve appointment slot <ArrowRight aria-hidden="true" className="size-4" />
                  </Link>
                  {!!service.included.length && <a
                    href="#packages"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md border border-[#444] px-5 text-sm font-semibold text-white hover:bg-white/[.05]"
                  >
                    View package details <ArrowDown aria-hidden="true" className="size-4" />
                  </a>}
                </div>
              </div>
            </section>

            {!!service.included.length && <section id="packages" className="scroll-mt-5 py-10 sm:py-14">
              <div className="max-w-3xl">
                <p className="font-mono text-xs uppercase tracking-[.16em] text-[#999]">Service information</p>
                <h2 className="mt-3 text-balance text-3xl font-semibold sm:text-5xl">Package details</h2>
                <p className="mt-4 text-sm leading-relaxed text-[#aaa] sm:text-base">
                  Review the work included with this service before booking.
                </p>
              </div>
              <div className="mt-7 grid gap-4 md:grid-cols-2">
                {service.included.map(({ title, items }, index) => (
                  <article key={`${index}-${title}`} className="rounded-lg border border-[#303030] bg-[#151616] p-5 sm:p-6">
                    <h3 className="border-b border-[#303030] pb-3 text-base font-semibold uppercase tracking-wide sm:text-lg">{title}</h3>
                    <ul className="mt-4 space-y-3 text-sm leading-relaxed text-[#bbb] sm:text-base">
                      {items.map((item, itemIndex) => (
                        <li key={`${itemIndex}-${item}`} className="flex items-start gap-3">
                          <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-sky-400" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
              <div className="mt-7 flex flex-col gap-4 rounded-lg border border-[#303030] bg-[#151616] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
                <div>
                  <h3 className="font-semibold">Ready to book this service?</h3>
                  <p className="mt-1 text-sm text-[#aaa]">Choose an appointment time and tell us about your vehicle.</p>
                </div>
                <Link to={service.action.to} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-md bg-white px-5 text-sm font-bold text-black hover:bg-neutral-200">
                  Reserve appointment slot <ArrowRight aria-hidden="true" className="size-4" />
                </Link>
              </div>
            </section>}
          </>
        )}
      </main>
    </div>
  );
}

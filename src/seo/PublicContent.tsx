import { Link } from "react-router-dom";
import { usePublicLanguage } from "./usePublicLanguage";
import Footer from "@/components/Footer";
import { emailLink } from "@/lib/contact";
import { business, publicPages, servicePages } from "./pages";

export function ServiceLinks({ exclude }: { exclude?: string } = {}) {
  const lang = usePublicLanguage();
  return <section className="mx-auto max-w-6xl px-5 py-10" aria-label={lang === "el" ? "Υπηρεσίες περιποίησης" : "Detailing services"}>
    <h2 className="mb-5 text-2xl font-semibold">{lang === "el" ? "Υπηρεσίες περιποίησης" : "Explore our detailing services"}</h2>
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {servicePages.filter(({ path }) => path !== exclude).map((service) => <li key={service.path}>
        <Link className="block rounded-lg border border-border px-4 py-3 hover:border-secondary" to={service.path}>{service[lang][0]}</Link>
      </li>)}
    </ul>
  </section>;
}

const alt = {
  "interior-detailing": { en: "A detailer cleaning the center console of a car", el: "Καθαρισμός της κεντρικής κονσόλας αυτοκινήτου" },
  "exterior-detailing": { en: "Exterior of a car during a detailing wash", el: "Εξωτερικό αυτοκινήτου κατά το πλύσιμο detailing" },
  "paint-correction": { en: "Machine polishing a red car panel", el: "Γυάλισμα κόκκινης επιφάνειας αυτοκινήτου με αλοιφαδόρο" },
  "ceramic-coating": { en: "A detailer applying protection to the bonnet of a red car", el: "Εφαρμογή προστασίας στο καπό κόκκινου αυτοκινήτου" },
} as const;

export function ServiceLanding({ path }: { path: string }) {
  const lang = usePublicLanguage();
  const service = servicePages.find((item) => item.path === path)!;
  const [title, description] = service[lang];
  const image = service.image as keyof typeof alt;
  return <>
    <main>
      <article className="mx-auto max-w-6xl px-5 py-10 md:py-16">
        <nav className="mb-8 text-sm text-muted-foreground" aria-label={lang === "el" ? "Διαδρομή σελίδας" : "Breadcrumb"}>
          <Link to="/">{lang === "el" ? "Αρχική" : "Home"}</Link> / <Link to="/services">{lang === "el" ? "Υπηρεσίες" : "Services"}</Link>
        </nav>
        <div className="grid items-center gap-8 md:grid-cols-2">
          <div>
            <h1 className="text-4xl font-semibold tracking-tight md:text-5xl">{title}</h1>
            <p className="mt-5 text-lg leading-relaxed text-muted-foreground">{description}</p>
            <Link className="mt-7 inline-flex rounded-md bg-secondary px-5 py-3 font-semibold" to={service.enquiry ? "/paint-correction-booking" : "/booking"}>
              {service.enquiry ? (lang === "el" ? "Ζητήστε αξιολόγηση" : "Request an assessment") : (lang === "el" ? "Κλείστε ραντεβού" : "Book an appointment")}
            </Link>
          </div>
          <img alt={alt[image][lang]} src={"/detailing/" + image + "-640.webp"}
            srcSet={`/detailing/${image}-640.webp 640w, /detailing/${image}-960.webp 960w`}
            sizes="(min-width: 768px) 50vw, 95vw" width={960} height={640}
            {...{ fetchpriority: "high" }} className="aspect-[3/2] w-full rounded-xl object-cover" />
        </div>
        <section className="mt-10 max-w-3xl space-y-4 leading-relaxed text-muted-foreground">
          <h2 className="text-2xl font-semibold text-foreground">{lang === "el" ? "Τι να περιμένετε" : "What to expect"}</h2>
          {service.details[lang].map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          {path === "/signature-packages" && <p><Link className="underline" to="/full-detail">Full Detail</Link> · <Link className="underline" to="/ultimate-detail">Ultimate Detail</Link></p>}
        </section>
      </article>
      <ServiceLinks exclude={path} />
    </main>
    <Footer />
  </>;
}

export function ContactPage() {
  const lang = usePublicLanguage();
  return <><main className="mx-auto min-h-[65vh] max-w-4xl space-y-6 px-5 py-14">
    <h1 className="text-4xl font-semibold">{publicPages["/contact"][lang][0]}</h1>
    <p>{publicPages["/contact"][lang][1]}</p>
    <address className="flex flex-col items-start gap-4 not-italic">
      <a className="underline" href={business.maps}>{business.address[lang]}</a>
      <a className="underline" href={"tel:" + business.phone}>{business.phoneLabel}</a>
      <a className="underline" href={business.whatsapp}>WhatsApp</a>
      <a className="underline" href={emailLink("Prime Detailing")}>{lang === "el" ? "Στείλτε email" : "Email the studio"}</a>
    </address>
    <Link className="inline-flex rounded-md bg-secondary px-5 py-3" to="/booking">{lang === "el" ? "Κλείστε ραντεβού" : "Book an appointment"}</Link>
  </main><Footer /></>;
}

export function PageIntro({ path }: { path: string }) {
  const lang = usePublicLanguage();
  const [title, description] = publicPages[path][lang];
  return <header className="mx-auto max-w-6xl px-5 pb-4 pt-12">
    <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
    <p className="mt-3 max-w-2xl text-muted-foreground">{description}</p>
  </header>;
}

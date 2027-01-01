export const SITE = "https://prime-detailing-cholargos.com";
export type Language = "el" | "en";
type Copy = [title: string, description: string];
type Page = Record<Language, Copy> & { service?: boolean; transactional?: boolean };

export const pages: Record<string, Page> = {
  "/": {
    el: ["Detailing αυτοκινήτου στον Χολαργό", "Περιποίηση αυτοκινήτου στον Χολαργό, Αθήνα. Δείτε τις υπηρεσίες καθαρισμού, γυαλίσματος και κεραμικής προστασίας του Prime Detailing."],
    en: ["Premium Car Detailing in Cholargos, Athens", "Explore interior and exterior detailing, machine polishing and ceramic paint protection at Prime Detailing in Cholargos, Athens."],
  },
  "/services": {
    el: ["Γυάλισμα, διόρθωση βαφής και κεραμική επίστρωση", "Συγκρίνετε υπηρεσίες detailing, γυαλίσματος, διόρθωσης βαφής και κεραμικής επίστρωσης αυτοκινήτου στον Χολαργό."],
    en: ["Paint Correction & Ceramic Coating in Athens", "Compare paint enhancement, multi-stage paint correction, ceramic protection and detailing options at our Cholargos studio."],
  },
  "/gallery": {
    el: ["Φωτογραφίες έργων detailing στον Χολαργό", "Δείτε φωτογραφίες οχημάτων από τη συλλογή έργων του Prime Detailing στον Χολαργό, Αθήνα."],
    en: ["Car Detailing Portfolio", "Browse photos of vehicles featured in the Prime Detailing project gallery in Cholargos, Athens."],
  },
  "/full-detail": {
    service: true,
    el: ["Βιολογικός καθαρισμός και πλήρες detailing", "Δείτε τι περιλαμβάνει η πλήρης εσωτερική και εξωτερική περιποίηση αυτοκινήτου του Prime Detailing στον Χολαργό."],
    en: ["Interior & Exterior Car Detailing in Athens", "See the cabin cleaning, exterior wash and finish care included in the Full Detail service at our Cholargos studio."],
  },
  "/ultimate-detail": {
    service: true,
    el: ["Ultimate Detail στον Χολαργό", "Δείτε τις εργασίες περιποίησης καμπίνας και εξωτερικού του Ultimate Detail στο Prime Detailing."],
    en: ["Ultimate Detail in Cholargos", "Explore the interior and exterior care included in the Ultimate Detail package at Prime Detailing in Cholargos."],
  },
  "/maintenance-wash": {
    service: true,
    el: ["Πλύσιμο συντήρησης αυτοκινήτου στον Χολαργό", "Δείτε τι περιλαμβάνει το πλύσιμο συντήρησης του Prime Detailing για την τακτική φροντίδα του αυτοκινήτου σας."],
    en: ["Maintenance Hand Wash in Cholargos", "See what the Prime Detailing maintenance wash includes for regular care of your vehicle in Cholargos."],
  },
  "/booking": {
    transactional: true,
    el: ["Ραντεβού περιποίησης αυτοκινήτου", "Ζητήστε ραντεβού περιποίησης στο Prime Detailing στον Χολαργό."],
    en: ["Book a Detailing Appointment", "Request a detailing appointment with Prime Detailing in Cholargos."],
  },
  "/paint-correction-booking": {
    transactional: true,
    el: ["Αίτημα διόρθωσης βαφής", "Επικοινωνήστε με το Prime Detailing για αξιολόγηση της βαφής του αυτοκινήτου σας."],
    en: ["Request a Paint Correction Quote", "Tell Prime Detailing about your vehicle to request a paint correction assessment."],
  },
};

export const privatePaths = ["/admin", "/testing-admin", "/testing-home-page", "/testing-services", "/testing-booking", "/testing-collection", "/old-booking-test"];
export const publicPaths = Object.keys(pages);
export const indexablePaths = publicPaths.filter(path => !pages[path].transactional);
export const localeUrl = (path: string, lang: Language) => SITE + path + "?lng=" + lang;

const businessId = SITE + "/#studio";
const image = SITE + "/og-default.webp";
const organization = {
  "@type": "AutomotiveBusiness", "@id": businessId, name: "Prime Detailing", url: SITE + "/",
  logo: { "@type": "ImageObject", url: SITE + "/favicon-512x512.png" },
  image, telephone: "+306939949788",
  address: {
    "@type": "PostalAddress", streetAddress: "Αετιδέων 46", addressLocality: "Χολαργός",
    addressRegion: "Αττική", postalCode: "15561", addressCountry: "GR",
  },
  areaServed: ["Cholargos", "Athens"],
  sameAs: ["https://www.instagram.com/primedetailing.ath/"],
};

export function metadata(path: string, lang: Language, preview = false) {
  const page = Object.prototype.hasOwnProperty.call(pages, path) ? pages[path] : undefined;
  const title = page ? page[lang][0] + " | Prime Detailing" : path === "/404" ? "404 | Prime Detailing" : "Prime Detailing";
  const robots = preview || !page ? "noindex,nofollow" : page.transactional ? "noindex,follow" : "index,follow,max-image-preview:large";
  if (!page || page.transactional) return { title, robots, description: page?.[lang][1] };

  const canonical = localeUrl(path, lang);
  const websiteId = SITE + "/#website";
  const description = page[lang][1];
  const graph: object[] = [organization,
    { "@type": "WebSite", "@id": websiteId, url: SITE + "/", name: "Prime Detailing", inLanguage: ["el", "en"], publisher: { "@id": businessId } },
    { "@type": "WebPage", "@id": canonical + "#page", url: canonical, name: title, description, inLanguage: lang, isPartOf: { "@id": websiteId },
      ...(page.service ? { mainEntity: { "@id": canonical + "#service" } } : {}) },
  ];
  if (page.service) graph.push({
    "@type": "Service", "@id": canonical + "#service", name: page[lang][0], description, url: canonical,
    provider: { "@id": businessId }, areaServed: ["Cholargos", "Athens"],
  });
  return { title, robots, description, canonical, image, jsonLd: { "@context": "https://schema.org", "@graph": graph } };
}

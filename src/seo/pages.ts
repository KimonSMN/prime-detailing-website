export const SITE = "https://prime-detailing-cholargos.com";
export const business = {
  name: "Prime Detailing",
  phone: "+306939949788",
  phoneLabel: "+30 693 994 9788",
  instagram: "https://www.instagram.com/primedetailing.ath/",
  whatsapp: "https://wa.me/306939949788",
  maps: "https://maps.app.goo.gl/spdExjQ9h5NxUgze8",
  address: { en: "46 Aetideon, Cholargos 15561", el: "Αετιδέων 46, Χολαργός 15561" },
};
export type Language = "en" | "el";
type Text = [title: string, description: string];
type Service = { path: string; image: string; en: Text; el: Text; details: Record<Language, string[]>; enquiry?: boolean };

export const servicePages: Service[] = [
  {
    path: "/auto-detailing", image: "exterior-detailing", en: ["Interior & Exterior Auto Detailing in Athens", "Interior and exterior detailing for everyday, sports and luxury cars at Prime Detailing in Cholargos."],
    el: ["Detailing αυτοκινήτου στον Χολαργό, Αθήνα", "Εσωτερική και εξωτερική περιποίηση για καθημερινά, σπορ και πολυτελή αυτοκίνητα στο Prime Detailing."],
    details: {
      en: ["Choose exterior care, a deep interior clean or a full detail based on the vehicle’s condition.", "A combined detail covers the cabin and exterior. Paint correction and coatings are separate treatments for specific needs."],
      el: ["Επιλέξτε εξωτερική περιποίηση, βαθύ καθαρισμό καμπίνας ή ολοκληρωμένο detailing ανάλογα με την κατάσταση του οχήματος.", "Η ολοκληρωμένη περιποίηση καλύπτει καμπίνα και εξωτερικό. Η διόρθωση βαφής και οι κεραμικές επιστρώσεις είναι ξεχωριστές εργασίες."],
    },
  },
  {
    path: "/interior-detailing", image: "interior-detailing", en: ["Interior Car Detailing in Athens", "Deep cleaning for vehicle interiors in Cholargos, including carpets, seats, mats and suitable leather surfaces."],
    el: ["Βιολογικός καθαρισμός αυτοκινήτου στην Αθήνα", "Βαθύς καθαρισμός καμπίνας στον Χολαργό, με φροντίδα για μοκέτες, καθίσματα, πατάκια και δέρμα."],
    details: {
      en: ["We clean hard surfaces, crevices, storage areas and interior glass. Carpets and the boot are vacuumed, and suitable upholstery and mats can be cleaned by extraction.", "Can leather be treated? Suitable leather can be cleaned and conditioned after inspecting its finish and condition."],
      el: ["Καθαρίζουμε σκληρές επιφάνειες, εσοχές, αποθηκευτικούς χώρους και εσωτερικά τζάμια. Σκουπίζουμε μοκέτες και πορτμπαγκάζ και χρησιμοποιούμε εκχύλιση σε κατάλληλα υφάσματα και πατάκια.", "Καθαρίζεται το δέρμα; Το κατάλληλο δέρμα καθαρίζεται και ενυδατώνεται αφού ελεγχθεί η κατάστασή του."],
    },
  },
  {
    path: "/exterior-detailing", image: "exterior-detailing", en: ["Exterior Car Detailing in Athens", "Careful exterior detailing in Cholargos with a safe hand wash, wheel cleaning and paint protection options."],
    el: ["Εξωτερική περιποίηση αυτοκινήτου στην Αθήνα", "Προσεκτική εξωτερική φροντίδα στον Χολαργό με ασφαλές πλύσιμο στο χέρι, καθαρισμό ζαντών και επιλογές προστασίας."],
    details: {
      en: ["Exterior care starts with pre-wash, hand washing, and attention to wheels, glass and door openings.", "Depending on the finish, we can remove embedded contaminants and apply a paint sealant. For scratches and swirls, see paint correction."],
      el: ["Η εξωτερική φροντίδα ξεκινά με πρόπλυση, πλύσιμο στο χέρι και καθαρισμό ζαντών, τζαμιών και ανοιγμάτων θυρών.", "Ανάλογα με τη βαφή, μπορούμε να αφαιρέσουμε επικαθήσεις και να εφαρμόσουμε προστατευτικό σφραγιστικό. Για γρατζουνιές και αράχνες, δείτε τη διόρθωση βαφής."],
    },
  },
  {
    path: "/paint-correction", image: "paint-correction", en: ["Paint Correction & Car Polishing in Athens", "Paint inspection and machine polishing in Cholargos for swirl marks, light scratches and loss of gloss."],
    el: ["Διόρθωση βαφής και γυάλισμα αυτοκινήτου στην Αθήνα", "Έλεγχος βαφής και γυάλισμα στον Χολαργό για αράχνες, ελαφριές γρατζουνιές και απώλεια γυαλάδας."],
    details: {
      en: ["We inspect the paint, assess its thickness and use a test spot to choose an appropriate polishing process.", "A gloss enhancement, single-stage correction or multiple polishing stages may suit different finishes. Deep defects are assessed individually to protect the clear coat."],
      el: ["Ελέγχουμε τη βαφή και το πάχος της, και κάνουμε δοκιμή σε μικρή επιφάνεια για να επιλέξουμε τη διαδικασία γυαλίσματος.", "Η ενίσχυση γυαλάδας ή η διόρθωση ενός ή περισσότερων σταδίων προσαρμόζεται στη βαφή. Οι βαθιές ατέλειες αξιολογούνται ξεχωριστά για την προστασία του βερνικιού."],
    }, enquiry: true,
  },
  {
    path: "/ceramic-coatings", image: "ceramic-coating", en: ["Ceramic Coating for Cars in Athens", "Ceramic paint protection in Cholargos. Discuss preparation, coating options and maintenance for your vehicle."],
    el: ["Κεραμική επίστρωση αυτοκινήτου στην Αθήνα", "Κεραμική προστασία βαφής στον Χολαργό, με αξιολόγηση της προετοιμασίας, της επίστρωσης και της συντήρησης."],
    details: {
      en: ["A coating helps repel water and makes routine cleaning easier. The paint condition determines what preparation is needed before application.", "Durability depends on the coating, vehicle use and maintenance. Ask about available protection for exterior glass, trim or wheels."],
      el: ["Η επίστρωση απωθεί το νερό και διευκολύνει τον τακτικό καθαρισμό. Η κατάσταση της βαφής καθορίζει την προετοιμασία πριν από την εφαρμογή.", "Η διάρκεια εξαρτάται από την επίστρωση, τη χρήση και τη συντήρηση. Ρωτήστε για επιλογές προστασίας εξωτερικών τζαμιών, πλαστικών ή ζαντών."],
    }, enquiry: true,
  },
  {
    path: "/new-car-treatment", image: "ceramic-coating", en: ["New Car Detailing & Protection in Athens", "Plan paint preparation and protection for a newly delivered car with Prime Detailing in Cholargos."],
    el: ["Περιποίηση και προστασία νέου αυτοκινήτου στην Αθήνα", "Σχεδιάστε την προετοιμασία βαφής και την προστασία του καινούργιου αυτοκινήτου σας στον Χολαργό."],
    details: {
      en: ["Start with an inspection of the finish. Delivery marks and surface contamination can be assessed before choosing a treatment.", "Ask about paint preparation, ceramic protection and glass protection. We agree the work and timing after seeing the vehicle."],
      el: ["Ξεκινάμε με έλεγχο της βαφής. Σημάδια παράδοσης και επιφανειακοί ρύποι αξιολογούνται πριν επιλεγεί εργασία.", "Ρωτήστε για προετοιμασία βαφής, κεραμική προστασία και προστασία τζαμιών. Το πλάνο και ο χρόνος συμφωνούνται μετά τον έλεγχο του οχήματος."],
    }, enquiry: true,
  },
  {
    path: "/signature-packages", image: "exterior-detailing", en: ["Complete Detailing Packages in Athens", "Compare full interior and exterior detailing with Ultimate Detail, or enquire about a tailored treatment in Cholargos."],
    el: ["Πακέτα ολοκληρωμένου detailing στην Αθήνα", "Συγκρίνετε την πλήρη εσωτερική και εξωτερική περιποίηση με το Ultimate Detail ή ζητήστε εξατομικευμένο πλάνο."],
    details: {
      en: ["Full Detail combines a deep cabin clean with exterior care. Ultimate Detail has its own inclusions, listed on the service page.", "If you need correction or ceramic protection alongside a full detail, contact us to agree a treatment plan after inspection."],
      el: ["Το Full Detail συνδυάζει βαθύ καθαρισμό καμπίνας με εξωτερική φροντίδα. Οι παροχές του Ultimate Detail αναφέρονται στη σελίδα της υπηρεσίας.", "Για διόρθωση βαφής ή κεραμική προστασία μαζί με ολοκληρωμένο detailing, επικοινωνήστε μαζί μας για πλάνο μετά τον έλεγχο."],
    }, enquiry: true,
  },
];

export const publicPages: Record<string, Record<Language, Text>> = {
  "/": { en: ["Car Detailing in Cholargos, Athens", "Prime Detailing offers interior and exterior car detailing, paint correction and ceramic coatings in Cholargos, Athens."], el: ["Detailing αυτοκινήτου στον Χολαργό", "Εσωτερικός και εξωτερικός καθαρισμός, γυάλισμα, διόρθωση βαφής και κεραμική επίστρωση στο Prime Detailing στον Χολαργό."] },
  "/services": { en: ["Car Detailing Services in Athens", "Explore detailing, paint polishing and ceramic protection at Prime Detailing. Compare service options and book in Cholargos."], el: ["Υπηρεσίες detailing αυτοκινήτου στην Αθήνα", "Δείτε επιλογές περιποίησης, γυαλίσματος και κεραμικής προστασίας στο Prime Detailing και κλείστε ραντεβού στον Χολαργό."] },
  "/booking": { en: ["Book Car Detailing in Cholargos", "Choose your detailing service and request an available appointment with Prime Detailing in Cholargos."], el: ["Κλείστε ραντεβού detailing στον Χολαργό", "Επιλέξτε υπηρεσία περιποίησης και ζητήστε διαθέσιμο ραντεβού στο Prime Detailing στον Χολαργό."] },
  "/gallery": { en: ["Car Detailing Portfolio", "Browse vehicle projects photographed by Prime Detailing in Cholargos, Athens."], el: ["Έργα περιποίησης αυτοκινήτων", "Δείτε φωτογραφίες οχημάτων από τις εργασίες του Prime Detailing στον Χολαργό."] },
  "/contact": { en: ["Contact Prime Detailing in Cholargos", "Find Prime Detailing at 46 Aetideon, Cholargos, or contact the studio about detailing and appointments."], el: ["Επικοινωνία με το Prime Detailing στον Χολαργό", "Βρείτε το Prime Detailing στην Αετιδέων 46 ή επικοινωνήστε για υπηρεσίες detailing και ραντεβού."] },
  "/paint-correction-booking": { en: ["Request a Paint Correction Quote", "Tell Prime Detailing about your vehicle to enquire about paint correction or ceramic coating in Cholargos."], el: ["Ζητήστε προσφορά διόρθωσης βαφής", "Περιγράψτε το όχημά σας για αξιολόγηση διόρθωσης βαφής ή κεραμικής επίστρωσης στον Χολαργό."] },
  "/full-detail": { en: ["Full Interior & Exterior Detail", "Combine deep interior cleaning with an exterior hand wash and protection at Prime Detailing in Cholargos."], el: ["Πλήρες εσωτερικό και εξωτερικό detailing", "Συνδυάστε βαθύ καθαρισμό καμπίνας με εξωτερικό πλύσιμο στο χέρι και προστασία στον Χολαργό."] },
  "/ultimate-detail": { en: ["Ultimate Detail in Athens", "See the interior and exterior work included in Ultimate Detail at Prime Detailing in Cholargos."], el: ["Ultimate Detail στον Χολαργό", "Δείτε τις εργασίες εσωτερικής και εξωτερικής φροντίδας που περιλαμβάνονται στο Ultimate Detail."] },
  "/maintenance-wash": { en: ["Maintenance Hand Wash in Cholargos", "Keep a previously detailed car clean with Prime Detailing’s maintenance wash in Cholargos."], el: ["Πλύσιμο συντήρησης στον Χολαργό", "Διατηρήστε καθαρό το ήδη περιποιημένο αυτοκίνητό σας με πλύσιμο συντήρησης στο Prime Detailing."] },
  ...Object.fromEntries(servicePages.map(({ path, en, el }) => [path, { en, el }])),
};

export const privatePages = ["/admin", "/testing-admin", "/testing-home-page", "/testing-services", "/testing-booking", "/testing-collection"];

export function localizedPath(path: string, lang: Language) {
  return lang === "en" ? (path === "/" ? "/en" : "/en" + path) : path;
}

export function metadata(path: string, lang: Language) {
  const page = Object.prototype.hasOwnProperty.call(publicPages, path) ? publicPages[path][lang] : undefined;
  const canonical = page ? SITE + localizedPath(path, lang) : undefined;
  const service = servicePages.find((item) => item.path === path);
  const title = page ? page[0] + " | Prime Detailing" : "Prime Detailing";
  const image = SITE + "/og-default.webp";
  const graph: object[] = [];
  if (page) {
    graph.push({ "@type": "AutomotiveBusiness", "@id": SITE + "/#business", name: business.name,
      url: SITE + "/", telephone: business.phone, image, hasMap: business.maps, sameAs: [business.instagram],
      address: { "@type": "PostalAddress", streetAddress: lang === "el" ? "Αετιδέων 46" : "46 Aetideon",
        addressLocality: lang === "el" ? "Χολαργός" : "Cholargos", addressRegion: "Attica", postalCode: "15561", addressCountry: "GR" } });
    if (path === "/") graph.push({ "@type": "WebSite", "@id": SITE + "/#website", name: business.name, url: SITE + "/", publisher: { "@id": SITE + "/#business" }, inLanguage: ["el", "en"] });
    if (service) graph.push({ "@type": "Service", name: page[0], description: page[1], url: canonical,
      provider: { "@id": SITE + "/#business" }, areaServed: ["Cholargos", "Athens"], image: SITE + "/detailing/" + service.image + "-960.webp" });
    if (path === "/services") graph.push({ "@type": "OfferCatalog", name: page[0], itemListElement: servicePages.filter((item) => !["/signature-packages", "/new-car-treatment", "/auto-detailing"].includes(item.path))
      .map((item) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: item[lang][0], url: SITE + localizedPath(item.path, lang) } })) });
    if (path !== "/") {
      const trail = [{ name: lang === "el" ? "Αρχική" : "Home", item: SITE + localizedPath("/", lang) }];
      if (service || ["/full-detail", "/ultimate-detail", "/maintenance-wash"].includes(path)) trail.push({ name: lang === "el" ? "Υπηρεσίες" : "Services", item: SITE + localizedPath("/services", lang) });
      graph.push({ "@type": "BreadcrumbList", itemListElement: [...trail, { name: page[0], item: canonical! }]
        .map((crumb, index) => ({ "@type": "ListItem", position: index + 1, ...crumb })) });
    }
  }
  return { title, description: page?.[1], canonical, image, locale: lang === "el" ? "el_GR" : "en_GB",
    robots: page ? "index,follow,max-image-preview:large" : "noindex,nofollow", jsonLd: graph.length ? { "@context": "https://schema.org", "@graph": graph } : undefined };
}

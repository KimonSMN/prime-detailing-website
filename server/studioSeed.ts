// Initial data for the protected testing workspace. Never overwrite CRM edits on deployment.
import { studioSchema, type Category, type Treatment } from "../src/lib/studioCatalog";

type Pair = [string, string];
const categories: Category[] = [];
const items: Treatment[] = [];
function category(id: string, name: string, nameEl: string, image: string, description: string, descriptionEl: string) {
  categories.push({
    id,
    name,
    nameEl,
    image,
    description,
    descriptionEl,
    order: categories.length + 1,
    active: true,
    featured: id === "signature",
  });
}
category(
  "auto",
  "Auto Detailing",
  "Περιποίηση αυτοκινήτου",
  "full",
  "From a thorough wash to deep cleaning of the cabin, wheels and bodywork.",
  "Από σχολαστικό πλύσιμο μέχρι βαθύ καθαρισμό καμπίνας, τροχών και αμαξώματος.",
);
category(
  "correction",
  "Paint Correction",
  "Διόρθωση βαφής",
  "paint",
  "Choose the level of polishing that suits your paint after inspection.",
  "Επιλέγουμε το κατάλληλο επίπεδο γυαλίσματος μετά από έλεγχο της βαφής.",
);
category(
  "ceramic",
  "Ceramic Coatings",
  "Κεραμικές επιστρώσεις",
  "ceramic",
  "Protect the paint or individual surfaces. Paint coating prices exclude preparation and correction. Durability depends on the product, vehicle use and proper maintenance.",
  "Προστασία βαφής ή επιμέρους επιφανειών. Οι τιμές επίστρωσης βαφής δεν περιλαμβάνουν προετοιμασία ή διόρθωση. Η διάρκεια εξαρτάται από το προϊόν, τη χρήση και τη σωστή συντήρηση.",
);
category(
  "signature",
  "Signature Packages",
  "Πακέτα Signature",
  "hero",
  "Our flagship treatments pair paint correction with ceramic protection, from new cars to bespoke restorations.",
  "Τα κορυφαία μας πακέτα συνδυάζουν διόρθωση βαφής και κεραμική προστασία, από καινούργια οχήματα μέχρι εξατομικευμένες αποκαταστάσεις.",
);
function add(
  category: string,
  id: string,
  name: string,
  nameEl: string,
  price: number | [number, number, number],
  description: Pair,
  lines: Pair[],
  extra: Partial<Treatment>,
) {
  const parent = categories.find((c) => c.id === category)!;
  items.push({
    surface: false,
    category,
    id,
    name,
    nameEl,
    description: description[0],
    descriptionEl: description[1],
    included: lines.map((l) => l[0]).join("\n"),
    includedEl: lines.map((l) => l[1]).join("\n"),
    image: parent.image,
    order: items.length + 1,
    active: true,
    featured: parent.featured,
    sizes: Array.isArray(price) ? price : null,
    price: Array.isArray(price) ? null : price,
    mode: "quote",
    minutes: null,
    labour: "",
    days: "",
    years: "",
    upgrades: [],
    group: "",
    covers: [],
    ...extra,
  });
}

const glass = ["windscreen", "glass"];
const leather = ["front-leather", "leather", "fabric"];
const exterior = [...glass, "trim", "wheel-faces", "wheels", "arches", "calipers"];
const wheels: Pair = ["Deep cleaning of wheel faces and barrels", "Βαθύς καθαρισμός προσόψεων και εσωτερικού ζαντών"];
const wash: Pair[] = [
  ["Alkaline pre-wash", "Αλκαλική πρόπλυση"],
  ["Safe contact wash with pH-neutral shampoo", "Ασφαλές πλύσιμο με σαμπουάν ουδέτερου pH"],
];
const iron: Pair = ["Chemical decontamination with iron remover", "Χημική απομάκρυνση μεταλλικών ρύπων"];
const glassClean: Pair = ["Exterior glass cleaning", "Εξωτερικός καθαρισμός τζαμιών"];
const dressing: Pair = ["Exterior trim and tyre dressing", "Περιποίηση εξωτερικών πλαστικών και ελαστικών"];
const cabin: Pair[] = [
  ["Detailed cleaning of hard surfaces and crevices", "Σχολαστικός καθαρισμός σκληρών επιφανειών και εσοχών"],
  ["Deep carpet and boot vacuuming", "Βαθύ σκούπισμα μοκέτας και χώρου αποσκευών"],
];
const inside: Pair[] = [
  ["Interior glass cleaning", "Εσωτερικός καθαρισμός τζαμιών"],
  ["UV protection of suitable plastic surfaces", "Προστασία κατά της UV ακτινοβολίας σε κατάλληλα πλαστικά"],
];
add(
  "auto",
  "signature-detail",
  "Signature Detail",
  "Signature Detail",
  [130, 150, 170],
  [
    "A full wash, cabin detail and three months of paint protection.",
    "Ολοκληρωμένο πλύσιμο, φροντίδα καμπίνας και τρίμηνη προστασία βαφής.",
  ],
  [
    ["# Exterior", "# Εξωτερικό"],
    wheels,
    ["Cleaning of wheel arches", "Καθαρισμός θόλων"],
    ...wash,
    iron,
    ["Surface cleaning of door jambs", "Επιφανειακός καθαρισμός πλαισίων θυρών"],
    glassClean,
    ["Three-month paint protection sealant", "Σφραγιστικό βαφής τριών μηνών"],
    dressing,
    ["# Interior", "# Εσωτερικό"],
    ...cabin,
    ["Deep mat extraction", "Βαθύς καθαρισμός πατακιών με αναρρόφηση"],
    ...inside,
    ["Leather conditioning where appropriate", "Ενυδάτωση δέρματος όπου ενδείκνυται"],
  ],
  { labour: "3", upgrades: [...glass, "trim", ...leather], image: "wash" },
);
add(
  "auto",
  "exterior-premium",
  "Exterior Premium Detail",
  "Premium εξωτερική περιποίηση",
  [200, 230, 260],
  [
    "Wheels off, paint decontaminated and sealed for six months.",
    "Αφαίρεση τροχών, απορρύπανση βαφής και προστασία έξι μηνών.",
  ],
  [
    ["Vehicle lifted on a scissor lift", "Ανύψωση σε ψαλιδωτό ανυψωτικό"],
    ["Wheel removal", "Αφαίρεση τροχών"],
    wheels,
    ["Deep cleaning of wheel arches", "Βαθύς καθαρισμός θόλων"],
    ...wash,
    ["Mineral deposit and water spot treatment where necessary", "Αφαίρεση αλάτων και κηλίδων νερού όπου χρειάζεται"],
    iron,
    ["Tar removal where necessary", "Αφαίρεση πίσσας όπου χρειάζεται"],
    ["Mechanical decontamination with automotive clay where required", "Μηχανική απορρύπανση με πηλό όπου χρειάζεται"],
    ["Deep cleaning of door jambs", "Βαθύς καθαρισμός πλαισίων θυρών"],
    glassClean,
    ["Six-month paint protection sealant", "Σφραγιστικό βαφής έξι μηνών"],
    dressing,
  ],
  { labour: "4–6", upgrades: exterior, image: "hero" },
);
add(
  "auto",
  "interior-premium",
  "Interior Premium Detail",
  "Premium εσωτερική περιποίηση",
  [220, 260, 300],
  [
    "Deep cleaning throughout the cabin. Seat removal is available upon assessment and quotation.",
    "Βαθύς καθαρισμός καμπίνας. Αφαίρεση καθισμάτων κατόπιν αξιολόγησης και προσφοράς.",
  ],
  [
    ...cabin,
    [
      "Deep cleaning and extraction of suitable upholstery, seat belts, carpets and mats",
      "Βαθύς καθαρισμός με αναρρόφηση σε κατάλληλες ταπετσαρίες, ζώνες, μοκέτες και πατάκια",
    ],
    ["Deep cleaning of door hinges and rubber seals", "Βαθύς καθαρισμός μεντεσέδων και λάστιχων θυρών"],
    ["Air vent cleaning", "Καθαρισμός αεραγωγών"],
    ["Storage compartment cleaning", "Καθαρισμός αποθηκευτικών χώρων"],
    ...inside,
    [
      "Deep leather cleaning and conditioning where appropriate",
      "Βαθύς καθαρισμός και ενυδάτωση δέρματος όπου ενδείκνυται",
    ],
  ],
  { labour: "4–8", upgrades: leather },
);
add(
  "auto",
  "complete",
  "Complete Detail",
  "Πλήρης περιποίηση",
  [380, 450, 520],
  [
    "Every step of both premium details in one visit.",
    "Όλα τα στάδια της εσωτερικής και εξωτερικής premium περιποίησης.",
  ],
  [
    ["Everything in Exterior Premium Detail", "Όλη η Premium εξωτερική περιποίηση"],
    ["Everything in Interior Premium Detail", "Όλη η Premium εσωτερική περιποίηση"],
  ],
  { labour: "8–14", upgrades: [...exterior, ...leather] },
);

const surfaces: [string, string, string, number, string?][] = [
  ["windscreen", "Windscreen", "Παρμπρίζ", 60, "glass"],
  ["glass", "All exterior glass", "Όλα τα εξωτερικά τζάμια", 150, "glass"],
  ["wheel-faces", "Wheel faces", "Προσόψεις ζαντών", 80, "wheels"],
  ["wheels", "Wheel faces and barrels", "Προσόψεις και εσωτερικό ζαντών", 200, "wheels"],
  ["calipers", "Brake calipers", "Δαγκάνες φρένων", 60],
  ["arches", "Wheel arches", "Θόλοι τροχών", 100],
  ["trim", "Exterior plastics and trim", "Εξωτερικά πλαστικά και διακοσμητικά", 100],
  ["front-leather", "Front leather seats", "Εμπρός δερμάτινα καθίσματα", 100, "leather"],
  ["leather", "All leather surfaces", "Όλες οι δερμάτινες επιφάνειες", 200, "leather"],
  ["fabric", "Fabric upholstery", "Υφασμάτινες ταπετσαρίες", 100],
  ["roof", "Convertible fabric roof", "Υφασμάτινη οροφή κάμπριο", 120],
  ["engine", "Engine bay plastics", "Πλαστικά χώρου κινητήρα", 80],
  ["gloss-black", "Interior gloss-black surfaces", "Γυαλιστερές μαύρες εσωτερικές επιφάνειες", 50],
  ["jambs", "Door jambs", "Πλαίσια θυρών", 80],
];
const protection = surfaces.map((s) => s[0]);
const polishing: Pair[] = [
  ["Safe exterior wash", "Ασφαλές εξωτερικό πλύσιμο"],
  ["Chemical and mechanical decontamination where necessary", "Χημική και μηχανική απορρύπανση όπου χρειάζεται"],
  ["Paint condition inspection", "Έλεγχος κατάστασης βαφής"],
  ["Paint thickness assessment", "Μέτρηση πάχους βαφής"],
  ["Masking of sensitive surfaces", "Κάλυψη ευαίσθητων επιφανειών"],
  ["Test spot", "Δοκιμή σε μικρή επιφάνεια"],
  ["Machine polishing", "Μηχανικό γυάλισμα"],
  ["Final paint inspection", "Τελικός έλεγχος βαφής"],
  ["Paint protection unless upgraded to ceramic coating", "Προστασία βαφής εκτός αν επιλεγεί κεραμική επίστρωση"],
];
const corrections: [string, string, string, number, string, Pair][] = [
  [
    "gloss",
    "Gloss Enhancement",
    "Ενίσχυση γυαλάδας",
    250,
    "5–7",
    [
      "Fine machine polishing designed to maximise gloss, clarity and colour depth.",
      "Λεπτό μηχανικό γυάλισμα για μέγιστη λάμψη, διαύγεια και βάθος χρώματος.",
    ],
  ],
  [
    "single",
    "Single-Stage Correction",
    "Διόρθωση ενός σταδίου",
    350,
    "8–10",
    [
      "A single polishing stage designed to reduce light scratches, swirl marks and paint imperfections.",
      "Ένα στάδιο γυαλίσματος για μείωση ελαφρών γρατζουνιών, αράχνης και ατελειών της βαφής.",
    ],
  ],
  [
    "two",
    "Two-Stage Correction",
    "Διόρθωση δύο σταδίων",
    600,
    "14–18",
    [
      "A dedicated cutting stage followed by a refining and finishing stage.",
      "Στάδιο κοπής και στη συνέχεια εξευγενισμός και φινίρισμα.",
    ],
  ],
  [
    "three",
    "Three-Stage Correction",
    "Διόρθωση τριών σταδίων",
    900,
    "20–26",
    [
      "Heavy cutting, intermediate refinement and a dedicated finishing stage.",
      "Έντονη κοπή, ενδιάμεση λείανση και ξεχωριστό στάδιο φινιρίσματος.",
    ],
  ],
  [
    "restoration",
    "Dedicated Paint Restoration",
    "Εξειδικευμένη αποκατάσταση βαφής",
    1300,
    "30–45+",
    [
      "A bespoke multi-stage process for the maximum safely attainable finish without compromising the clear coat.",
      "Εξατομικευμένη διόρθωση πολλών σταδίων για το καλύτερο ασφαλές αποτέλεσμα με σεβασμό στο βερνίκι.",
    ],
  ],
];
for (const [id, name, el, price, labour, description] of corrections)
  add("correction", id, name, el, price, description, polishing, {
    labour,
    upgrades: ["essential", "advanced", "elite", ...protection],
  });
for (const [id, name, price, years] of [
  ["essential", "Ceramic Essential", 250, "2"],
  ["advanced", "Ceramic Advanced", 400, "3–4"],
  ["elite", "Ceramic Elite", 700, "5+"],
] as const)
  add(
    "ceramic",
    id,
    name,
    name,
    price,
    [
      "Ceramic protection for the paint. Preparation and correction are priced separately.",
      "Κεραμική προστασία βαφής. Η προετοιμασία και η διόρθωση χρεώνονται ξεχωριστά.",
    ],
    [],
    { years, group: "paint", upgrades: protection },
  );
for (const [id, name, el, price, group] of surfaces)
  add(
    "ceramic",
    id,
    name,
    el,
    price,
    [
      "Additional surface protection, available separately by enquiry.",
      "Πρόσθετη προστασία επιφανειών, διαθέσιμη και ξεχωριστά κατόπιν αιτήματος.",
    ],
    [],
    { surface: true, group: group ?? id },
  );

const allGlass: Pair = ["All exterior glass coating", "Επίστρωση όλων των εξωτερικών τζαμιών"];
const trim: Pair = ["Exterior trim coating", "Επίστρωση εξωτερικών πλαστικών"];
const interior: Pair = ["Interior Premium Detail", "Premium εσωτερική περιποίηση"];
add(
  "signature",
  "new-car",
  "New Car Treatment",
  "Περιποίηση νέου αυτοκινήτου",
  650,
  ["Designed for newly delivered vehicles.", "Σχεδιασμένο για αυτοκίνητα που μόλις παραλάβατε."],
  [
    ["Single-Stage Correction", "Διόρθωση ενός σταδίου"],
    ["Two-year ceramic coating", "Διετής κεραμική επίστρωση"],
    ["Windscreen and side mirror ceramic coating", "Κεραμική επίστρωση παρμπρίζ και πλαϊνών καθρεπτών"],
  ],
  { days: "1–2", covers: ["paint", "glass"] },
);
add(
  "signature",
  "enhancement",
  "Paint Enhancement & Protection",
  "Βελτίωση και προστασία βαφής",
  1250,
  [
    "Two stages of correction with protection for paint, glass and trim.",
    "Διόρθωση δύο σταδίων με προστασία βαφής, τζαμιών και πλαστικών.",
  ],
  [
    ["Two-Stage Correction", "Διόρθωση δύο σταδίων"],
    ["3–4-year ceramic coating", "Κεραμική επίστρωση 3–4 ετών"],
    allGlass,
    trim,
  ],
  { days: "2–3", covers: ["paint", "glass", "trim"], upgrades: ["elite-upgrade"], image: "paint" },
);
add(
  "signature",
  "ultimate",
  "Ultimate Protection",
  "Ultimate Protection",
  2250,
  [
    "Three stages of paint correction, long-term protection and a full cabin detail.",
    "Διόρθωση τριών σταδίων, μακροχρόνια προστασία και πλήρης φροντίδα καμπίνας.",
  ],
  [
    ["Three-Stage Correction", "Διόρθωση τριών σταδίων"],
    ["5+ year ceramic coating", "Κεραμική επίστρωση 5+ ετών"],
    allGlass,
    ["Wheel faces and barrels coating", "Επίστρωση προσόψεων και εσωτερικού ζαντών"],
    trim,
    interior,
  ],
  { days: "4–7", covers: ["paint", "glass", "wheels", "trim", "paint-upgrade"], image: "ceramic" },
);
add(
  "signature",
  "bespoke",
  "Prime Bespoke",
  "Prime Bespoke",
  2900,
  [
    "A custom treatment plan. Duration determined in consultation.",
    "Εξατομικευμένο πλάνο. Η διάρκεια καθορίζεται κατόπιν συνεννόησης.",
  ],
  [
    ["Dedicated Paint Restoration", "Εξειδικευμένη αποκατάσταση βαφής"],
    ["Highest-tier ceramic protection", "Κεραμική προστασία ανώτατου επιπέδου"],
    ["Comprehensive exterior surface coatings", "Πλήρεις επιστρώσεις εξωτερικών επιφανειών"],
    interior,
    ["Leather and fabric protection", "Προστασία δέρματος και υφασμάτων"],
    ["Engine bay detailing and protection", "Περιποίηση και προστασία χώρου κινητήρα"],
    ["Customisable treatment plan", "Προσαρμόσιμο πλάνο περιποίησης"],
  ],
  {
    mode: "consultation",
    covers: [
      "paint",
      "paint-upgrade",
      "glass",
      "wheels",
      "calipers",
      "arches",
      "trim",
      "roof",
      "leather",
      "fabric",
      "engine",
      "jambs",
    ],
  },
);
add(
  "signature",
  "elite-upgrade",
  "Upgrade to 5+ year ceramic coating",
  "Αναβάθμιση σε κεραμική επίστρωση 5+ ετών",
  300,
  ["Replaces the included coating.", "Αντικαθιστά την περιλαμβανόμενη επίστρωση."],
  [],
  { mode: "upgrade", group: "paint-upgrade", featured: false },
);

export const initialStudio = studioSchema.parse({ categories, items });

import maintenancePhoto from "@/assets/services/maintenance-wash.png";
import fullDetailPhoto from "@/assets/home/full.png";
import paintPhoto from "@/assets/home/paint.png";
import ceramicPhoto from "@/assets/home/ceramic.png";
export type Service = {
  slug: string;
  tabTitle: string;
  title: string;
  image: string;
  description: string;
  included: { title: string; items: string[] }[];
  price?: string;
  priceFrom?: boolean;
  duration?: string;
  action: { label: string; to: string };
};

export type ServiceSection = {
  slug: string;
  title: string;
  description: string;
  services: Service[];
};

export type LiveTestingService = {
  id: string;
  name: string;
  description: string;
  base_price: number | null;
  quote: boolean;
  duration?: string;
  detailDescription?: string;
  included?: { title: string; items: string[] }[];
  category?: "detailing" | "paint";
};

export function liveServiceCategory(service: LiveTestingService): "detailing" | "paint" {
  return service.category ?? (sections[1].services.some((item) => item.title === service.name)
    ? "paint" : "detailing");
}

export function serviceDetailPath(service: Pick<Service, "slug">) {
  return "/testing-services/" + encodeURIComponent(service.slug);
}

export function serviceFromCatalog(service: LiveTestingService): Service {
  const category = liveServiceCategory(service);
  const section = sections[category === "paint" ? 1 : 0];
  const template = sections.flatMap((item) => item.services).find((item) => item.title === service.name);
  return {
    slug: service.id,
    tabTitle: service.name,
    title: service.name,
    image: template?.image ?? section.services[0].image,
    description: service.detailDescription ?? template?.description ?? service.description,
    included: service.included ?? template?.included ?? [],
    price: service.quote ? "Quote" : service.base_price == null ? undefined : service.base_price + "€",
    priceFrom: !service.quote && service.base_price != null,
    duration: service.duration,
    action: { label: "Reserve appointment slot", to: "/testing-booking?serviceId=" + encodeURIComponent(service.id) },
  };
}

export function serviceSectionsFromCatalog(catalog: LiveTestingService[]): ServiceSection[] {
  return sections.map((section, index) => ({
    ...section,
    services: catalog.filter((service) => liveServiceCategory(service) === (index === 0 ? "detailing" : "paint"))
      .map(serviceFromCatalog),
  }));
}

const reserve = { label: "Reserve appointment slot", to: "/testing-booking" };

export const sections: ServiceSection[] = [
  {
    slug: "detailing-cleaning",
    title: "Detailing & Cleaning",
    description: "Exterior care, interior cleaning, and full detailing.",
    services: [
      {
        slug: "exterior-maintenance-wash",
        tabTitle: "Exterior Maintenance",
        title: "Exterior Maintenance Wash",
        image: maintenancePhoto,
        description:
          "A careful exterior wash to remove road grime and leave paint protected with a one-month wax.",
        included: [
          {
            title: "Exterior included",
            items: [
              "Pre-wash with alkaline soap",
              "Contact wash with pH-neutral soap",
              "Removal of tar and bug residue",
              "Detailed wash of wheel faces and barrels",
              "Detailed wash of wheel wells",
              "Application of one-month paint wax",
            ],
          },
        ],
        price: "30€",
        action: reserve,
      },
      {
        slug: "complete-maintenance-detail",
        tabTitle: "Complete Maintenance",
        title: "Complete Maintenance Detail",
        image: fullDetailPhoto,
        description:
          "Exterior maintenance with a quick interior refresh for a clean, tidy vehicle.",
        included: [
          {
            title: "Exterior included",
            items: [
              "Pre-wash with alkaline soap",
              "Contact wash with pH-neutral soap",
              "Removal of tar and bug residue",
              "Detailed wash of wheel faces and barrels",
              "Detailed wash of wheel wells",
              "Application of one-month paint wax",
            ],
          },
          {
            title: "Interior included",
            items: [
              "Quick interior wipe-down",
              "Quick vacuum",
              "Window cleaning",
              "Shampoo of surfaces wherever needed",
            ],
          },
        ],
        price: "50€",
        action: reserve,
      },
      {
        slug: "interior-deep-cleaning",
        tabTitle: "Interior Deep Cleaning",
        title: "Interior Deep Cleaning",
        image: fullDetailPhoto,
        description:
          "A deep interior clean for fabric, leather, and hard surfaces, finished with protective products.",
        included: [
          {
            title: "Deep cleaning",
            items: [
              "Interior vacuum of surfaces",
              "Shampoo of all surfaces",
              "Leather deep cleaning",
              "Extraction of fabric seats and mats",
            ],
          },
          {
            title: "Finish and protection",
            items: ["Leather conditioner", "Matte-finish plastic protectant"],
          },
        ],
        price: "100€",
        action: reserve,
      },
      {
        slug: "full-interior-exterior-detail",
        tabTitle: "Full Interior & Exterior",
        title: "Full Interior and Exterior Detail",
        image: fullDetailPhoto,
        description:
          "A thorough interior and exterior detail with paint decontamination and three-month paint protection.",
        included: [
          {
            title: "Exterior included",
            items: [
              "Alkaline pre-wash to remove road grime",
              "Acidic pre-wash to remove water spots",
              "Contact wash with pH-neutral soap",
              "Removal of resin, bug residue, and tar",
              "Detailed wash of wheel faces, barrels, and wheel wells",
              "Chemical paint decontamination",
              "Application of three-month paint sealant",
            ],
          },
          {
            title: "Interior included",
            items: [
              "Interior vacuum of surfaces",
              "Shampoo of all surfaces",
              "Leather deep cleaning",
              "Extraction of fabric seats and mats",
              "Leather conditioner and matte-finish plastic protectant",
            ],
          },
        ],
        price: "120€",
        action: reserve,
      },
      {
        slug: "premium-full-detail",
        tabTitle: "Premium Full Detail",
        title: "Premium Full Detail",
        image: fullDetailPhoto,
        description:
          "Our most comprehensive detail, including wheel removal, steam cleaning, and added windshield protection.",
        included: [
          {
            title: "Exterior included",
            items: [
              "Alkaline pre-wash to remove road grime",
              "Acidic pre-wash to remove water spots",
              "Contact wash with pH-neutral soap",
              "Removal of resin, bug residue, and tar",
              "Wheel removal and detailed wheel and wheel-well wash",
              "Chemical paint decontamination",
              "Six-month paint sealant",
              "Three-month front windshield sealant",
            ],
          },
          {
            title: "Interior included",
            items: [
              "Interior vacuum of surfaces",
              "Shampoo of all surfaces",
              "Leather deep cleaning",
              "Extraction of seats, mats, flooring, pillars, and seatbelts",
              "Steam cleaning to disinfect surfaces",
              "Leather conditioner and matte-finish plastic protectant",
            ],
          },
        ],
        price: "250€",
        action: reserve,
      },
    ],
  },
  {
    slug: "paint-enhancement-correction",
    title: "Paint Enhancement & Correction",
    description: "Gloss enhancement, paint correction, and ceramic protection.",
    services: [
      {
        slug: "gloss-enhancement",
        tabTitle: "Gloss Enhancement",
        title: "Gloss Enhancement",
        image: paintPhoto,
        description: "A single-stage finishing polish to bring out maximum gloss.",
        price: "300€",
        duration: "1–2 Working Days",
        included: [
          { title: "Included work", items: [
            "Exterior Detail · 1h",
            "Deep Wheel & Wheel Well Cleaning · 1h",
            "Chemical and Mechanical Decontamination · 1h",
            "Single-Stage Finishing Polish · 4h",
            "3-Month Spray Sealant, Exterior Glass Cleaning and Tyre and Trim Dressing · 1h combined",
          ] },
        ],
        action: { label: "Book Gloss Enhancement", to: "/testing-booking?service=gloss-enhancement" },
      },
      {
        slug: "paint-enhancement",
        tabTitle: "Paint Enhancement",
        title: "Paint Enhancement",
        image: paintPhoto,
        description: "Two-stage paint correction finished with a 12-month ceramic sealant.",
        price: "600€",
        duration: "2–3 Working Days",
        included: [
          { title: "Included work", items: [
            "Exterior Detail · 1h",
            "Wheel Removal and Deep Wheel & Wheel Well Detailing · 2h",
            "Chemical and Mechanical Decontamination · 1h",
            "Two-Stage Paint Correction · 12h",
            "12-Month Ceramic Sealant, Exterior Glass Cleaning and Tyre and Trim Dressing · 1h combined",
          ] },
          { title: "Optional upgrades", items: [
            "18-Month Wheel Ceramic Coating",
            "2–5 Year Paint Ceramic Coating",
            "2-Year Window Ceramic Coating",
          ] },
        ],
        action: { label: "Book Paint Enhancement", to: "/testing-booking?service=paint-enhancement" },
      },
      {
        slug: "paint-correction-ceramic",
        tabTitle: "Correction & Ceramic",
        title: "Paint Correction And Ceramic Coating",
        image: ceramicPhoto,
        description: "Multi-stage paint correction with a 2–5 year paint ceramic coating.",
        price: "1500€",
        duration: "4–6 Working Days",
        included: [
          { title: "Included work", items: [
            "Interior & Exterior Detail · 3h",
            "Wheel Removal and Deep Wheel, Wheel Well, Brake Caliper and Suspension Spring Detailing · 2h",
            "Chemical and Mechanical Decontamination · 1h",
            "Multi-Stage Paint Correction · 30–40h",
            "2–5 Year Paint Ceramic Coating · 1h",
            "Exterior Glass Cleaning and Tyre and Trim Dressing · 1h combined",
          ] },
          { title: "Optional upgrades", items: [
            "18-Month Wheel Ceramic Coating",
            "2-Year Window Ceramic Coating",
          ] },
        ],
        action: { label: "Book Correction & Ceramic", to: "/testing-booking?service=paint-correction-ceramic" },
      },
    ],
  },
];


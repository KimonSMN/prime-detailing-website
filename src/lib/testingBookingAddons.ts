export type BookingAddon = { name: string; description: string; price?: number; from?: boolean };

export const bookingAddons: BookingAddon[] = [
  { name: "Spray Sealant", description: "Quick gloss and hydrophobic protection. Lasts 3 months.", price: 30 },
  { name: "Exterior Trim Ceramic Coating", description: "UV protection and color restoration. Lasts 3 years.", price: 100, from: true },
  { name: "Window Ceramic Coating", description: "Water repellency for clearer rain driving. 2-year option.", price: 150, from: true },
  { name: "Wheel Ceramic Coating", description: "Protects wheel surfaces for 18 months.", price: 150, from: true },
  { name: "Paint Ceramic Coating", description: "2–5 year paint ceramic coating. Price upon quote.", from: true },
  { name: "Headlight Restoration & Ceramic Coating", description: "Remove oxidation and seal for crisp night visibility.", price: 100, from: true },
];

export function availableBookingAddons(serviceName: string | undefined, category: number | null): BookingAddon[] {
  if (!serviceName || category === null) return [];
  if (category !== 1) return bookingAddons.filter((a) => a.name !== "Paint Ceramic Coating");
  if (serviceName === "Paint Enhancement") return bookingAddons.filter((a) => ["Wheel Ceramic Coating", "Paint Ceramic Coating", "Window Ceramic Coating"].includes(a.name));
  if (serviceName === "Paint Correction And Ceramic Coating") return bookingAddons.filter((a) => ["Wheel Ceramic Coating", "Window Ceramic Coating"].includes(a.name));
  return [];
}

export function bookingServiceCategory(name: string | undefined): number {
  return ["Gloss Enhancement", "Paint Enhancement", "Paint Correction And Ceramic Coating"].includes(name ?? "") ? 1 : 0;
}

export function isClientBookingService(name: string | undefined): boolean {
  return ["Exterior Maintenance Wash", "Complete Maintenance Detail", "Interior Deep Cleaning",
    "Full Interior & Exterior Detail", "Premium Full Detail", "Gloss Enhancement",
    "Paint Enhancement", "Paint Correction And Ceramic Coating"].includes(name ?? "");
}

// Keep the customer and admin booking forms on the same compatibility rules.
export function filterBookingAddons<T extends { id: string; name: string; compatible: string[] }>(
  addons: T[], service: { id?: string; name: string } | null | undefined,
  category: number | null = bookingServiceCategory(service?.name),
): T[] {
  if (!service?.id) return [];
  const defaults = availableBookingAddons(service.name, category);
  return addons.filter((addon) => addon.compatible.length
    ? addon.compatible.includes(service.id!)
    : defaults.some((item) => item.name === addon.name));
}

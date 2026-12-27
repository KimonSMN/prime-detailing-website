import { fitsBookingDay } from "./bookingDuration";
import { z } from "zod";

const id = z.string().regex(/^[a-z0-9-]{1,100}$/);
const amount = z.number().finite().min(0).max(9999999).multipleOf(0.01);
const range = z.string().regex(/^(?:\d+(?:[.–-]\d+)?\+?)?$/);
export const categorySchema = z.object({
  id,
  name: z.string().trim().min(1).max(200),
  nameEl: z.string().trim().min(1).max(200),
  description: z.string().trim().min(1).max(4000),
  descriptionEl: z.string().trim().min(1).max(4000),
  image: z
    .string()
    .max(2048)
    .regex(/^(?:full|paint|hero|ceramic|wash|https:\/\/[^\s]+|\/(?!\/)[^\s]+)$/),
  active: z.boolean(),
  featured: z.boolean(),
  order: z.number().int(),
});
export const itemSchema = categorySchema.extend({
  category: id,
  surface: z.boolean().default(false),
  archived: z.boolean().optional(),
  price: amount.nullable(),
  sizes: z.array(amount).length(3).nullable(),
  labour: range,
  days: range,
  years: range,
  minutes: z.number().int().min(0).max(100000).nullable(),
  mode: z.enum(["quote", "appointment", "consultation", "upgrade"]),
  included: z.string().max(8000),
  includedEl: z.string().max(8000),
  upgrades: z.array(id).max(100),
  group: z.union([id, z.literal("")]),
  covers: z.array(id).max(100),
});
export type Category = z.infer<typeof categorySchema>;
export type Treatment = z.infer<typeof itemSchema>;
export const studioSchema = z
  .object({
    categories: z.array(categorySchema).max(50),
    items: z.array(itemSchema).max(500),
  })
  .superRefine(({ categories, items }, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    for (const list of [categories, items]) {
      if (new Set(list.map((x) => x.id)).size !== list.length) fail("Duplicate identifier");
    }
    for (const item of items) {
      if (!categories.some((c) => c.id === item.category)) fail("Unknown category");
      if (item.mode === "upgrade" && !item.group) fail("Upgrade-only items need a group");
      if (new Set(item.upgrades).size !== item.upgrades.length) fail("Duplicate upgrade");
      if (
        item.mode === "appointment" &&
        (!item.minutes || item.minutes > 600 || (!item.sizes && item.price == null) || item.days)
      )
        fail("Appointment services need pricing, 1–600 scheduled minutes and no multi-day range");
      for (const upgrade of item.upgrades) {
        const target = items.find((t) => t.id === upgrade);
        if (!target || target.id === item.id || !target.group || conflicts(item, target))
          fail("Invalid or already included upgrade for " + item.name);
      }
    }
  });
export type StudioCatalog = z.infer<typeof studioSchema>;
export const sizes = ["small", "medium", "large"] as const;
export type Size = (typeof sizes)[number];
export function conflicts(a: Treatment, b: Treatment) {
  return (
    a.id === b.id || (!!a.group && a.group === b.group) || a.covers.includes(b.group) || b.covers.includes(a.group)
  );
}
export function published(c: StudioCatalog) {
  const byOrder = (a: Category, b: Category) => a.order - b.order;
  const categories = c.categories.filter((g) => g.active).sort(byOrder);
  const items = c.items
    .filter((t) => !t.archived && t.active && categories.some((g) => g.id === t.category))
    .sort(byOrder);
  return {
    categories: categories.filter((g) => items.some((t) => t.category === g.id && t.mode !== "upgrade")),
    items,
  };
}
export function isInspectionEnquiry(item: Treatment) {
  return item.category === "correction" || item.category === "ceramic";
}

// The website groups the live catalogue without changing the CRM categories or service IDs.
export function testingServiceGroups(catalog: StudioCatalog | undefined, includeDisabled = false) {
  if (!catalog) return [];
  const { items } = includeDisabled ? catalog : published(catalog);
  const services = items.filter((item) => !item.archived && item.mode !== "upgrade");
  return [
    { id: "auto", items: services.filter((item) => item.category === "auto") },
    { id: "correction", items: services.filter(isInspectionEnquiry) },
  ].filter((group) => group.items.length > 0);
}
export function availableUpgrades(c: StudioCatalog, service: Treatment) {
  return c.items.filter(
    (t) => !t.archived && t.active && t.group && service.upgrades.includes(t.id) && !conflicts(service, t),
  );
}
export function priceFor(t: Treatment, size: Size) {
  return t.sizes ? t.sizes[sizes.indexOf(size)] : t.price;
}
export function estimate(catalog: StudioCatalog, serviceId: string, size: Size, ids: string[]) {
  const c = published(catalog);
  const service = c.items.find((t) => t.id === serviceId && t.mode !== "upgrade");
  if (!service || !sizes.includes(size)) throw new Error("Invalid service or size");
  const options = availableUpgrades(c, service);
  const addons: Treatment[] = [];
  for (const id of ids) {
    const item = options.find((t) => t.id === id);
    if (!item || addons.some((a) => conflicts(a, item))) throw new Error("Invalid upgrade combination");
    addons.push(item);
  }
  const lines = [service, ...addons];
  const price = lines.some((t) => priceFor(t, size) == null)
    ? null
    : lines.reduce((sum, t) => sum + Math.round(priceFor(t, size)! * 100), 0) / 100;
  const minutes = lines.some((t) => t.minutes == null) ? null : lines.reduce((sum, t) => sum + t.minutes!, 0);
  const bookable =
    !isInspectionEnquiry(service) &&
    service.mode === "appointment" &&
    price != null &&
    !!minutes &&
    minutes <= 600 &&
    !lines.some((t) => t.days);
  // Use the upper end of the published estimate when scheduled minutes are missing.
  const estimatedMinutes = (item: Treatment) =>
    item.minutes ?? (item.labour ? Number(item.labour.replace(/\+$/, "").split(/[.–-]/).at(-1)) * 60 : 0);
  const calendarMinutes = lines.reduce((total, item) => total + estimatedMinutes(item), 0);
  const canUseCalendar =
    !isInspectionEnquiry(service) &&
    estimatedMinutes(service) > 0 &&
    !lines.some((item) => item.days) &&
    fitsBookingDay("08:00", calendarMinutes);
  return { service, addons, price, minutes, bookable, calendarMinutes, canUseCalendar };
}
// When the vehicle size is unknown, quote the lowest complete estimate.
export function bookingEstimate(catalog: StudioCatalog, serviceId: string, size: Size | undefined, ids: string[]) {
  if (size) return estimate(catalog, serviceId, size, ids);
  const estimates = sizes.map((candidate) => estimate(catalog, serviceId, candidate, ids));
  return estimates.reduce((lowest, candidate) =>
    (candidate.price ?? Infinity) < (lowest.price ?? Infinity) ? candidate : lowest,
  );
}
export type StudioQuote = {
  source?: "legacy";
  requestId: string;
  created: string;
  name: string;
  email: string;
  phone: string;
  vehicle: string;
  size?: Size;
  notes: string;
  serviceId: string;
  addonIds: string[];
  service: string;
  upgrades: string[];
  price: number | null;
  status: "open" | "scheduled" | "closed";
};
export type CatalogResponse = { catalog: StudioCatalog; revision: string; quotes?: StudioQuote[] };

// Resolve the full scope from the live service records without adding their standalone prices.
export function includedTreatments(catalog: StudioCatalog, service: Treatment) {
  const entries = new Set(
    [service.included, service.includedEl].flatMap((text) => text.split("\n").map((line) => line.trim().toLowerCase())),
  );
  return catalog.items.filter(
    (item) =>
      item.id !== service.id &&
      item.active &&
      item.mode !== "upgrade" &&
      [item.name, item.nameEl].some((label) => entries.has(label.trim().toLowerCase())),
  );
}

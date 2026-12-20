import { z } from "zod";
import { isAdminBookingEmail, isBookingEmail } from "../src/lib/bookingContact";
import { serverSupabase } from "./testingWorkspaceAuth";
import { appointmentWindow, validStart } from "./testingSchedule";
import { bookingServiceCategory, filterBookingAddons } from "../src/lib/testingBookingAddons";

type Db = ReturnType<typeof serverSupabase>;
export async function publicCatalog(db: Db, includeAdminOnly = false) {
  const [services, addons, meta] = await Promise.all([
    db.from("service").select("id,name,base_price,duration_min,active"),
    db.from("addon").select("id,slug,name,base_price,duration_min,active"),
    db.from("testing_workspace_meta").select("entity_id,payload").eq("kind", "catalog"),
  ]);
  if (services.error) throw services.error;
  if (addons.error) throw addons.error;
  if (meta.error) throw meta.error;
  const managed = (meta.data ?? []).filter((m) => {
    const item = m.payload as any;
    return item?.testingManaged && (item.enabled || (includeAdminOnly && item.type === "service" && item.adminOnly));
  });
  const extra = new Map(managed.map((m) => [m.entity_id, m.payload as any]));
  return {
    services: (services.data ?? []).filter((s) => extra.get(s.id)?.type === "service").sort((a,b) => (extra.get(a.id)?.sortOrder ?? 9999) - (extra.get(b.id)?.sortOrder ?? 9999)).map((s) => ({
      ...s, name: String(extra.get(s.id).name), base_price: Number(extra.get(s.id).price),
      description: String(extra.get(s.id).bookingDescription ?? extra.get(s.id).description ?? ""),
      duration: extra.get(s.id).duration, detailDescription: extra.get(s.id).detailDescription, included: extra.get(s.id).included, category: extra.get(s.id).category, quote: !!extra.get(s.id).quote, active: true,
    })),
    addons: (addons.data ?? []).filter((a) => extra.get(a.id)?.type === "addon").sort((a,b) => (extra.get(a.id)?.sortOrder ?? 9999) - (extra.get(b.id)?.sortOrder ?? 9999)).map((a) => ({
      ...a, name: String(extra.get(a.id).name), slug: a.slug?.replace(/^testing_/, ""),
      base_price: Number(extra.get(a.id).price), description: String(extra.get(a.id).bookingDescription ?? extra.get(a.id).description ?? ""),
      bookingDescription: extra.get(a.id).bookingDescription, quote: !!extra.get(a.id).quote, compatible: (extra.get(a.id).compatible ?? []) as string[], active: true,
    })),
  };
}

export function allowedAddons(catalog: Awaited<ReturnType<typeof publicCatalog>>, service: { id: string; name: string }) {
  return filterBookingAddons(catalog.addons, service);
}
export function selection(catalog: Awaited<ReturnType<typeof publicCatalog>>, serviceId: string, addonIds: string[]) {
  const service = catalog.services.find((s) => s.id === serviceId);
  if (!service) throw new Error("Invalid service");
  const allowed = allowedAddons(catalog, service);
  const addons = [...new Set(addonIds)].map((id) => allowed.find((a) => a.id === id));
  if (addons.some((a) => !a)) throw new Error("Invalid add-on");
  return { service, addons: addons.filter((a): a is NonNullable<typeof a> => !!a) };
}

export const publicRequest = z.object({
  requestId: z.string().uuid(), name: z.string().trim().min(1).max(200), email: z.string().trim().max(320).refine(v => isAdminBookingEmail(v) || isBookingEmail(v)),
  phone: z.string().trim().min(1).max(100), vehicle: z.string().trim().min(1).max(200),
  notes: z.string().max(5000).default(""), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/), serviceId: z.string().min(1).max(100),
  addonIds: z.array(z.string().max(100)).max(30).default([]),
});
export function bookingWindow(date: string, time: string, service: { duration_min: number | null }, addons: { duration_min: number | null; slug: string | null }[]) {
  return appointmentWindow(date, time, Number(service.duration_min ?? 0), addons.map((a) => ({ duration_min: Number(a.duration_min ?? 0), slug: a.slug ?? undefined })));
}
export function checkStart(date: string, time: string, service: { name: string }) {
  return validStart(date, time, bookingServiceCategory(service.name) === 0);
}

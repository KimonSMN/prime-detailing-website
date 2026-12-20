import { formatInTimeZone } from "date-fns-tz";
import { appointmentWindow } from "../src/lib/bookingSchedule";
import { customBookingMinutes } from "../src/lib/customBookingDuration";
import { serverSupabase } from "./testingWorkspaceAuth";

type Db = ReturnType<typeof serverSupabase>;
export type BookedWindow = { start: number; end: number };
export const isBookedAt = (at: string, windows: BookedWindow[]) => {
  const time = new Date(at).getTime();
  return windows.some((window) => window.start <= time && time < window.end);
};
export function isBookedDuring(start: string, end: string, windows: BookedWindow[]) {
  const from = Date.parse(start), until = Date.parse(end);
  if (until <= from) return isBookedAt(start, windows);
  return windows.some(window => window.start < until && window.end > from);
}

export async function readBookedWindows(db: Db, before: string): Promise<BookedWindow[]> {
  const bookings: any[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await db.from("booking").select("id,preferred_at,status")
      .in("status", ["pending", "confirmed"]).lt("preferred_at", before)
      .order("preferred_at").order("id").range(offset, offset + 999);
    if (error) throw error;
    bookings.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) break;
  }
  const metadata = new Map<string, any>();
  const legacyMinutes = new Map<string, number>();
  const serviceMinutes = new Map<string, number>();
  const addonMinutes = new Map<string, number>();
  const [services, addons] = await Promise.all([
    db.from("service").select("id,duration_min"),
    db.from("addon").select("id,duration_min"),
  ]);
  if (services.error) throw services.error;
  if (addons.error) throw addons.error;
  const serviceById = new Map((services.data ?? []).map((s) => [s.id, Number(s.duration_min) || 0]));
  const addonById = new Map((addons.data ?? []).map((a) => [a.id, Number(a.duration_min) || 0]));
  for (let i = 0; i < bookings.length; i += 100) {
    const batch = bookings.slice(i, i + 100);
    const ids = batch.map((b) => b.id);
    const [meta, legacy, serviceLinks, addonLinks] = await Promise.all([
      db.from("testing_workspace_meta").select("entity_id,payload").eq("kind", "booking").in("entity_id", batch.map((b) => b.id)),
      db.from("scheduled_booking_availability").select("preferred_at,status,total_minutes").in("preferred_at", batch.map((b) => b.preferred_at)),
      db.from("booking_service").select("booking_id,service_id,quantity").in("booking_id", ids),
      db.from("booking_addon").select("booking_id,addon_id,quantity").in("booking_id", ids),
    ]);
    if (meta.error) throw meta.error;
    if (legacy.error) throw legacy.error;
    if (serviceLinks.error) throw serviceLinks.error;
    if (addonLinks.error) throw addonLinks.error;
    for (const link of serviceLinks.data ?? []) serviceMinutes.set(link.booking_id,
      (serviceMinutes.get(link.booking_id) ?? 0) + (serviceById.get(link.service_id) ?? 0) * Number(link.quantity ?? 1));
    for (const link of addonLinks.data ?? []) addonMinutes.set(link.booking_id,
      (addonMinutes.get(link.booking_id) ?? 0) + (addonById.get(link.addon_id) ?? 0) * Number(link.quantity ?? 1));
    for (const row of meta.data ?? []) metadata.set(row.entity_id, row.payload);
    for (const row of legacy.data ?? []) {
      const key = new Date(row.preferred_at).getTime() + ":" + row.status;
      legacyMinutes.set(key, Math.max(legacyMinutes.get(key) ?? 0, Number(row.total_minutes) || 0));
    }
  }
  return bookings.flatMap((booking) => {
    const start = new Date(booking.preferred_at).getTime();
    const payload = metadata.get(booking.id);
    const storedEnd = Date.parse(payload?.occupiedUntil ?? "");
    // A recorded zero is intentional and must not fall back to a one-minute hold.
    if (payload?.estimatedMinutes === 0 && storedEnd === start) return [];
    // Older custom bookings have no service link or estimatedMinutes. Their
    // duration was saved as text in the workspace metadata.
    const customMinutes = !serviceMinutes.has(booking.id) && typeof payload?.duration === "string"
      ? customBookingMinutes(payload.duration) : undefined;
    const nominal = payload?.estimatedMinutes != null ? Number(payload.estimatedMinutes)
      : customMinutes ?? ((serviceMinutes.get(booking.id) ?? 0) + (addonMinutes.get(booking.id) ?? 0));
    const date = formatInTimeZone(booking.preferred_at, "Europe/Athens", "yyyy-MM-dd");
    const time = formatInTimeZone(booking.preferred_at, "Europe/Athens", "HH:mm");
    let nominalEnd = start;
    if (Number.isInteger(nominal) && nominal > 0) {
      try { nominalEnd = Date.parse(appointmentWindow(date, time, 0, [], nominal).occupiedUntil); }
      catch { nominalEnd = start + nominal * 60000; }
    }
    if (Number.isFinite(storedEnd) && storedEnd > start) {
      // The saved end already includes any pauses or overnight scheduling.
      // Only extend it when it is shorter than the actual recorded work duration.
      const end = storedEnd - start >= nominal * 60000 ? storedEnd : Math.max(storedEnd, nominalEnd);
      return [{ start, end }];
    }
    const legacy = legacyMinutes.get(start + ":" + booking.status);
    if (legacy) return [{ start, end: Math.max(start + legacy * 60000, nominalEnd) }];
    if (nominalEnd > start) return [{ start, end: nominalEnd }];
    if (nominal === 0 && (payload?.estimatedMinutes === 0 || serviceMinutes.has(booking.id) || addonMinutes.has(booking.id))) return [];
    const minutes = Number(payload?.estimatedMinutes) || 1;
    try {
      const end = Date.parse(appointmentWindow(date, time, 0, [], minutes).occupiedUntil);
      return [{ start, end }];
    } catch { return [{ start, end: start + minutes * 60000 }]; }
  });
}

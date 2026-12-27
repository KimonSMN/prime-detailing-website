import { z } from "zod";
import { formatInTimeZone } from "date-fns-tz";
import { parseISO, isValid, eachDayOfInterval, endOfMonth, format } from "date-fns";
import { fitsBookingDay, getBookingStartTimes } from "../src/lib/bookingDuration";
import { estimate, sizes, studioSchema, type StudioQuote } from "../src/lib/studioCatalog";
import { appointmentWindow, validStart } from "./testingSchedule";
import { readBookedWindows, type BookedWindow } from "./bookedWindows";
import { publicRequest } from "./testingPublicBooking";
import type { serverSupabase } from "./testingWorkspaceAuth";

type Db = ReturnType<typeof serverSupabase>;
export const catalogKey = "studio-v1";
export const metadata = (db: Db) => db.from("testing_workspace_meta");
export async function readStudio(db: Db) {
  const { data, error } = await metadata(db)
    .select("payload,updated_at")
    .eq("kind", "catalog")
    .eq("entity_id", catalogKey)
    .single();
  if (error) throw error;
  return { catalog: studioSchema.parse(data.payload), revision: String(data.updated_at) };
}

export const requestSchema = publicRequest.omit({ date: true, time: true }).extend({
  size: z.enum(sizes).optional(),
  revision: z.string().min(1),
  action: z.enum(["quote", "book"]),
  date: publicRequest.shape.date.optional(),
  time: publicRequest.shape.time.optional(),
});
export const decisionSchema = z.object({
  requestId: publicRequest.shape.requestId,
  action: z.enum(["schedule", "close"]),
  date: publicRequest.shape.date.optional(),
  time: publicRequest.shape.time.optional(),
  minutes: z.number().int().positive().max(100000).optional(),
  price: z.number().finite().min(0).max(9999999).multipleOf(0.01).optional(),
});
export function createQuote(input: z.infer<typeof requestSchema>, selection: ReturnType<typeof estimate>): StudioQuote {
  const { requestId, name, email, phone, vehicle, notes, size, serviceId, addonIds } = input;
  return {
    requestId,
    name,
    email,
    phone,
    vehicle,
    notes,
    size,
    serviceId,
    addonIds,
    created: new Date().toISOString(),
    service: selection.service.name,
    upgrades: selection.addons.map((t) => t.name),
    price: selection.price,
    status: "open",
  };
}

export function studioWindows(date: string, minutes: number, manual: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isValid(parseISO(date)) || !Number.isInteger(minutes) || minutes <= 0)
    throw new Error("Invalid appointment");
  // Keep the testing form's single reservation per studio slot, even in extra-staff periods.
  return getBookingStartTimes(date)
    .filter((time) => validStart(date, time, false) && (manual || fitsBookingDay(time, minutes)))
    .map((time) => ({ time, ...appointmentWindow(date, time, 0, [], minutes), capacity: 1 }));
}
export function fitsCalendar(
  slot: ReturnType<typeof studioWindows>[number],
  bookings: BookedWindow[],
  blocks: BookedWindow[],
) {
  const overlaps = (b: BookedWindow) =>
    b.start < Date.parse(slot.occupiedUntil) && b.end > Date.parse(slot.preferredAt);
  return !blocks.some(overlaps) && bookings.filter(overlaps).length < slot.capacity;
}
type Window = ReturnType<typeof studioWindows>[number];

async function loadCalendar(db: Db, before: string) {
  const [bookings, blocks] = await Promise.all([
    readBookedWindows(db, before),
    db.from("admin_block").select("start_at,minutes").lt("start_at", before),
  ]);
  if (blocks.error) throw blocks.error;
  const holds = blocks.data.map((b) => ({
    start: Date.parse(b.start_at),
    end: Date.parse(b.start_at) + b.minutes * 60000,
  }));
  return (slot: Window) => fitsCalendar(slot, bookings, holds);
}

function displaySlot(slot: Window) {
  return { ...slot, until: formatInTimeZone(slot.occupiedUntil, "Europe/Athens", "yyyy-MM-dd HH:mm") };
}

export async function studioTimes(db: Db, date: string, minutes: number, manual = false) {
  const slots = studioWindows(date, minutes, manual);
  if (!slots.length) return [];
  const available = await loadCalendar(db, slots[slots.length - 1].occupiedUntil);
  return slots.filter(available).map(displaySlot);
}

// Fetch occupied intervals once for the whole grid. Submission checks the chosen slot again.
export async function studioMonth(db: Db, month: string, minutes: number | null, admin = false) {
  const start = parseISO(month + "-01");
  if (!/^\d{4}-\d{2}$/.test(month) || !isValid(start)) throw new Error("Invalid month");
  const dates = eachDayOfInterval({ start, end: endOfMonth(start) }).map((day) => format(day, "yyyy-MM-dd"));
  const days = dates.map((date) => {
    const slots = studioWindows(date, minutes ?? 1, false);
    return { date, slots, starts: admin ? studioWindows(date, 1, false) : slots };
  });
  const before = days
    .flatMap(({ slots, starts }) => [...slots, ...starts])
    .reduce((latest, slot) => (slot.occupiedUntil > latest ? slot.occupiedUntil : latest), "");
  const available = before ? await loadCalendar(db, before) : () => false;
  return Object.fromEntries(
    days.map(({ date, slots, starts }) => {
      const times = slots.filter(available).map((slot) => ({ time: slot.time, until: displaySlot(slot).until }));
      return [
        date,
        {
          status: !starts.length
            ? "closed"
            : !times.length
              ? admin && starts.some(available)
                ? "limited"
                : "full"
              : times.length < slots.length
                ? "limited"
                : "open",
          times,
        },
      ];
    }),
  );
}

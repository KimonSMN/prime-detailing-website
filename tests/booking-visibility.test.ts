import test from "node:test";
import assert from "node:assert/strict";
import { isBookedAt, isBookedDuring, readBookedWindows } from "../server/bookedWindows";
import { readLegacyBookings } from "../server/testingWorkspace";

test("booked labels cover the full duration and end at the next free time", () => {
  const windows = [{ start: Date.parse("2026-12-19T08:00:00+02:00"), end: Date.parse("2026-12-19T11:00:00+02:00") }];
  for (const hour of ["08", "09", "10"]) assert.equal(isBookedAt(`2026-12-19T${hour}:00:00+02:00`, windows), true);
  assert.equal(isBookedAt("2026-12-19T11:00:00+02:00", windows), false);
  assert.equal(isBookedAt("2026-12-19T07:00:00+02:00", windows), false);
});

test("admin dropdown marks the whole six-hour booking and leaves its end free", () => {
  const at = (hour: number) => `2026-12-21T${String(hour).padStart(2, "0")}:00:00+02:00`;
  const windows = [{ start: Date.parse(at(8)), end: Date.parse(at(14)) }];
  for (let hour = 8; hour < 14; hour++)
    assert.equal(isBookedDuring(at(hour), at(hour + 1), windows), true);
  assert.equal(isBookedDuring(at(14), at(15), windows), false);
  assert.equal(isBookedDuring(at(7), at(9), windows), true);
  assert.equal(isBookedDuring(at(10), at(10), windows), true);
});

function fakeDatabase(tables: Record<string, any[]>) {
  return {
    from(table: string) {
      let rows = [...(tables[table] ?? [])];
      const query = {
        select() { return this; }, eq() { return this; }, lt() { return this; },
        in() { return this; }, order() { return this; },
        range(from: number, to: number) { rows = rows.slice(from, to + 1); return this; },
        then(resolve: (result: unknown) => void) { resolve({ data: rows, error: null }); },
      };
      return query;
    },
  } as any;
}

test("admin times show the full service duration even during extra staffing", async () => {
  const start = "2026-12-19T06:00:00Z";
  const db = fakeDatabase({
    booking: [{ id: "b", preferred_at: start, status: "confirmed" }],
    service: [{ id: "s", duration_min: 180 }],
    booking_service: [{ booking_id: "b", service_id: "s", quantity: 1 }],
    testing_workspace_meta: [{ entity_id: "b", payload: { occupiedUntil: "2026-12-19T08:00:00Z" } }],
  });
  const windows = await readBookedWindows(db, "2026-12-20T00:00:00Z");
  assert.equal(isBookedAt("2026-12-19T10:00:00+02:00", windows), true);
  assert.equal(isBookedAt("2026-12-19T11:00:00+02:00", windows), false);
});

test("saved end times do not add quiet hours a second time", async () => {
  const db = fakeDatabase({
    booking: [{ id: "b", preferred_at: "2026-12-21T10:00:00Z", status: "confirmed" }],
    testing_workspace_meta: [{ entity_id: "b", payload: {
      estimatedMinutes: 360, occupiedUntil: "2026-12-21T16:00:00Z",
    } }],
  });
  const windows = await readBookedWindows(db, "2026-12-22T00:00:00Z");
  assert.equal(isBookedAt("2026-12-21T17:59:00+02:00", windows), true);
  assert.equal(isBookedAt("2026-12-21T18:00:00+02:00", windows), false);
});

test("legacy CRM reads past the first 200 bookings and hydrates client details", async () => {
  const bookings = Array.from({ length: 205 }, (_, i) => ({
    id: String(i), customer_id: "c", preferred_at: new Date(1700000000000 + i * 60000).toISOString(),
    status: i === 204 ? "confirmed" : "completed",
  }));
  const rows = await readLegacyBookings(fakeDatabase({
    booking: bookings, customer: [{ id: "c", full_name: "Test Client", email: null, phone: null }],
  }));
  assert.equal(rows.length, 205);
  assert.equal(rows[204].status, "confirmed");
  assert.equal(rows[204].customer.full_name, "Test Client");
});

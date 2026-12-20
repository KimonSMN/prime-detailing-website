import test from "node:test";
import assert from "node:assert/strict";
import { customBookingMinutes } from "../src/lib/customBookingDuration";
import { appointmentWindow } from "../src/lib/bookingSchedule";
import { isBookedDuring, readBookedWindows } from "../server/bookedWindows";

test("custom durations accept hours and minutes without losing the duration", () => {
  for (const [label, minutes] of [["6h", 360], ["6 hours", 360], ["1.5 hours", 90], ["90 min", 90], ["2 days", 960]] as const)
    assert.equal(customBookingMinutes(label), minutes);
  assert.equal(customBookingMinutes(""), undefined);
  assert.equal(customBookingMinutes("unknown"), undefined);
});

test("an older custom booking blocks its full duration even if its saved end is too early", async () => {
  const date = "2030-01-07";
  const start = appointmentWindow(date, "08:00", 0, [], 360).preferredAt;
  const shortEnd = new Date(Date.parse(start) + 60000).toISOString();
  const rows: Record<string, unknown[]> = {
    booking: [{ id: "custom", preferred_at: start, status: "confirmed" }],
    testing_workspace_meta: [{ entity_id: "custom", payload: { duration: "6h", occupiedUntil: shortEnd } }],
    service: [], addon: [], scheduled_booking_availability: [], booking_service: [], booking_addon: [],
  };
  const db = { from(table: string) {
    const query = { select: () => query, in: () => query, lt: () => query, eq: () => query, order: () => query, range: () => query,
      then: (resolve: (v: unknown) => void) => Promise.resolve({ data: rows[table] ?? [], error: null }).then(resolve) };
    return query;
  } };
  const windows = await readBookedWindows(db as never, "2030-01-08T00:00:00Z");
  for (let hour = 8; hour <= 14; hour++) {
    const window = appointmentWindow(date, String(hour).padStart(2, "0") + ":00", 60, []);
    assert.equal(isBookedDuring(window.preferredAt, window.occupiedUntil, windows), hour < 14, String(hour));
  }
});

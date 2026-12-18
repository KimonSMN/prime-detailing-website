import test from "node:test";
import assert from "node:assert/strict";
import { scheduledAddonMinutes, scheduledServiceMinutes } from "../src/lib/bookingDuration";
import { appointmentWindow, bookingWorkMinutes } from "../src/lib/bookingSchedule";
import { overlapsWindows } from "../server/publicBookingAvailability";

test("Supabase minutes are used in full, including during extra staffing", () => {
  for (const extra of [true, false]) {
    assert.equal(scheduledServiceMinutes(180, extra), 180);
    assert.equal(scheduledAddonMinutes(60, extra, "spraySealant"), 60);
    assert.equal(scheduledAddonMinutes(0, extra, "exteriorTrimRestoration"), 0);
  }
  assert.equal(bookingWorkMinutes("2026-12-19", 180, [{ duration_min: 60, slug: "spraySealant" }]), 240);
  const window = appointmentWindow("2026-12-19", "08:00", 180, [{ duration_min: 60 }]);
  assert.equal(window.occupiedUntil, "2026-12-19T10:00:00.000Z");
  assert.equal(window.durationMinutes, 240);
});

test("zero-minute services and add-ons add no occupied time", () => {
  assert.equal(bookingWorkMinutes("2026-12-19", 0, [{ duration_min: 30 }]), 30);
  const window = appointmentWindow("2026-12-19", "08:00", 0, [{ duration_min: 0 }]);
  assert.equal(window.preferredAt, window.occupiedUntil);
  assert.equal(window.durationMinutes, 0);
  const busy = [{ start: Date.parse("2026-12-19T06:00:00Z"), end: Date.parse("2026-12-19T07:00:00Z") }];
  assert.equal(overlapsWindows(+new Date(window.preferredAt), +new Date(window.occupiedUntil), busy), true);
  assert.equal(overlapsWindows(Date.parse("2026-12-19T07:00:00Z"), Date.parse("2026-12-19T07:00:00Z"), busy), false);
});

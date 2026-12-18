import test from "node:test";
import assert from "node:assert/strict";
import { fitsBookingDay, getBookingStartTimes } from "../src/lib/bookingDuration";

test("six hours fit from 08:00 through 12:00 with the quiet-hours break", () => {
  const times = getBookingStartTimes("2026-12-22");
  assert.deepEqual(times.filter((time) => fitsBookingDay(time, 360)),
    ["08:00", "09:00", "10:00", "11:00", "12:00"]);
  assert.deepEqual(times.filter((time) => !fitsBookingDay(time, 360)),
    ["13:00", "14:00", "17:00", "18:00", "19:00"]);
});

test("fits respect closing time and zero-duration services", () => {
  assert.equal(fitsBookingDay("12:00", 360), true);
  assert.equal(fitsBookingDay("12:00", 361), false);
  assert.equal(fitsBookingDay("19:00", 60), true);
  assert.equal(fitsBookingDay("19:00", 61), false);
  assert.equal(fitsBookingDay("19:00", 0), true);
  assert.equal(fitsBookingDay("16:00", 0), false);
  assert.equal(fitsBookingDay("bad", 60), false);
});

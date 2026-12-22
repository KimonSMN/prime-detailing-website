import test from "node:test";
import assert from "node:assert/strict";
import { bookingTimeStatus, fitsBookingDay, getBookingStartTimes } from "../src/lib/bookingDuration";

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

test("booked slots and overlapping jobs are distinguished from insufficient time", async () => {
  const { bookingTimeStatus, overlapsBookingHours } = await import("../src/lib/bookingDuration");
  const busy = new Set(["10:00", "19:00"]);
  assert.equal(bookingTimeStatus("08:00", 60, busy), "available");
  assert.equal(bookingTimeStatus("09:00", 120, busy), "overlap");
  assert.equal(bookingTimeStatus("10:00", 0, busy), "booked");
  assert.equal(bookingTimeStatus("18:00", 180, busy), "insufficient");
  assert.equal(bookingTimeStatus("19:00", 120, busy), "booked");
  assert.equal(bookingTimeStatus("13:00", 360, new Set()), "insufficient");
  assert.equal(overlapsBookingHours("09:00", 60, busy), false);
  assert.equal(overlapsBookingHours("14:00", 120, new Set(["17:00"])), true);
});

test("a one-hour booking at 14:00 leaves 13:00 free for a one-hour service", () => {
  const busy = new Set(["14:00"]);
  assert.equal(bookingTimeStatus("13:00", 60, busy), "available");
  assert.equal(bookingTimeStatus("14:00", 60, busy), "booked");
  assert.equal(bookingTimeStatus("13:00", 120, busy), "overlap");
  assert.equal(bookingTimeStatus("12:00", 120, busy), "available");
});

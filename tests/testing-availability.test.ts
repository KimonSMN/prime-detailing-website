import test from "node:test";
import assert from "node:assert/strict";
import { testingSlots, testingWindow } from "../server/testingAvailability";

const date = "2030-01-07";
const now = Date.parse("2029-01-01T00:00:00Z");
test("testing starts follow service duration without quiet hours", () => {
  const starts = (minutes: number) => testingSlots(date, minutes, [], [], now).filter(s => s.status === "available").map(s => s.time);
  assert.deepEqual(starts(60), ["08:00","09:00","10:00","11:00","12:00","13:00","14:00","15:00","16:00","17:00","18:00","19:00"]);
  assert.deepEqual(starts(120), ["08:00","10:00","12:00","14:00","16:00","18:00"]);
  assert.deepEqual(starts(180), ["08:00","11:00","14:00","17:00"]);
  assert.deepEqual(starts(240), ["08:00","12:00","16:00"]);
});
test("bookings and blocks have distinct labels", () => {
  const w = testingWindow(date, "08:00", 60);
  const window = { start: Date.parse(w.preferredAt), end: Date.parse(w.occupiedUntil) };
  assert.equal(testingSlots(date, 60, [window], [], now)[0].status, "booked");
  assert.equal(testingSlots(date, 60, [], [window], now)[0].status, "not-enough-time");
  assert.equal(testingSlots(date, 180, [], [], now).at(-1)?.time, "17:00");
});
test("one booking holds the slot during December too", () => {
  const w = testingWindow("2026-12-24", "12:00", 60);
  const window = { start: Date.parse(w.preferredAt), end: Date.parse(w.occupiedUntil) };
  assert.equal(testingSlots("2026-12-24", 60, [window], [], Date.parse("2026-12-18T00:00:00Z")).find(s => s.time === "12:00")?.status, "booked");
});
test("a three-hour job cannot overlap a 10:00–12:00 booking", () => {
  const booking = testingWindow(date, "10:00", 120);
  const window = { start: Date.parse(booking.preferredAt), end: Date.parse(booking.occupiedUntil) };
  assert.deepEqual(testingSlots(date, 180, [window], [], now), [
    { time: "08:00", status: "booked" },
    { time: "11:00", status: "booked" },
    { time: "14:00", status: "available" },
    { time: "17:00", status: "available" },
  ]);
});

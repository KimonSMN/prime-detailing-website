import test from "node:test";
import assert from "node:assert/strict";
import { busyHours, calendarRange, overlapsWindows } from "../server/publicBookingAvailability";

test("client calendar holds all hours of an admin booking, excluding the end", () => {
  const windows = [{ start: Date.parse("2026-12-19T08:00:00+02:00"), end: Date.parse("2026-12-19T11:00:00+02:00") }];
  assert.deepEqual(busyHours("2026-12-19", "2026-12-20", windows), {
    "2026-12-19": ["08:00", "09:00", "10:00"],
  });
  assert.equal(overlapsWindows(Date.parse("2026-12-19T10:00:00+02:00"), Date.parse("2026-12-19T11:00:00+02:00"), windows), true);
  assert.equal(overlapsWindows(Date.parse("2026-12-19T11:00:00+02:00"), Date.parse("2026-12-19T12:00:00+02:00"), windows), false);
});

test("calendar hours use Athens time across daylight saving changes", () => {
  const windows = [{ start: Date.parse("2027-03-29T08:00:00+03:00"), end: Date.parse("2027-03-29T09:30:00+03:00") }];
  assert.deepEqual(busyHours("2027-03-28", "2027-03-30", windows), { "2027-03-29": ["08:00", "09:00"] });
});

test("invalid and excessive date ranges are rejected", () => {
  assert.throws(() => calendarRange("2026-02-31", "2026-03-03"));
  assert.throws(() => calendarRange("2026-01-01", "2027-01-01"));
  assert.throws(() => calendarRange("2026-12-20", "2026-12-19"));
});

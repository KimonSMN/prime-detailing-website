import test from "node:test";
import assert from "node:assert/strict";
import { BookingAvailabilityCache } from "../src/lib/bookingAvailabilityCache";
import type { BusyDays } from "../src/lib/publicBookingAvailability";

test("the time picker reuses the calendar's in-flight and completed availability", async () => {
  let resolve!: (days: BusyDays) => void;
  let calls = 0;
  const cache = new BookingAvailabilityCache(() => {
    calls++;
    return new Promise<BusyDays>((done) => { resolve = done; });
  });
  const calendar = cache.load("2026-11-01", "2027-02-01");
  const day = cache.load("2026-12-29", "2026-12-30");
  assert.equal(calendar, day);
  assert.equal(cache.getDay("2026-12-29"), undefined);
  resolve({ "2026-12-29": ["10:00"] });
  await calendar;
  assert.deepEqual(cache.getDay("2026-12-29"), ["10:00"]);
  assert.deepEqual(cache.getDay("2026-12-30"), []);
  assert.equal(cache.getDay("2027-02-01"), undefined);
  await cache.load("2026-12-29", "2026-12-30");
  assert.equal(calls, 1);
});

test("invalidation prevents an old request from repopulating the cache", async () => {
  let resolve!: (days: BusyDays) => void;
  const cache = new BookingAvailabilityCache(() => new Promise<BusyDays>((done) => { resolve = done; }));
  const old = cache.load("2026-12-01", "2027-01-01");
  cache.invalidate();
  resolve({ "2026-12-29": ["10:00"] });
  await old;
  assert.equal(cache.getDay("2026-12-29"), undefined);
});

test("expired availability is refreshed and failed requests can be retried", async () => {
  let clock = 0;
  let calls = 0;
  const cache = new BookingAvailabilityCache(async () => {
    calls++;
    if (calls === 2) throw new Error("offline");
    return { "2026-12-29": calls === 1 ? [] : ["11:00"] };
  }, () => clock, 100);
  await cache.load("2026-12-01", "2027-01-01");
  clock = 101;
  await assert.rejects(cache.load("2026-12-29", "2026-12-30"), /offline/);
  await cache.load("2026-12-29", "2026-12-30");
  assert.deepEqual(cache.getDay("2026-12-29"), ["11:00"]);
  assert.equal(calls, 3);
});

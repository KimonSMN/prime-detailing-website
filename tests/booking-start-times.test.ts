import test from "node:test";
import assert from "node:assert/strict";
import { getBookingStartTimes } from "../src/lib/bookingDuration";
import { validStart } from "../server/testingSchedule";

test("all dates and services show the full requested start-time list", () => {
  const expected = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "17:00", "18:00", "19:00"];
  for (const date of ["2026-12-19", "2030-01-07"]) {
    assert.deepEqual(getBookingStartTimes(date, false), expected);
    assert.deepEqual(getBookingStartTimes(date, true), expected);
  }
  assert.equal(validStart("2030-01-07", "19:00", false), true);
  assert.equal(validStart("2030-01-06", "19:00", false), false);
  assert.equal(validStart("2030-01-07", "16:00", false), false);
});

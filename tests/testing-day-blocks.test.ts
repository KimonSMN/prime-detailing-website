import test from "node:test";
import assert from "node:assert/strict";
import { dayBlockRange } from "../server/testingDayBlocks";
test("whole days follow Athens midnight through daylight saving changes", () => {
  assert.equal(dayBlockRange("2026-12-24").minutes, 1440);
  assert.equal(dayBlockRange("2026-03-29").minutes, 1380);
  assert.equal(dayBlockRange("2026-10-25").minutes, 1500);
  assert.throws(() => dayBlockRange("2026-02-31"));
});

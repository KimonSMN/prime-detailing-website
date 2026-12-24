import test from "node:test";
import assert from "node:assert/strict";
import { bookingTotalPaid } from "../src/lib/testingAdminData";
import { earningsProgression } from "../src/lib/earningsProgression";

test("booking payment totals include tips and default missing tips to zero", () => {
  assert.equal(bookingTotalPaid({ price: 75, tip: 10 }), 85);
  assert.equal(bookingTotalPaid({ price: 75 }), 75);
});

test("weekly and monthly revenue include tips for visible completed bookings only", () => {
  const bookings = [
    { date: "2026-12-23", price: 20, tip: 2, status: "Completed" },
    { date: "2026-12-21", price: 30, tip: 5, status: "Completed" },
    { date: "2026-12-24", price: 10, tip: 2, status: "Completed" },
    { date: "2026-12-12", price: 100, tip: 15, status: "Pending" },
    { date: "2026-12-13", price: 40, tip: 5, status: "Completed", hidden: true },
    { date: "2026-12-27", price: 60, tip: 5, status: "Completed" },
  ];

  const weekly = earningsProgression(bookings, "Weeks", "2026-12-24");
  assert.deepEqual(weekly.map((entry) => entry.total), [0, 0, 35, 34]);

  const monthly = earningsProgression(bookings, "Months", "2026-12-24");
  assert.equal(monthly.find((entry) => entry.label === "Dec 2026")?.total, 69);
});

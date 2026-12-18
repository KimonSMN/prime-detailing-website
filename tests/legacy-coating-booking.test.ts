import test from "node:test";
import assert from "node:assert/strict";
import { bookingSchema } from "../server/testingWorkspace";

test("older linked visits with nullable metadata can record coatings", () => {
  const result = bookingSchema.parse({
    id: "booking", clientId: "client", clientName: null, vehicleId: null,
    service: "Detail", addons: [], date: "2026-02-26", time: "12:00",
    price: 100, duration: "2 hours", status: "Completed", receipt: false, notes: "",
    coatingTypesToLog: ["Paint / exterior"],
    coatingLongevity: { "Paint / exterior": { productName: null, longevityMinMonths: 36, longevityMaxMonths: null } },
  });
  assert.equal(result.clientName, undefined);
  assert.equal(result.vehicleId, undefined);
  assert.equal(result.coatingLongevity?.["Paint / exterior"].longevityMinMonths, 36);
});

test("invalid coating longevity is still rejected", () => {
  assert.equal(bookingSchema.safeParse({
    id: "booking", clientId: "client", service: "Detail", addons: [],
    date: "2026-02-26", time: "12:00", price: 100, duration: "2 hours",
    status: "Completed", receipt: false, notes: "",
    coatingTypesToLog: ["Glass"],
    coatingLongevity: { Glass: { productName: null, longevityMinMonths: -1, longevityMaxMonths: null } },
  }).success, false);
});

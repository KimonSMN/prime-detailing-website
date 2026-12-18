import test from "node:test";
import assert from "node:assert/strict";
import { coatingDueDate, coatingPriority, coatingsForVisit, localCoatingChange, coatingProductInput, monthlyLongevityLabel, parseCoatingProduct } from "../src/lib/vehicleCoatings";
import type { AdminBooking, AdminData, VehicleCoating } from "../src/lib/testingAdminData";

test("maintenance uses six calendar months and clamps month ends", () => {
  assert.equal(coatingDueDate("2024-08-31"), "2025-02-28");
  assert.equal(coatingDueDate("2023-08-31"), "2024-02-29");
  assert.equal(coatingDueDate("2026-01-15"), "2026-07-15");
});

test("due status uses calendar dates and a 30-day window", () => {
  assert.equal(coatingPriority("2026-12-17", "2026-12-18"), "Overdue");
  assert.equal(coatingPriority("2026-12-18", "2026-12-18"), "Due today");
  assert.equal(coatingPriority("2027-01-17", "2026-12-18"), "Due soon");
  assert.equal(coatingPriority("2027-01-18", "2026-12-18"), "Upcoming");
});

test("coatings remain independent and maintenance advances only the selected coating", () => {
  let data: AdminData = { clients: [], bookings: [], catalog: [] };
  const entry = { action: "create" as const, clientId: "client", vehicleId: "vehicle", appliedOn: "2026-01-31", notes: "" };
  data = localCoatingChange(data, { ...entry, id: "paint", coatingType: "Paint / exterior" });
  data = localCoatingChange(data, { ...entry, id: "wheels", coatingType: "Wheels" });
  data = localCoatingChange(data, { action: "contacted", id: "paint", date: "2026-07-20" });
  assert.equal(data.coatings?.[0].nextDue, "2026-07-31");
  data = localCoatingChange(data, { action: "maintained", id: "paint", date: "2026-08-31" });
  assert.equal(data.coatings?.[0].nextDue, "2027-02-28");
  assert.equal(data.coatings?.[1].nextDue, "2026-07-31");
  assert.equal(data.coatings?.[0].events.length, 2);
});

test("coating longevity uses one month value and preserves existing ranges until edited", () => {
  assert.deepEqual(parseCoatingProduct({ name: "", months: "" }), { productName: null, longevityMinMonths: null, longevityMaxMonths: null });
  assert.deepEqual(parseCoatingProduct({ name: " Glass Pro ", months: "18" }), { productName: "Glass Pro", longevityMinMonths: 18, longevityMaxMonths: null });
  assert.equal(parseCoatingProduct({ name: "", months: "1.5" }), undefined);
  assert.equal(parseCoatingProduct({ name: "", months: "0" }), undefined);
  const previous = { productName: "Paint Pro", longevityMinMonths: 24, longevityMaxMonths: 60 };
  assert.deepEqual(coatingProductInput(previous), { name: "Paint Pro", months: "24" });
  assert.equal(parseCoatingProduct(coatingProductInput(previous), previous)?.longevityMaxMonths, 60);
  assert.equal(parseCoatingProduct({ name: "Paint Pro", months: "36" }, previous)?.longevityMaxMonths, null);
  assert.equal(monthlyLongevityLabel(18), "18 months");
  assert.equal(monthlyLongevityLabel(1), "1 month");
  const data = localCoatingChange({ clients: [], bookings: [], catalog: [] }, {
    action: "create", id: "paint", clientId: "client", vehicleId: "vehicle", coatingType: "Paint / exterior",
    appliedOn: "2026-01-15", notes: "", longevityMinMonths: 24, longevityMaxMonths: 60,
  });
  assert.equal(data.coatings?.[0].longevityMaxMonths, 60);
  assert.equal(data.coatings?.[0].nextDue, "2026-07-15");
});

test("visit selections include linked coatings and matching unlinked vehicle applications only", () => {
  const booking = { id: "visit", clientId: "client", date: "2026-01-15" } as AdminBooking;
  const base: VehicleCoating = { id: "linked", clientId: "client", vehicleId: "car", coatingType: "Glass",
    appliedOn: booking.date, nextDue: "2026-07-15", notes: "", events: [], sourceBookingId: "visit" };
  const rows: VehicleCoating[] = [base,
    { ...base, id: "manual", coatingType: "Wheels", sourceBookingId: null },
    { ...base, id: "other-visit", sourceBookingId: "another-visit" },
    { ...base, id: "other-car", vehicleId: "other", sourceBookingId: null },
    { ...base, id: "other-client", clientId: "other" },
    { ...base, id: "other-date", appliedOn: "2026-01-16", sourceBookingId: null }];
  assert.deepEqual(coatingsForVisit(rows, booking, "car").map(c => c.id), ["linked", "manual"]);
  assert.deepEqual(coatingsForVisit(rows, booking).map(c => c.id), ["linked"]);
});

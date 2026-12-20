import test from "node:test";
import assert from "node:assert/strict";
import { activeCoatings, annualCoatingServiceId, coatedVehicles, coatingExpiryDate, coatingDueDate, coatingPriority, coatingRecommendation, coatingRecommendationAfterSkip, coatingScheduledDue, coatingsForVisit, localAnnualMaintenance, localCoatingChange, maintenanceOptions, coatingProductInput, monthlyLongevityLabel, nextCoatingAction, parseCoatingProduct } from "../src/lib/vehicleCoatings";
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

test("maintenance groups active coatings by vehicle and excludes expired reminders", () => {
  const base: VehicleCoating = { id: "paint", clientId: "client", vehicleId: "car", coatingType: "Paint / exterior",
    appliedOn: "2024-08-31", nextDue: "2025-02-28", notes: "", events: [], longevityMinMonths: 18 };
  const glass = { ...base, id: "glass", coatingType: "Glass", longevityMinMonths: 24, nextDue: "2025-08-31" };
  const other = { ...base, id: "other", vehicleId: "other", longevityMinMonths: null, nextDue: "2025-09-01" };
  assert.equal(coatingExpiryDate(base), "2026-02-28");
  assert.deepEqual(activeCoatings([base, glass], "2026-02-28").map(c => c.id), ["paint", "glass"]);
  const groups = coatedVehicles([base, glass, other], "2026-03-01");
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.find(v => v.vehicleId === "car")?.coatings.map(c => c.id), ["glass"]);
  assert.equal(groups.find(v => v.vehicleId === "car")?.nextDue, "2025-08-31");
  assert.equal(coatedVehicles([{ ...base, nextDue: "2026-03-01" }], "2026-01-01")[0].nextDue, null);
  const [expired] = coatedVehicles([base, glass], "2026-09-01");
  assert.equal(expired.coatings.length, 0);
  assert.deepEqual(expired.expiredForReapplication.map(c => c.id), ["paint", "glass"]);
  const replacement = { ...base, id: "replacement", appliedOn: "2026-08-15", nextDue: "2027-02-15" };
  const [replaced] = coatedVehicles([base, replacement], "2026-09-01");
  assert.deepEqual(replaced.expiredForReapplication, []);
  assert.deepEqual(replaced.coatings.map(c => c.id), ["replacement"]);
});

test("annual maintenance advances selected coatings and only schedules reminders within their life", () => {
  const short: VehicleCoating = { id: "short", clientId: "client", vehicleId: "car", coatingType: "Paint / exterior",
    appliedOn: "2025-01-15", nextDue: "2025-07-15", notes: "", events: [], longevityMinMonths: 12 };
  const long = { ...short, id: "long", coatingType: "Wheels", longevityMinMonths: 36 };
  const options = maintenanceOptions([short, long], "client", "car", "2025-07-15");
  assert.deepEqual(options.map(o => o.canRemindAgain), [false, true]);
  assert.deepEqual(maintenanceOptions([short, long], "other", "car", "2025-07-15"), []);
  const booking = { id: "visit", clientId: "client", vehicleId: "car", serviceId: annualCoatingServiceId,
    status: "Completed", date: "2025-07-15", maintenanceCoatingIds: ["short", "long"] } as AdminBooking;
  let data = localAnnualMaintenance({ clients: [], bookings: [], catalog: [], coatings: [short, long] }, booking);
  assert.equal(data.coatings?.[1].nextDue, "2026-07-15");
  assert.equal(coatedVehicles(data.coatings!, "2025-07-15")[0].nextDue, "2026-07-15");
  data = localAnnualMaintenance(data, booking);
  assert.equal(data.coatings?.[1].events.length, 1);
  data = localCoatingChange(data, { action: "set_next_due", id: "long", date: "2026-09-01" });
  data = localAnnualMaintenance(data, booking);
  assert.equal(data.coatings?.[1].nextDue, "2026-09-01");
  data = localAnnualMaintenance(data, { ...booking, status: "Confirmed" });
  assert.equal(data.coatings?.[1].nextDue, "2025-07-15");
  assert.equal(data.coatings?.[1].events.length, 0);
});

test("maintenance on the expiry date becomes a reapplication suggestion", () => {
  const coating: VehicleCoating = { id: "paint", clientId: "client", vehicleId: "car", coatingType: "Paint / exterior",
    appliedOn: "2026-01-01", nextDue: "2027-07-01", annualMaintainedOn: "2026-07-01",
    notes: "", events: [], longevityMinMonths: 18 };
  assert.deepEqual(coatingRecommendation(coating.nextDue, coatingExpiryDate(coating)), { kind: "reapply", date: "2027-07-01" });
  assert.equal(maintenanceOptions([coating], "client", "car", "2026-07-01")[0].canRemindAgain, false);
  assert.deepEqual(maintenanceOptions([coating], "client", "car", "2027-07-01"), []);
  const wheels = { ...coating, id: "wheels", coatingType: "Wheels", longevityMinMonths: 36 };
  const [vehicle] = coatedVehicles([coating, wheels], "2026-07-01");
  assert.equal(vehicle.nextDue, "2027-07-01");
  assert.equal(vehicle.reapplyOn, "2027-07-01");
  assert.equal(nextCoatingAction(vehicle), "2027-07-01");
  assert.deepEqual(coatingRecommendation("2027-08-01", "2027-07-01"), { kind: "reapply", date: "2027-07-01" });
  assert.deepEqual(coatingRecommendation("2026-07-01", "2027-07-01", "2027-07-02"), { kind: "reapply", date: "2027-07-01" });
  assert.deepEqual(coatingRecommendation("2027-08-01", null), { kind: "maintenance", date: "2027-08-01" });
});

test("skipping advances the suggestion without recording maintenance and can be undone", () => {
  const coating: VehicleCoating = { id: "paint", clientId: "client", vehicleId: "car", coatingType: "Paint / exterior",
    appliedOn: "2026-01-01", nextDue: "2026-07-01", notes: "", events: [], longevityMinMonths: 18 };
  let data: AdminData = { clients: [], bookings: [], catalog: [], coatings: [coating] };
  data = localCoatingChange(data, { action: "skip_maintenance", id: coating.id, date: coating.nextDue });
  const skipped = data.coatings![0];
  assert.equal(coatingScheduledDue(skipped), "2027-01-01");
  assert.equal(skipped.lastMaintainedOn, undefined);
  assert.deepEqual(skipped.events, []);
  assert.equal(coatedVehicles([skipped], "2026-07-01")[0].nextDue, "2027-01-01");
  data = localCoatingChange(data, { action: "undo_maintenance_skip", id: coating.id, date: coating.nextDue });
  assert.equal(coatingScheduledDue(data.coatings![0]), "2026-07-01");
});

test("editing a suggestion makes subsequent skips advance six months from the edited date", () => {
  const coating: VehicleCoating = { id: "paint", clientId: "client", vehicleId: "car", coatingType: "Paint / exterior",
    appliedOn: "2026-01-01", nextDue: "2026-07-01", notes: "", events: [], longevityMinMonths: 36 };
  let data: AdminData = { clients: [], bookings: [], catalog: [], coatings: [coating] };
  data = localCoatingChange(data, { action: "set_next_due", id: coating.id, date: "2026-08-01" });
  assert.equal(coatingScheduledDue(data.coatings![0]), "2026-08-01");
  assert.deepEqual(coatingRecommendationAfterSkip(data.coatings![0]), { kind: "maintenance", date: "2027-02-01" });
  data = localCoatingChange(data, { action: "skip_maintenance", id: coating.id, date: "2026-08-01" });
  assert.equal(coatingScheduledDue(data.coatings![0]), "2027-02-01");
  data = localCoatingChange(data, { action: "skip_maintenance", id: coating.id, date: "2027-02-01" });
  assert.equal(coatingScheduledDue(data.coatings![0]), "2027-08-01");
  data = localCoatingChange(data, { action: "undo_maintenance_skip", id: coating.id, date: "2027-02-01" });
  assert.equal(coatingScheduledDue(data.coatings![0]), "2027-02-01");
  data = localCoatingChange(data, { action: "set_next_due", id: coating.id, date: "2026-09-10" });
  assert.equal(coatingScheduledDue(data.coatings![0]), "2026-09-10");
  assert.deepEqual(data.coatings![0].skippedMaintenanceDates, []);
});

test("skipping the six-month visit on a twelve-month coating suggests reapplication at expiry", () => {
  const coating: VehicleCoating = { id: "can-coat", clientId: "client", vehicleId: "jeep", coatingType: "Paint / exterior",
    appliedOn: "2026-02-26", nextDue: "2026-08-26", notes: "", events: [], longevityMinMonths: 12 };
  assert.deepEqual(coatingRecommendationAfterSkip(coating, "2026-12-20"), { kind: "reapply", date: "2027-02-26" });
  const data = localCoatingChange({ clients: [], bookings: [], catalog: [], coatings: [coating] },
    { action: "skip_maintenance", id: coating.id, date: coating.nextDue });
  const saved = data.coatings![0];
  assert.deepEqual(coatingRecommendation(coatingScheduledDue(saved), coatingExpiryDate(saved), "2026-12-20"),
    { kind: "reapply", date: "2027-02-26" });
  assert.equal(coatedVehicles([saved], "2026-12-20")[0].nextDue, null);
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

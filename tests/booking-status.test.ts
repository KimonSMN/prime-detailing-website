import test from "node:test";
import assert from "node:assert/strict";
import { needsCompletionDetails, withBookingStatus } from "../src/lib/bookingStatus";
import { annualCoatingServiceId } from "../src/lib/vehicleCoatings";
import type { AdminBooking } from "../src/lib/testingAdminData";

const booking: AdminBooking = {
  id: "booking", clientId: "client", service: "Maintenance Wash", addons: [],
  date: "2026-12-22", time: "14:00", price: 30, duration: "1 hour",
  status: "Confirmed", receipt: false, notes: "",
};

test("quick completion updates work status and can return a booking to the schedule", () => {
  const completed = withBookingStatus(booking, "Completed");
  assert.equal(completed.status, "Completed");
  assert.equal(completed.workStatus, "Completed");
  const reopened = withBookingStatus({ ...completed, coatingTypesToLog: ["Glass"] }, "Pending");
  assert.equal(reopened.status, "Pending");
  assert.equal(reopened.workStatus, "Scheduled");
  assert.equal(reopened.coatingTypesToLog, undefined);
  assert.equal(booking.status, "Confirmed");
});

test("coating completion opens the details needed to record the visit", () => {
  assert.equal(needsCompletionDetails(booking), false);
  assert.equal(needsCompletionDetails({ ...booking, service: "Ceramic coating" }), true);
  assert.equal(needsCompletionDetails({ ...booking, service: "Coating annual maintenance", serviceId: annualCoatingServiceId }), true);
});

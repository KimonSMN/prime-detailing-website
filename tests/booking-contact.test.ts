import test from "node:test";
import assert from "node:assert/strict";
import { hasClientBookingContact, isAdminBookingEmail, isClientContactEmail, isInternalBookingEmail, OWNER_EMAIL } from "../src/lib/bookingContact";
import { makeInternalBookingEmail } from "../server/internalBookingEmail";
import { publicRequest } from "../server/testingPublicBooking";

test("admin booking marker creates distinct internal addresses", () => {
  assert.equal(isAdminBookingEmail(" ADMIN "), true);
  assert.equal(isAdminBookingEmail("admin@example.com"), false);
  const a = makeInternalBookingEmail(), b = makeInternalBookingEmail();
  assert.notEqual(a, b);
  assert.equal(isInternalBookingEmail(a), true);
  assert.equal(isClientContactEmail(a), false);
  assert.equal(isClientContactEmail(OWNER_EMAIL), false);
  assert.equal(isClientContactEmail("client@example.com"), true);
});

test("testing booking accepts admin as the email and still requires a phone", () => {
  const request = { requestId: "00000000-0000-4000-8000-000000000001", name: "Test", email: "admin",
    phone: "6939949788", vehicle: "Toyota", date: "2030-01-07", time: "08:00", serviceId: "service" };
  assert.equal(publicRequest.safeParse(request).success, true);
  assert.equal(publicRequest.safeParse({ ...request, email: "bad" }).success, false);
  assert.equal(publicRequest.safeParse({ ...request, email: "" }).success, false);
  assert.equal(publicRequest.safeParse({ ...request, phone: "" }).success, false);
});

test("admin booking needs either a real client email or a phone", () => {
  assert.equal(hasClientBookingContact("", "693 994 9788"), true);
  assert.equal(hasClientBookingContact("client@example.com", ""), true);
  assert.equal(hasClientBookingContact("", ""), false);
  assert.equal(hasClientBookingContact(OWNER_EMAIL, ""), false);
  assert.equal(hasClientBookingContact("admin-booking-123-abc@internal.invalid", ""), false);
});

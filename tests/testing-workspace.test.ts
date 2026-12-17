import test from "node:test";
import assert from "node:assert/strict";
import { appointmentWindow, validStart } from "../server/testingSchedule";
import { validateEmployeeUpdate, emptyEmployee, normalizeChanges } from "../server/testingWorkspace";
import { allowedAddons, selection } from "../server/testingPublicBooking";
import { availableBookingAddons, bookingServiceCategory, filterBookingAddons } from "../src/lib/testingBookingAddons";
import { seedAdminData } from "../src/lib/testingAdminData";
import { clientNameKey, emailKey, formatPhone, matchingClient, matchingClients, phoneKey } from "../src/lib/clientContact";
import { bookingOverlapCount } from "../src/lib/bookingSchedule";

test("appointments respect the afternoon break and closed Sundays", () => {
  const window = appointmentWindow("2030-01-07", "14:00", 120, []);
  assert.equal(window.durationMinutes, 240);
  assert.equal(window.occupiedUntil, "2030-01-07T16:00:00.000Z");
  const acrossSunday = appointmentWindow("2030-01-05", "19:00", 120, []);
  assert.equal(acrossSunday.occupiedUntil, "2030-01-07T07:00:00.000Z");
  assert.equal(validStart("2030-01-06", "08:00", true), false);
});

test("employee cannot alter past attendance or approve a correction", () => {
  const initial = emptyEmployee();
  const clockIn = new Date().toISOString();
  const active = { ...initial, attendance: [{ id: "one", clockIn, clockOut: null }] };
  assert.equal(validateEmployeeUpdate(initial, active), true);
  assert.equal(validateEmployeeUpdate(active, { ...active, attendance: [] }), false);
  const correction = { id: "c", date: "2020-01-01", clockIn: "08:00", clockOut: "16:00", reason: "Missed clock out" };
  assert.equal(validateEmployeeUpdate(initial, { ...initial, corrections: [correction] }), true);
  assert.equal(validateEmployeeUpdate(initial, { ...initial, corrections: [{ ...correction, status: "Approved" }] }), false);
});

test("only compatible active catalog add-ons can be booked", () => {
  const catalog = {
    services: [{ id: "s", name: "Paint Enhancement", description: "", quote: false, base_price: 600, duration_min: 720, active: true }],
    addons: [
      { id: "a", slug: "wheel", name: "Wheel Ceramic Coating", description: "", quote: false, base_price: 150, duration_min: 60, active: true, compatible: [] },
      { id: "b", slug: "other", name: "Other", description: "", quote: false, base_price: 20, duration_min: 30, active: true, compatible: ["other"] },
    ],
  };
  assert.deepEqual(allowedAddons(catalog, catalog.services[0]).map((a) => a.id), ["a"]);
  assert.equal(selection(catalog, "s", ["a", "a"]).addons.length, 1);
  assert.throws(() => selection(catalog, "s", ["b"]), /Invalid add-on/);
});

test("admin sample enhancements match the customer booking options for each service", () => {
  const { catalog } = seedAdminData();
  for (const service of catalog.filter((item) => item.type === "service")) {
    const adminNames = filterBookingAddons(catalog.filter((item) => item.type === "addon" && item.enabled), service).map((item) => item.name);
    const customerNames = availableBookingAddons(service.name, bookingServiceCategory(service.name)).map((item) => item.name);
    assert.deepEqual(adminNames, customerNames, service.name);
  }
});

test("contacts match by either normalized email or phone, including aliases", () => {
  const clients = [{ email: "one@example.com", phone: "693 123 4567", emails: ["other@example.com"], phones: ["6910000000"] }];
  assert.equal(phoneKey("+30 693 123 4567"), "6931234567");
  assert.equal(formatPhone("0030 6931234567"), "693 123 4567");
  assert.equal(emailKey(" OTHER@EXAMPLE.COM "), "other@example.com");
  assert.equal(matchingClient(clients, "other@example.com", "6900000000"), clients[0]);
  assert.equal(matchingClient(clients, "new@example.com", "+30 691 000 0000"), clients[0]);
  assert.equal(matchingClient(clients, "", ""), undefined);
});

test("review names ignore accents, case, punctuation and word order", () => {
  assert.equal(clientNameKey("Νίκος Σπανίδης"), clientNameKey("ΣΠΑΝΙΔΗΣ, ΝΙΚΟΣ"));
  assert.notEqual(clientNameKey("Alex Morgan"), clientNameKey("Alex Martin"));
  assert.equal(clientNameKey("  "), "");
});

test("calendar warnings use the edited working hours and ignore completed bookings", () => {
  const current = { id: "a", date: "2030-01-07", time: "08:00", duration: "2 hours", estimatedMinutes: 120, status: "Confirmed" };
  const other = { ...current, id: "b", time: "09:00" };
  assert.equal(bookingOverlapCount(current, [current, other]), 1);
  assert.equal(bookingOverlapCount({ ...current, estimatedMinutes: 30 }, [other]), 0);
  assert.equal(bookingOverlapCount(current, [{ ...other, status: "Completed" }]), 0);
});

test("admin can log a completed historical booking with a phone-only client", async () => {
  const db = { from: () => ({ select: () => ({ range: async () => ({ data: [], error: null }) }) }) };
  const changes = await normalizeChanges([
    { kind: "client", op: "create", id: "client", value: { id: "client", name: "New Client", email: "", phone: "6931234567", vehicle: "" } },
    { kind: "booking", op: "create", id: "booking", value: { id: "booking", clientId: "client", service: "Exterior Wash",
      addons: [], date: "2026-06-15", time: "08:00", price: 30, duration: "2 hours", status: "Completed", receipt: false, notes: "", suppressEmail: true } },
  ], db as never);
  assert.equal((changes[0].value as { email: string | null }).email, null);
  assert.equal((changes[1].value as { status: string }).status, "Completed");
  assert.equal((changes[1].value as { preferredAt: string }).preferredAt, "2026-06-15T05:00:00.000Z");
});

test("quick archive entry detects conflicting contacts instead of merging clients", () => {
  const clients = [
    { email: "one@example.com", phone: "6931234567", emails: ["alias@example.com"] },
    { email: "two@example.com", phone: "6941234567" },
    { email: "deleted@example.com", phone: "6951234567", deleted: true },
  ];
  assert.deepEqual(matchingClients(clients, "ALIAS@example.com", "+30 693 123 4567"), [clients[0]]);
  assert.deepEqual(matchingClients(clients, "one@example.com", "694 123 4567"), clients.slice(0, 2));
  assert.deepEqual(matchingClients(clients, "deleted@example.com", ""), []);
  assert.deepEqual(matchingClients(clients, "", ""), []);
});

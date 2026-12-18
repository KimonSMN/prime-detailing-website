import { splitVehicleName, normalizeVehicles } from "../src/lib/vehicleNames";
import test from "node:test";
import assert from "node:assert/strict";
import { appointmentWindow, validStart } from "../server/testingSchedule";
import { validateEmployeeUpdate, emptyEmployee, normalizeChanges } from "../server/testingWorkspace";
import { allowedAddons, selection } from "../server/testingPublicBooking";
import { availableBookingAddons, bookingServiceCategory, filterBookingAddons } from "../src/lib/testingBookingAddons";
import { seedAdminData } from "../src/lib/testingAdminData";
import { clientNameKey, emailKey, formatPhone, matchingClient, matchingClients, phoneKey } from "../src/lib/clientContact";
import { bookingOverlapCount } from "../src/lib/bookingSchedule";
import { athensDateKey, earningsProgression } from "../src/lib/earningsProgression";
import { isOwnerEmail } from "../src/lib/bookingContact";
import { bookingConfirmationHtml } from "../server/bookingEmail";
import { notifyBooking } from "../server/testingNotifications";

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

test("combined vehicle names split while retaining specific models and descriptions", () => {
  assert.deepEqual(splitVehicleName("VOLVO & DS"), ["VOLVO", "DS"]);
  assert.deepEqual(splitVehicleName("Renault + Audi"), ["Renault", "Audi"]);
  assert.deepEqual(splitVehicleName("Citroen DS 3, DS, Volvo, Volvo XC40"), ["Citroen DS 3", "DS", "Volvo", "Volvo XC40"]);
  assert.deepEqual(splitVehicleName("Hyundai SantaFe, plug-in hybrid"), ["Hyundai SantaFe, plug-in hybrid"]);
  assert.deepEqual(splitVehicleName("Mercedes GLC200, ΥΤΟ-9189"), ["Mercedes GLC200, ΥΤΟ-9189"]);
  let id = 0;
  const normalized = normalizeVehicles(["Citroen DS 3", "DS", "Volvo", "Volvo XC40"].map((name, i) =>
    ({ id: String(i), name, color: "", plate: "", notes: "" })), () => String(++id));
  assert.deepEqual(normalized.vehicles.map((v) => v.name), ["Citroen DS 3", "Volvo XC40"]);
  assert.equal(normalized.idMap["2"], "3");
});

test("Greek and Greeklish client spellings share a full-name key", () => {
  const names = ["Kiriakos Limperis", "Kyriakos lymperis", "kiriakos lymperis", "Κυριάκος λυμπέρης", "κυριακος λυμπερης"];
  assert.equal(new Set(names.map(clientNameKey)).size, 1);
  assert.equal(clientNameKey("Αλέξανδρος Κοκολοδημητράκης"), clientNameKey("Alexandros Kokolodimitrakis"));
  const clients = [{ name: names[0], email: "", phone: "" }];
  assert.equal(matchingClient(clients, "", "", names[3]), clients[0]);
  assert.equal(matchingClient([...clients, { name: names[1], email: "", phone: "" }], "", "", names[3]), undefined);
});

test("name matching applies across clients and keeps ambiguous names separate", () => {
  const pairs = [["Νίκος Παπαδόπουλος", "NIKOS PAPAδοPOULOS"], ["Μαρία Γεωργίου", "Maria Georgiou"],
    ["Δημήτρης Νικολάου", "Dimitris Nikolaou"], ["Γιάννης Παππάς", "Giannis Pappas"]];
  for (const [greek, latin] of pairs) assert.equal(clientNameKey(greek), clientNameKey(latin));
  const clients = [{ name: "Μαρία", email: "", phone: "" }, { name: "Νίκος", email: "", phone: "" }];
  assert.equal(matchingClient(clients, "", "", "MARIA"), clients[0]);
  assert.equal(matchingClient([...clients, { name: "Maria", email: "", phone: "" }], "", "", "ΜΑΡΙΑ"), undefined);
});

test("earnings show twelve calendar months and only elapsed weeks of the current month", () => {
  const bookings = [
    { date: "2025-12-31", price: 99, status: "Completed" },
    { date: "2026-01-01", price: 10, status: "Completed" },
    { date: "2026-12-01", price: 20, status: "Completed" },
    { date: "2026-12-08", price: 30, status: "Completed" },
    { date: "2026-12-18", price: 40, status: "Completed" },
    { date: "2026-12-19", price: 50, status: "Completed" },
    { date: "2026-12-18", price: 60, status: "Completed", hidden: true },
    { date: "2026-12-18", price: 70, status: "Confirmed" },
  ];
  const months = earningsProgression(bookings, "Months", "2026-12-18");
  assert.equal(months.length, 12);
  assert.deepEqual(months[0], { label: "Jan 2026", total: 10 });
  assert.deepEqual(months[11], { label: "Dec 2026", total: 90 });
  assert.deepEqual(earningsProgression(bookings, "Weeks", "2026-12-18"), [
    { label: "Week 1", total: 20 }, { label: "Week 2", total: 30 }, { label: "Week 3", total: 40 },
  ]);
  for (const [day, count] of [["01", 1], ["07", 1], ["08", 2], ["14", 2], ["15", 3], ["22", 4], ["29", 4], ["31", 4]] as const)
    assert.equal(earningsProgression([], "Weeks", `2026-12-${day}`).length, count);
  assert.equal(earningsProgression([], "Weeks", "2028-02-29").length, 4);
  assert.equal(earningsProgression([22, 28, 29, 30, 31].map((day) => ({ date: `2026-12-${day}`, price: 10, status: "Completed" })), "Weeks", "2026-12-31")[3].total, 50);
  assert.equal(athensDateKey(new Date("2026-12-31T22:30:00Z")), "2027-01-01");
});

test("the owner email is excluded from new client identities", async () => {
  const db = { from: () => ({ select: () => ({ range: async () => ({ data: [], error: null }) }) }) };
  const client = { id: "client", name: "Test Client", email: " KIMONSMIRLIANOS@gmail.com ".trim(), phone: "", vehicle: "" };
  assert.equal(isOwnerEmail(client.email), true);
  await assert.rejects(() => normalizeChanges([{ kind: "client", op: "create", id: "client", value: client }], db as never), /client email or phone/);
  const [change] = await normalizeChanges([{ kind: "client", op: "create", id: "client", value: { ...client, phone: "6931234567" } }], db as never);
  assert.equal((change.value as { email: string | null }).email, null);
});

test("shared booking confirmation escapes customer and service names", () => {
  const html = bookingConfirmationHtml({ name: "<script>", serviceName: "Detail & Wash", dateStr: "18/12/2026", timeStr: "10:00",
    preferredHuman: "18/12/2026 10:00", estimatedPrice: "50€", estimatedDuration: "2 hours", addonsHtml: "<em>None</em>" });
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("Detail &amp; Wash"));
  assert.ok(!html.includes("<script>"));
});

test("admin booking sends confirmation to the client and a notice to the owner", async (t) => {
  const previous = { key: process.env.RESEND_API_KEY, from: process.env.RESEND_FROM };
  process.env.RESEND_API_KEY = "test-key";
  process.env.RESEND_FROM = "Prime <bookings@example.com>";
  const messages: { to: string | string[]; subject: string }[] = [];
  t.mock.method(globalThis, "fetch", async (_url: unknown, options?: RequestInit) => {
    messages.push(JSON.parse(String(options?.body)));
    return new Response(JSON.stringify({ id: "test-message" }), { status: 200, headers: { "content-type": "application/json" } });
  });
  try {
    assert.equal(await notifyBooking({ name: "Test Client", email: "client@example.com", phone: "6931234567", vehicle: "Toyota",
      notes: "", date: "2026-12-19", time: "10:00", service: "Wash", addons: [], confirmed: true, price: 30 }), true);
    assert.deepEqual(messages.map((m) => Array.isArray(m.to) ? m.to[0] : m.to).sort(), ["client@example.com", "kimonsmirlianos@gmail.com"]);
    assert.ok(messages.some((m) => m.subject.includes("Booking Confirmed")));
  } finally {
    if (previous.key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = previous.key;
    if (previous.from === undefined) delete process.env.RESEND_FROM; else process.env.RESEND_FROM = previous.from;
  }
});

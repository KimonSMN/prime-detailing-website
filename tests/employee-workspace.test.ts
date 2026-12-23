import test from "node:test";
import assert from "node:assert/strict";
import { employeeProjection, emptyEmployee, validateEmployeeUpdate } from "../server/testingWorkspace";
import { accountProfile, attendanceKey, profileUpdateSchema } from "../server/testingEmployees";
import { reviewCorrection } from "../src/lib/testingEmployeeReview";
import { activeAppointments, appointmentDuration, employeeCalendarDayState, layoutAppointments, scheduleBounds } from "../src/lib/employeeSchedule";
import type { AdminBooking, AdminData } from "../src/lib/testingAdminData";
import { employeeTitles, missingTitleSkills, unassignedTitle, validTitleUpdate } from "../src/lib/employeeTitles";

test("employee titles unlock only with all required approved skills", () => {
  const [junior, senior, juniorPaint, seniorPaint, master, lead] = employeeTitles;
  assert.deepEqual(missingTitleSkills(junior.title, ["Maintenance wash"]), ["Exterior Detailing"]);
  assert.equal(validTitleUpdate(unassignedTitle, junior.title, ["maintenance wash", "exterior detailing"]), true);
  assert.equal(validTitleUpdate(unassignedTitle, senior.title, [...junior.skills]), false);
  assert.equal(validTitleUpdate(unassignedTitle, juniorPaint.title, [...senior.skills]), false);
  assert.equal(validTitleUpdate(unassignedTitle, seniorPaint.title, [...juniorPaint.skills]), false);
  assert.equal(validTitleUpdate(unassignedTitle, master.title, [...seniorPaint.skills]), false);
  assert.equal(validTitleUpdate(unassignedTitle, master.title, [...master.skills]), true);
  assert.equal(validTitleUpdate(unassignedTitle, lead.title, [...lead.skills]), true);
  assert.equal(validTitleUpdate(unassignedTitle, "Invented title", []), false);
  assert.equal(validTitleUpdate("Existing title", "Existing title", []), true);
  assert.equal(validTitleUpdate(junior.title, junior.title, []), false);
});

const booking = (id: string, time: string, status: AdminBooking["status"], extra: Partial<AdminBooking> = {}): AdminBooking => ({
  id, clientId: "client", service: "Wash", addons: [], date: "2026-12-22", time, price: 30,
  duration: "1 hour", estimatedMinutes: 60, status, receipt: false, notes: "Private", ...extra,
});
test("employee calendar marks past dates, Sundays and blocked days", () => {
  const today = "2026-12-23";
  const blocks = ["2026-12-22", "2026-12-25", "2026-12-26"];
  assert.equal(employeeCalendarDayState("2026-12-22", today, blocks), "past");
  assert.equal(employeeCalendarDayState("2026-12-25", today, blocks), "blocked");
  assert.equal(employeeCalendarDayState("2026-12-26", today, blocks), "blocked");
  assert.equal(employeeCalendarDayState("2027-01-02", today, blocks), "available");
  assert.equal(employeeCalendarDayState("2027-01-03", today, blocks), "closed");
  assert.equal(employeeCalendarDayState("2027-01-10", today, ["2027-01-10"]), "blocked");
  assert.equal(employeeCalendarDayState(today, today, blocks), "available");
});
test("employee schedule includes unassigned pending and confirmed appointments without customer details", () => {
  const data = { clients: [{ id: "client", name: "Private", email: "private@example.com", phone: "123", vehicle: "VW" }],
    catalog: [], bookings: [booking("a", "13:00", "Pending", { addonDetails: [{ id: "x", name: "Spray Sealant", price: 30 }] }), booking("b", "14:00", "Confirmed"),
      booking("c", "10:00", "Completed", { assignedTo: "Haris" }),
      booking("d", "11:00", "Completed", { assignedTo: "John" }), booking("e", "15:00", "Confirmed", { hidden: true }),
      booking("f", "12:00", "Completed", { date: "2026-12-21", assignedTo: "Haris" }),
      booking("g", "13:00", "Completed", { date: "2026-12-21", assignedTo: "John" })] } as AdminData;
  const projected = employeeProjection(data, "Haris", "2026-12-22");
  assert.deepEqual(projected.bookings.map(b => b.id), ["a", "b", "c", "d", "f"]);
  assert.deepEqual(activeAppointments(projected.bookings).map(b => b.id), ["a", "b"]);
  assert.ok(projected.clients.every(c => !c.email && !c.phone));
  assert.equal(projected.clients[3].name, "Private");
  assert.equal(projected.clients[4].name, "");
  assert.ok(projected.bookings.every(b => !b.notes));
  assert.deepEqual(projected.bookings[0].addonNames, ["Spray Sealant"]);
  assert.equal(projected.bookings[0].addonDetails, undefined);
});
test("overlapping appointments have separate lanes and bounds include late jobs", () => {
  const bookings = [booking("a", "13:00", "Pending"), booking("b", "13:30", "Confirmed"), booking("c", "21:00", "Confirmed")];
  const layout = layoutAppointments(bookings);
  assert.equal(layout[0].lanes, 2);
  assert.notEqual(layout[0].lane, layout[1].lane);
  assert.equal(layout[2].lanes, 1);
  assert.equal(scheduleBounds(bookings).end, 1320);
});
test("attendance edits are limited to current shifts and new correction requests", () => {
  const original = emptyEmployee();
  const clockIn = new Date().toISOString();
  const next = { ...original, attendance: [{ id: "shift", clockIn, clockOut: null }] };
  assert.equal(validateEmployeeUpdate(original, next), true);
  assert.equal(validateEmployeeUpdate(next, { ...next, attendance: [] }), false);
  assert.equal(validateEmployeeUpdate(next, { ...next, notifications: false }), false);
  assert.equal(validateEmployeeUpdate(next, { ...next, attendance: [...next.attendance, ...next.attendance] }), false);
  const correction = { id: "request", date: "2026-01-01", clockIn: "08:00", clockOut: "16:00", reason: "Missed clock in" };
  assert.equal(validateEmployeeUpdate(original, { ...original, corrections: [correction] }), true);
  assert.equal(validateEmployeeUpdate(original, { ...original, corrections: [{ ...correction, status: "Approved" }] }), false);
});
test("approved corrections use Athens time and cannot replace an active shift", () => {
  const data = { ...emptyEmployee(), corrections: [{ id: "r", date: "2026-07-01", clockIn: "08:00", clockOut: "16:00", reason: "Missed shift" }] };
  const reviewed = reviewCorrection(data, "r", "Approved");
  assert.equal(reviewed.attendance[0].clockIn, "2026-07-01T05:00:00.000Z");
  assert.equal(reviewed.corrections[0].status, "Approved");
  assert.throws(() => reviewCorrection(reviewed, "r", "Approved"));
  assert.throws(() => reviewCorrection({ ...data, attendance: [{ id: "a", clockIn: "2026-07-01T05:00:00.000Z", clockOut: null }] }, "r", "Approved"));
  assert.equal(reviewCorrection(data, "r", "Rejected").attendance.length, 0);
});
test("legacy employee is preserved and work schedules are validated", () => {
  const haris = { id: "id", email: "staff@example.com", app_metadata: { employee_name: "Haris" } };
  assert.equal(attendanceKey(haris), "Haris");
  assert.equal(attendanceKey({ id: "other" }), "other");
  const profile = accountProfile(haris);
  assert.equal(profile.skills.length, 3);
  assert.equal(profileUpdateSchema.safeParse(profile).success, true);
  assert.equal(profileUpdateSchema.safeParse({ ...profile, endTime: "07:00" }).success, false);
  assert.equal(profileUpdateSchema.safeParse({ ...profile, workDays: [0, 0] }).success, false);
});

test("employees cannot access owner management or approve corrections", async () => {
  const { default: handler } = await import("../server/entries/testing-workspace");
  const originalFetch = globalThis.fetch;
  const oldUrl = process.env.SUPABASE_URL;
  const oldKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes("/auth/v1/user")) {
      assert.equal(new Headers(init?.headers).get("Authorization"), "Bearer employee-token");
      return Response.json({ id: "00000000-0000-4000-8000-000000000001", email: "staff@example.com",
        app_metadata: { workspace_role: "employee", employee_name: "Haris" } });
    }
    if (url.includes("/rest/v1/testing_workspace_meta")) return Response.json([]);
    throw new Error("Unexpected request");
  };
  try {
    for (const request of [
      { method: "GET", query: { view: "employees" } },
      { method: "POST", query: {}, body: { employeeManagement: { action: "correction", status: "Approved" } } },
    ]) {
      let status = 200;
      const response = { setHeader() {}, status(code: number) { status = code; return this; }, json() { return this; } };
      await handler({ ...request, headers: { authorization: "Bearer employee-token" } } as any, response as any);
      assert.equal(status, 403);
    }
  } finally {
    globalThis.fetch = originalFetch;
    if (oldUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = oldUrl;
    if (oldKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = oldKey;
  }
});

test("schedule durations show hours and remaining minutes", () => {
  assert.equal(appointmentDuration(booking("a", "08:00", "Confirmed", { estimatedMinutes: 120 })), "2 hours");
  assert.equal(appointmentDuration(booking("b", "08:00", "Pending", { estimatedMinutes: 90 })), "1 hour 30 minutes");
  assert.equal(appointmentDuration(booking("c", "08:00", "Pending", { estimatedMinutes: 45 })), "45 minutes");
  assert.equal(appointmentDuration(booking("d", "08:00", "Pending", { estimatedMinutes: undefined, duration: "Custom" })), "Custom");
});

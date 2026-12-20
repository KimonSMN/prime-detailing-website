import test from "node:test";
import assert from "node:assert/strict";

test("client booking rejects an admin hold and saves a free slot through the atomic writer", async () => {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  process.env.RESEND_API_KEY = "test-key";
  process.env.RESEND_FROM = "test@example.com";
  process.env.ADMIN_EMAIL = "owner@example.com";
  const originalFetch = globalThis.fetch;
  let occupied = true, conflictOnSave = false, writes = 0, emails = 0;
  let saved: any;
  const resolvedContacts: { email: string; phone: string }[] = [];
  const recipients: string[] = [];
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { "content-type": "application/json" },
  });
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const table = url.pathname.split("/").pop();
    if (url.hostname.includes("resend")) {
      emails++;
      const body = JSON.parse(String(init?.body));
      recipients.push(...(Array.isArray(body.to) ? body.to : [body.to]));
      return json({ id: "email" });
    }
    if (table === "testing_workspace_resolve_client") {
      resolvedContacts.push(JSON.parse(String(init?.body)).p);
      return json("00000000-0000-4000-8000-000000000001");
    }
    if (table === "testing_workspace_apply") {
      writes++;
      saved = JSON.parse(String(init?.body)).p_changes[0].value;
      return conflictOnSave ? json({ message: "Appointment slot is no longer available", code: "P0001" }, 400) : json(null);
    }
    const services = [
      { id: "svc", name: "Wash", base_price: 30, duration_min: 60 },
      { id: "long", name: "Detail", base_price: 120, duration_min: 180 },
      { id: "zero", name: "No extra time", base_price: 10, duration_min: 0 },
    ];
    if (table === "service") {
      const select = url.searchParams.get("select");
      const selected = services.find((s) => url.searchParams.get("id") === "eq." + s.id) ?? services[0];
      if (select === "name,duration_min") return json([selected]);
      if (select === "name,base_price,duration_min") return json(selected);
      return json(services);
    }
    if (table === "booking") return json(occupied ? [{ id: "b", preferred_at: "2030-01-07T06:00:00Z", status: "confirmed" }] : []);
    if (table === "booking_service") return json(occupied ? [{ booking_id: "b", service_id: "long", quantity: 1 }] : []);
    if (table === "testing_workspace_meta") return json(occupied ? [{ entity_id: "b", payload: { occupiedUntil: "2030-01-07T09:00:00Z" } }] : []);
    if (["addon", "booking_addon", "scheduled_booking_availability", "admin_block"].includes(table ?? "")) return json([]);
    throw new Error("Unexpected request " + url.pathname);
  };
  try {
    const { default: handler } = await import("../api/book");
    const { default: availability } = await import("../api/booking-availability");
    let calendar: any;
    const calendarResponse = { setHeader() {}, status() { return this; }, json(value: unknown) { calendar = value; return this; } };
    await availability({ method: "GET", query: { from: "2030-01-07", to: "2030-01-08" } } as any, calendarResponse as any);
    assert.deepEqual(calendar, { days: { "2030-01-07": ["08:00", "09:00", "10:00"] } });
    async function request(at: string, serviceId = "svc") {
      let status = 200, body: any;
      const res = { status(n: number) { status = n; return this; }, json(value: unknown) { body = value; return this; } };
      await handler({ method: "POST", body: { name: "Test", email: "client@example.com", phone: "6939949788",
        preferred_at: at, serviceId, addonIds: [] } } as any, res as any);
      return { status, body };
    }
    assert.equal((await request("2030-01-07T08:00:00Z")).status, 409);
    assert.equal(writes, 0);
    occupied = false;
    assert.equal((await request("2030-01-07T09:00:00Z")).status, 200);
    assert.equal(writes, 1);
    assert.equal(saved.capacity, 1);
    assert.equal(saved.occupiedUntil, "2030-01-07T10:00:00.000Z");
    assert.equal(emails, 2);
    assert.equal((await request("2030-01-07T10:00:00Z", "zero")).status, 200);
    assert.equal(saved.estimatedMinutes, 0);
    assert.equal(saved.occupiedUntil, saved.preferredAt);
    assert.equal(emails, 4);
    assert.equal((await request("2030-01-07T15:00:00Z", "long")).status, 200); // 17:00–20:00
    assert.equal((await request("2030-01-07T17:00:00Z", "long")).status, 400); // would finish after closing
    assert.equal((await request("2030-01-07T17:00:00Z")).status, 200); // 19:00–20:00
    assert.equal(emails, 8);
    conflictOnSave = true;
    assert.equal((await request("2030-01-07T09:00:00Z")).status, 409);
    assert.equal(emails, 8);
    conflictOnSave = false;
    for (let i = 0; i < 2; i++) {
      let status = 200;
      const res = { status(n: number) { status = n; return this; }, json() { return this; } };
      await handler({ method: "POST", body: { name: "Test", email: i ? " ADMIN " : "admin",
        phone: "6939949788", preferred_at: "2030-01-07T09:00:00Z", serviceId: "svc", addonIds: [] } } as any, res as any);
      assert.equal(status, 200);
      assert.match(resolvedContacts.at(-1)!.email, /^admin-booking-\d+-[a-f0-9]+@internal\.invalid$/);
    }
    assert.notEqual(resolvedContacts.at(-1)!.email, resolvedContacts.at(-2)!.email);
    assert.deepEqual(recipients.slice(-2), ["owner@example.com", "owner@example.com"]);
  } finally { globalThis.fetch = originalFetch; }
});

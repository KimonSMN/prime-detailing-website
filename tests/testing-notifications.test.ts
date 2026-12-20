import test from "node:test";
import assert from "node:assert/strict";
import { notifyBooking } from "../server/testingNotifications";
import { OWNER_EMAIL } from "../src/lib/bookingContact";

test("admin suppression sends to the owner only", async () => {
  const originalFetch = globalThis.fetch;
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.RESEND_FROM;
  const recipients: string[] = [];
  process.env.RESEND_API_KEY = "test-key";
  process.env.RESEND_FROM = "test@example.com";
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(String(options?.body));
    recipients.push(...(Array.isArray(body.to) ? body.to : [body.to]));
    return new Response(JSON.stringify({ id: "test" }), { status: 200 });
  };
  const booking = { name: "Test", email: "client@example.com", phone: "123", vehicle: "Test car",
    notes: "", date: "2030-01-07", time: "08:00", service: "Wash", addons: [] };
  try {
    assert.equal(await notifyBooking({ ...booking, suppressClient: true }), true);
    assert.deepEqual(recipients, [OWNER_EMAIL]);
    recipients.length = 0;
    assert.equal(await notifyBooking({ ...booking, email: "admin-booking-123-abc@internal.invalid" }), true);
    assert.deepEqual(recipients, [OWNER_EMAIL]);
    recipients.length = 0;
    assert.equal(await notifyBooking(booking), true);
    assert.deepEqual(recipients, [OWNER_EMAIL, booking.email]);
  } finally {
    globalThis.fetch = originalFetch;
    if (oldKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = oldKey;
    if (oldFrom === undefined) delete process.env.RESEND_FROM; else process.env.RESEND_FROM = oldFrom;
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formatInTimeZone } from "date-fns-tz";
import { initialStudio as catalog } from "../server/studioSeed";
import {
  estimate,
  includedTreatments,
  published,
  sizes,
  studioSchema,
  testingServiceGroups,
} from "../src/lib/studioCatalog";
import { studioWindows, fitsCalendar, studioMonth } from "../server/studioBooking";
import { serverSupabase } from "../server/testingWorkspaceAuth";
import booking from "../server/entries/testing-booking";
import adminAvailability from "../server/entries/testing-admin-availability";

test("four bilingual categories, all services and standalone surface enquiries", () => {
  assert.equal(catalog.categories.length, 4);
  assert.equal(catalog.items.filter((t) => t.surface && t.mode === "quote").length, 14);
  assert.equal(catalog.items.filter((t) => !t.surface && t.mode !== "upgrade").length, 16);
  for (const t of catalog.items) {
    assert.ok(t.nameEl && t.descriptionEl);
    assert.equal(t.included.split("\n").length, t.includedEl.split("\n").length);
    assert.equal(t.minutes, null);
  }
  const translations = ["en", "el"].map((l) =>
    JSON.parse(readFileSync("src/i18n/locales/" + l + "/studio.json", "utf8")),
  );
  assert.deepEqual(Object.keys(translations[0]).sort(), Object.keys(translations[1]).sort());
  assert.notEqual(translations[0].quote, translations[1].quote);
});

test("testing services and booking share two public categories and keep paint services enquiry-only", () => {
  const groups = testingServiceGroups(catalog);
  assert.deepEqual(
    groups.map((group) => group.id),
    ["auto", "correction"],
  );
  assert.deepEqual([...new Set(groups[0].items.map((item) => item.category))], ["auto"]);
  assert.deepEqual([...new Set(groups[1].items.map((item) => item.category))], ["correction", "ceramic"]);
  assert.ok(groups[0].items.some((item) => item.id === "signature-detail"));
  assert.ok(groups[1].items.some((item) => item.id === "elite"));
  const edited = structuredClone(catalog);
  for (const id of ["single", "elite"]) {
    Object.assign(edited.items.find((item) => item.id === id)!, { mode: "appointment", minutes: 120 });
    assert.equal(estimate(studioSchema.parse(edited), id, "small", []).bookable, false);
  }
});

test("vehicle prices, upgrade totals and labour estimates are independent from reserved time", () => {
  for (const [id, prices] of Object.entries({
    "signature-detail": [130, 150, 170],
    "exterior-premium": [200, 230, 260],
    "interior-premium": [220, 260, 300],
    complete: [380, 450, 520],
  }))
    assert.deepEqual(
      sizes.map((size) => estimate(catalog, id, size, []).price),
      prices,
    );
  const selection = estimate(catalog, "signature-detail", "medium", ["windscreen", "fabric"]);
  assert.equal(selection.price, 310);
  assert.equal(selection.minutes, null);
  assert.equal(selection.bookable, false);
  assert.equal(selection.service.labour, "3");
  assert.equal(estimate(catalog, "enhancement", "large", ["elite-upgrade"]).price, 1550);
  assert.equal(estimate(catalog, "ultimate", "small", []).price, 2250);
  assert.equal(estimate(catalog, "bespoke", "large", []).service.mode, "consultation");
  assert.equal(estimate(catalog, "restoration", "large", ["elite", "glass", "wheels"]).price, 2350);
});

test("reject duplicates, overlapping scopes, unavailable upgrades and included components", () => {
  for (const ids of [
    ["glass", "windscreen"],
    ["wheels", "wheel-faces"],
    ["front-leather", "leather"],
    ["elite", "essential"],
    ["trim", "trim"],
  ])
    assert.throws(() => estimate(catalog, "single", "medium", ids), /Invalid upgrade/);
  assert.throws(() => estimate(catalog, "ultimate", "large", ["glass"]));
  assert.throws(() => estimate(catalog, "interior-premium", "large", ["wheels"]));
  assert.throws(() => estimate(catalog, "elite-upgrade", "small", []));
  const changed = structuredClone(catalog);
  changed.items.find((t) => t.id === "ultimate")!.upgrades.push("glass");
  assert.equal(studioSchema.safeParse(changed).success, false);
  changed.categories.find((c) => c.id === "ceramic")!.active = false;
  assert.throws(() => estimate(changed, "gloss", "large", ["essential"]));
  assert.equal(published(changed).categories.length, 3);
});

test("admin price and time edits take effect without mutating saved estimates", () => {
  const changed = structuredClone(catalog);
  const service = changed.items.find((t) => t.id === "signature-detail")!;
  const old = estimate(catalog, service.id, "small", []);
  service.mode = "appointment";
  assert.equal(studioSchema.safeParse(changed).success, false);
  service.minutes = 180;
  service.sizes![0] = 142.25;
  const parsed = studioSchema.parse(changed);
  const current = estimate(parsed, service.id, "small", []);
  assert.equal(old.price, 130);
  assert.equal(current.price, 142.25);
  assert.equal(current.bookable, true);
  assert.equal(estimate(parsed, service.id, "small", ["glass"]).bookable, false);
  parsed.items.find((t) => t.id === "glass")!.minutes = 0;
  assert.equal(estimate(parsed, service.id, "small", ["glass"]).bookable, true);
  service.minutes = 601;
  assert.equal(estimate(changed, service.id, "small", []).bookable, false);
});

test("manual work spans quiet hours, night and Sunday and rejects intervening blocks or bookings", () => {
  const saturday = "2090-01-07"; // Saturday in Athens
  assert.equal(new Date(saturday).getUTCDay(), 6);
  assert.equal(studioWindows("2090-01-08", 60, true).length, 0);
  assert.equal(studioWindows(saturday, 720, false).length, 0);
  const choices = studioWindows(saturday, 720, true);
  assert.ok(!choices.some((w) => ["15:00", "16:00", "20:00"].includes(w.time)));
  const slot = choices.find((w) => w.time === "14:00")!;
  assert.equal(formatInTimeZone(slot.occupiedUntil, "Europe/Athens", "yyyy-MM-dd HH:mm"), "2090-01-09 18:00");
  const block = { start: Date.parse("2090-01-09T08:00:00Z"), end: Date.parse("2090-01-09T09:00:00Z") };
  assert.equal(fitsCalendar(slot, [], [block]), false);
  assert.equal(fitsCalendar(slot, [block], []), false);
  assert.equal(fitsCalendar(slot, [], []), true);
  assert.throws(() => studioWindows("2090-02-31", 60, true));
});

test("testing API enforces revision, catalogue prices, quotation routing and pending reservations", async (t) => {
  const originalFetch = globalThis.fetch;
  const env = { ...process.env };
  t.after(() => {
    globalThis.fetch = originalFetch;
    process.env = env;
  });
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  delete process.env.RESEND_API_KEY;
  let revision = "first";
  let saved = structuredClone(catalog);
  let quote: Record<string, unknown> | undefined;
  const bookings: Record<string, unknown>[] = [];
  let blocks: { start_at: string; minutes: number }[] = [];
  globalThis.fetch = async (url, init) => {
    const u = new URL(String(url));
    const data = init?.body ? JSON.parse(String(init.body)) : {};
    if (u.pathname.endsWith("/auth/v1/user"))
      return Response.json({ id: "test", app_metadata: { workspace_role: "admin" } });
    if (u.pathname.endsWith("/testing_workspace_public_book")) {
      bookings.push(data.p_booking);
      return Response.json({ id: data.p_booking.requestId, created: true });
    }
    if (u.pathname.endsWith("/testing_workspace_meta")) {
      if (u.searchParams.get("select") === "entity_id,payload") {
        return Response.json([
          {
            entity_id: "legacy-paint",
            payload: {
              testingManaged: true,
              enabled: true,
              type: "service",
              category: "paint",
              name: "Paint Correction",
              price: 250,
            },
          },
        ]);
      }
      if (init?.method === "POST") {
        quote = data.payload;
        return Response.json([]);
      }
      if (u.searchParams.get("entity_id")?.startsWith("eq.quote:")) {
        if (init?.method === "PATCH") {
          quote = data.payload;
          return Response.json([]);
        }
        return Response.json([{ payload: quote }]);
      }
      if (init?.method === "PATCH") {
        saved = data.payload;
        revision = data.updated_at;
        return Response.json([{ updated_at: revision }]);
      }
      return Response.json({ payload: saved, updated_at: revision });
    }
    if (u.pathname.endsWith("/admin_block")) return Response.json(blocks);
    if (u.pathname.endsWith("/service") && u.searchParams.get("select")?.startsWith("id,name,base_price"))
      return Response.json([{ id: "legacy-paint", name: "Paint Correction", base_price: 250, duration_min: 120 }]);
    if (/\/(booking|service|addon)$/.test(u.pathname)) return Response.json([]);
    throw new Error("Unexpected request " + u.pathname);
  };
  async function send(body: unknown, query = {}) {
    let code = 0;
    const res = {
      setHeader() {},
      status(value: number) {
        code = value;
        return this;
      },
      json() {},
    };
    await booking(
      { headers: { authorization: "Bearer demo" }, method: "POST", body, query } as Parameters<typeof booking>[0],
      res as unknown as Parameters<typeof booking>[1],
    );
    return code;
  }
  const month = await studioMonth(serverSupabase(), "2090-01", 180);
  assert.equal(Object.keys(month).length, 31);
  assert.equal(month["2090-01-08"].times.length, 0);
  assert.equal(month["2090-01-09"].times.find((s) => s.time === "14:00")?.until, "2090-01-09 19:00");
  assert.ok(!month["2090-01-09"].times.some((s) => s.time === "16:00" || s.time === "18:00"));
  await assert.rejects(studioMonth(serverSupabase(), "2090-13", 180), /Invalid month/);
  blocks = [{ start_at: "2090-01-09T06:00:00Z", minutes: 720 }];
  const preferred = await studioMonth(serverSupabase(), "2090-01", null);
  assert.equal(preferred["2090-01-08"].status, "closed");
  assert.equal(preferred["2090-01-09"].status, "full");
  assert.deepEqual(preferred["2090-01-09"].times, []);
  let adminStatus = 0;
  let adminCalendar: { days?: typeof month } = {};
  await adminAvailability(
    {
      headers: { authorization: "Bearer demo" },
      method: "GET",
      query: { month: "2090-01", durationMinutes: "180" },
    } as Parameters<typeof adminAvailability>[0],
    {
      setHeader() {},
      status(code: number) {
        adminStatus = code;
        return this;
      },
      json(value: typeof adminCalendar) {
        adminCalendar = value;
      },
    } as unknown as Parameters<typeof adminAvailability>[1],
  );
  assert.equal(adminStatus, 200);
  assert.equal(adminCalendar.days?.["2090-01-09"].status, "full");
  assert.equal(adminCalendar.days?.["2090-01-08"].status, "closed");
  assert.ok(adminCalendar.days?.["2090-01-11"].times.length);
  // A full-day service may not fit even though the day still has free time.
  blocks = [{ start_at: "2090-01-11T06:00:00Z", minutes: 60 }];
  const shortService = await studioMonth(serverSupabase(), "2090-01", 180, true);
  assert.ok(shortService["2090-01-11"].times.some((slot) => slot.time === "17:00"));
  assert.ok(!shortService["2090-01-11"].times.some((slot) => slot.time === "18:00"));
  const longService = await studioMonth(serverSupabase(), "2090-01", 600, true);
  assert.equal(longService["2090-01-11"].status, "limited");
  assert.deepEqual(longService["2090-01-11"].times, []);
  const past = await studioMonth(serverSupabase(), "2000-01", null);
  assert.equal(past["2000-01-03"].status, "closed");
  blocks = [];
  const base = {
    requestId: crypto.randomUUID(),
    revision,
    serviceId: "enhancement",
    addonIds: ["elite-upgrade"],
    name: "Preview",
    phone: "000",
    email: "test@example.org",
    vehicle: "Example",
    size: "medium",
    price: 1,
  };
  const signatureQuote = {
    ...base,
    requestId: crypto.randomUUID(),
    serviceId: "signature-detail",
    addonIds: [],
    action: "quote",
    date: "2090-01-09",
  };
  assert.equal(estimate(catalog, "signature-detail", "small", []).calendarMinutes, 180);
  assert.equal(await send({ ...signatureQuote, time: "19:00" }), 409);
  assert.equal(await send({ ...signatureQuote, time: "18:00" }), 409);
  assert.equal(await send({ ...signatureQuote, time: "17:00" }), 201);
  const appointment = { date: "2090-01-09", time: "08:00", action: "book" };
  assert.equal(await send({ ...base, ...appointment }), 400);
  assert.equal(await send({ ...base, action: "quote", addonIds: ["trim"] }), 400);
  assert.equal(await send({ ...base, action: "quote" }), 201);
  assert.equal(quote?.price, 1550);
  assert.equal(bookings.length, 0);
  assert.equal(
    await send({ ...appointment, requestId: base.requestId, action: "schedule", minutes: 960, price: 1550 }),
    201,
  );
  assert.equal(quote?.status, "scheduled");
  assert.equal(bookings[0].status, "Pending");
  assert.ok(Number(bookings[0].durationMinutes) > 960);
  const edited = structuredClone(catalog);
  Object.assign(edited.items[0], { mode: "appointment", minutes: 160, sizes: [130, 152, 170] });
  assert.equal(await send({ action: "save", catalog: edited, revision }), 200);
  assert.equal(await send({ ...base, action: "quote" }), 409);
  assert.equal(
    await send({
      ...base,
      ...appointment,
      revision,
      requestId: crypto.randomUUID(),
      serviceId: "signature-detail",
      addonIds: [],
    }),
    201,
  );
  assert.equal(bookings[1].price, 152);
  assert.equal(bookings[1].estimatedMinutes, 160);
  assert.equal(
    await send({
      ...base,
      ...appointment,
      revision,
      size: undefined,
      requestId: crypto.randomUUID(),
      serviceId: "signature-detail",
      addonIds: [],
    }),
    201,
  );
  assert.equal(bookings[2].price, 130);
  assert.equal(bookings[2].vehicleSize, undefined);
  const enquiryId = crypto.randomUUID();
  const enquiry = { ...base, requestId: enquiryId, serviceId: "legacy-paint", addonIds: [] };
  assert.equal(await send({ ...enquiry, ...appointment }, { legacy: "1" }), 400);
  assert.equal(await send({ ...enquiry, action: "enquire" }, { legacy: "1" }), 201);
  assert.equal(quote?.status, "open");
  assert.equal(quote?.source, "legacy");
  assert.equal(bookings.length, 3);
  assert.equal(await send({ ...appointment, requestId: enquiryId, action: "schedule", minutes: 120, price: 250 }), 201);
  assert.equal(quote?.status, "scheduled");
  assert.equal(bookings[3].service, "Paint Correction");
  const disabled = structuredClone(saved);
  disabled.items.find((item) => item.id === "signature-detail")!.active = false;
  assert.equal(await send({ action: "save", catalog: disabled, revision }), 200);
  assert.ok(testingServiceGroups(saved, true).some((g) => g.items.some((item) => item.id === "signature-detail")));
  assert.ok(
    !testingServiceGroups(published(saved)).some((g) => g.items.some((item) => item.id === "signature-detail")),
  );
  assert.throws(() => estimate(saved, "signature-detail", "small", []), /Invalid service/);
  disabled.items.find((item) => item.id === "signature-detail")!.active = true;
  assert.equal(await send({ action: "save", catalog: disabled, revision }), 200);
  assert.ok(testingServiceGroups(published(saved)).some((g) => g.items.some((item) => item.id === "signature-detail")));
  const savedEnquiry = {
    ...base,
    revision,
    requestId: crypto.randomUUID(),
    serviceId: "signature-detail",
    addonIds: ["glass"],
    action: "quote",
  };
  assert.equal(await send(savedEnquiry), 201);
  const deleted = structuredClone(saved);
  for (const id of ["signature-detail", "glass"]) {
    Object.assign(deleted.items.find((item) => item.id === id)!, { active: false, archived: true });
  }
  assert.equal(await send({ action: "save", catalog: deleted, revision }), 200);
  assert.ok(!testingServiceGroups(saved, true).some((g) => g.items.some((item) => item.id === "signature-detail")));
  assert.ok(!published(saved).items.some((item) => item.id === "glass"));
  assert.throws(() => estimate(saved, "single", "small", ["glass"]), /Invalid upgrade/);
  assert.equal(
    await send({ ...appointment, requestId: savedEnquiry.requestId, action: "schedule", minutes: 180, price: 250 }),
    201,
  );
  assert.equal(bookings.at(-1)?.service, "Signature Detail");
});

test("package details expand the included work without adding it to the estimate", () => {
  for (const [id, components] of Object.entries({
    "new-car": ["single"],
    enhancement: ["two"],
    ultimate: ["interior-premium", "three"],
    bespoke: ["interior-premium", "restoration"],
  })) {
    const { service, price, addons } = estimate(catalog, id, "medium", []);
    assert.deepEqual(
      includedTreatments(catalog, service).map((s) => s.id),
      components,
    );
    assert.equal(price, service.price);
    assert.deepEqual(addons, []);
  }
});

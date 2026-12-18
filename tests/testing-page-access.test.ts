import test from "node:test";
import assert from "node:assert/strict";
import pageAccess from "../server/entries/testing-page-access";
import booking from "../server/entries/testing-booking";

test("testing page and booking endpoints require a verified admin", async () => {
  const originalFetch = globalThis.fetch;
  const previousUrl = process.env.SUPABASE_URL;
  const previousKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-key";
  globalThis.fetch = async (_url, init) => {
    const headers = new Headers(init?.headers);
    const token = headers.get("Authorization");
    if (token !== "Bearer admin-token" && token !== "Bearer employee-token") {
      return Response.json({ message: "Invalid token" }, { status: 401 });
    }
    const admin = token === "Bearer admin-token";
    return Response.json({ id: "00000000-0000-4000-8000-000000000001",
      app_metadata: admin ? { workspace_role: "admin" } : { workspace_role: "employee", employee_name: "Haris" } });
  };
  try {
    async function invoke(handler: typeof pageAccess, token?: string) {
      let status = 200;
      let body: unknown;
      const response = { setHeader() {}, status(code: number) { status = code; return this; },
        json(value: unknown) { body = value; return this; } };
      await handler({ method: "GET", headers: token ? { authorization: "Bearer " + token } : {}, query: {} } as any, response as any);
      return { status, body };
    }
    for (const handler of [pageAccess, booking]) {
      assert.equal((await invoke(handler)).status, 401);
      assert.equal((await invoke(handler, "invalid-token")).status, 401);
      assert.equal((await invoke(handler, "employee-token")).status, 403);
    }
    assert.equal((await invoke(pageAccess, "admin-token")).status, 200);
  } finally {
    globalThis.fetch = originalFetch;
    if (previousUrl === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY; else process.env.SUPABASE_SERVICE_ROLE_KEY = previousKey;
  }
});

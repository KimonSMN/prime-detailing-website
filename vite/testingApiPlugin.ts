import type { Plugin } from "vite";
import type { IncomingMessage, ServerResponse } from "node:http";
import { loadEnv } from "vite";

export function testingApiPlugin(mode: string): Plugin {
  return {
    name: "testing-api",
    apply: "serve",
    configureServer(server) {
      const env = loadEnv(mode, process.cwd(), "");
      for (const key of ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "TESTING_WORKSPACE_ENABLED", "RESEND_API_KEY", "RESEND_FROM", "ADMIN_EMAIL"]) {
        if (env[key] && !process.env[key]) process.env[key] = env[key];
      }
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next: () => void) => {
        const url = new URL(req.url ?? "/", "http://localhost");
        if (!["/api/testing-booking", "/api/testing-workspace", "/api/testing-admin-availability"].includes(url.pathname)) { next(); return; }
        const reply = (status: number, body: unknown) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          res.end(JSON.stringify(body));
        };
        try {
          let body: unknown;
          if (req.method === "POST") {
            let input = "";
            for await (const chunk of req) {
              input += chunk.toString();
              if (Buffer.byteLength(input) > 1024 * 1024) { reply(413, { error: "Request too large." }); return; }
            }
            try { body = JSON.parse(input); } catch { reply(400, { error: "Invalid JSON." }); return; }
          }
          const mod = await server.ssrLoadModule(url.pathname + ".ts");
          const request = Object.assign(req, { body, query: Object.fromEntries(url.searchParams) });
          const response = {
            setHeader: (name: string, value: string) => res.setHeader(name, value),
            status(code: number) { res.statusCode = code; return this; },
            json(data: unknown) { reply(res.statusCode, data); },
          };
          await mod.default(request, response);
          if (!res.writableEnded) reply(500, { error: "No response from testing API." });
        } catch {
          if (!res.writableEnded) reply(500, { error: "Could not run testing API." });
        }
      });
    },
  };
}

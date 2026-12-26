import type { Plugin } from "vite";
import { eachDayOfInterval, endOfMonth, format, isValid, parseISO } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { bookingEstimate, published, sizes } from "../src/lib/studioCatalog";
import { studioWindows } from "./studioBooking";
import { initialStudio } from "./studioSeed";

export function testingPreview(): Plugin {
  const catalog = published(initialStudio);
  return {
    name: "local-testing-catalogue",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__testing-preview/catalog", (req, res) => {
        res.setHeader("Content-Type", "application/json");
        res.setHeader("Cache-Control", "no-store");
        if (req.method !== "GET") {
          res.statusCode = 405;
          res.end(JSON.stringify({ error: "Local preview is read-only." }));
          return;
        }
        try {
          const query = new URL(req.url ?? "/", "http://localhost").searchParams;
          const month = query.get("month");
          if (!month) {
            res.end(JSON.stringify({ catalog, revision: "local-preview" }));
            return;
          }
          const start = parseISO(month + "-01");
          if (!/^\d{4}-\d{2}$/.test(month) || !isValid(start)) throw new Error("Invalid month.");
          const size = sizes.find((value) => value === query.get("size"));
          const ids = (query.get("addonIds") ?? "").split(",").filter(Boolean);
          const selection = bookingEstimate(catalog, query.get("serviceId") ?? "", size, ids);
          if (!selection.canUseCalendar) throw new Error("Invalid appointment");
          const days = Object.fromEntries(
            eachDayOfInterval({ start, end: endOfMonth(start) }).map((day) => {
              const date = format(day, "yyyy-MM-dd");
              const times = studioWindows(date, selection.calendarMinutes, false).map((slot) => ({
                time: slot.time,
                until: formatInTimeZone(slot.occupiedUntil, "Europe/Athens", "yyyy-MM-dd HH:mm"),
              }));
              return [date, { status: times.length ? "open" : "closed", times }];
            }),
          );
          res.end(JSON.stringify({ days }));
        } catch {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: "Invalid preview selection." }));
        }
      });
    },
  };
}

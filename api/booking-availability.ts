import type { VercelRequest, VercelResponse } from "@vercel/node";
import { readBookedWindows } from "../server/bookedWindows";
import { allRows } from "../server/testingWorkspace";
import { serverSupabase } from "../server/testingWorkspaceAuth";
import { busyHours, calendarRange } from "../server/publicBookingAvailability";

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed." });
  const from = String(req.query.from ?? ""), to = String(req.query.to ?? "");
  let range: ReturnType<typeof calendarRange>;
  try { range = calendarRange(from, to); }
  catch { return res.status(400).json({ error: "Invalid date range." }); }
  try {
    const db = serverSupabase();
    const [bookings, blocks] = await Promise.all([
      readBookedWindows(db, range.end.toISOString()), allRows(db, "admin_block", "start_at,minutes"),
    ]);
    const windows = [...bookings, ...blocks.map((b) => ({
      start: Date.parse(b.start_at), end: Date.parse(b.start_at) + Number(b.minutes) * 60000,
    }))].filter((w) => w.start < +range.end && w.end > +range.start);
    return res.status(200).json({ days: busyHours(from, to, windows) });
  } catch (error) {
    console.error("Could not load booking availability", error);
    return res.status(503).json({ error: "Could not load availability. Please try again." });
  }
}

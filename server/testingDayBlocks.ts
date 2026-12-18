import { addDays, format, parseISO } from "date-fns";
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { allRows } from "./testingWorkspace";
import { serverSupabase } from "./testingWorkspaceAuth";

const zone = "Europe/Athens";
type Db = ReturnType<typeof serverSupabase>;
export function dayBlockRange(date: string) {
  const day = parseISO(date);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(day.getTime()) || format(day, "yyyy-MM-dd") !== date)
    throw new Error("Invalid date.");
  const start = zonedTimeToUtc(date + "T00:00:00", zone);
  const end = zonedTimeToUtc(format(addDays(day, 1), "yyyy-MM-dd") + "T00:00:00", zone);
  return { start: start.toISOString(), minutes: (end.getTime() - start.getTime()) / 60000 };
}
export async function listDayBlocks(db: Db) {
  const rows = await allRows(db, "admin_block", "start_at,minutes");
  return rows.flatMap(row => {
    const date = formatInTimeZone(row.start_at, zone, "yyyy-MM-dd");
    const range = dayBlockRange(date);
    return Date.parse(row.start_at) === Date.parse(range.start) && Number(row.minutes) === range.minutes ? [date] : [];
  }).sort();
}
export async function changeDayBlock(db: Db, date: string, blocked: boolean) {
  const range = dayBlockRange(date);
  if (blocked) {
    if ((await listDayBlocks(db)).includes(date)) return;
    const { error } = await db.from("admin_block").insert({ start_at: range.start, minutes: range.minutes });
    if (error) throw error;
  } else {
    const { error } = await db.from("admin_block").delete().eq("start_at", range.start).eq("minutes", range.minutes);
    if (error) throw error;
  }
}

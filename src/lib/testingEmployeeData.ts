import { subDays } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { dateKey, makeId } from "./testingAdminData";
import { hasApprovedSkill, titleSkills } from "./employeeTitles";

export type AttendanceEntry = { id: string; clockIn: string; clockOut: string | null };
export type CorrectionRequest = { id: string; date: string; clockIn: string; clockOut: string; reason: string; status?: "Approved" | "Rejected" };
export type EmployeeProfile = {
  id: string;
  name: string;
  email: string;
  title: string;
  status: "Active" | "Inactive";
  skills: string[];
  skillRequests: string[];
  workDays: number[];
  startTime: string;
  endTime: string;
};
const existingSkills = ["Maintenance wash", "Exterior detailing", "Interior detailing", "Paint correction", "Ceramic coating", "Glass coating", "Wheel coating", "Leather care"];
export const skillOptions = [...existingSkills, ...titleSkills.filter(skill => !hasApprovedSkill(existingSkills, skill))];
export const weekDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export function defaultEmployeeProfile(id: string, name: string, email: string): EmployeeProfile {
  return { id, name, email, title: "Detailing Technician", status: "Active", skills: [], skillRequests: [],
    workDays: [0, 1, 2, 3, 4], startTime: "08:00", endTime: "16:00" };
}
export type EmployeeData = {
  attendance: AttendanceEntry[];
  corrections: CorrectionRequest[];
  notifications: boolean;
};

const key = "prime-testing-employee-data-v1";
const passwordKey = "prime-testing-employee-password-v1";

function seedEmployeeData(): EmployeeData {
  const now = new Date();
  const attendance: AttendanceEntry[] = [];
  for (let offset = 1; attendance.length < 80; offset++) {
    const day = subDays(now, offset);
    if (day.getDay() === 0 || day.getDay() === 6) continue;
    const date = dateKey(day);
    attendance.push({ id: "attendance-" + date, clockIn: new Date(date + "T08:00:00").toISOString(), clockOut: new Date(date + "T16:00:00").toISOString() });
  }
  const start = new Date(now);
  start.setHours(8, 0, 0, 0);
  const clockIn = start.getTime() < now.getTime() ? start : new Date(Math.max(new Date(dateKey(now) + "T00:00:00").getTime(), now.getTime() - 30 * 60000));
  attendance.unshift({ id: makeId(), clockIn: clockIn.toISOString(), clockOut: null });
  return { attendance, corrections: [], notifications: true };
}

export function loadEmployeeData(): EmployeeData {
  try {
    const raw = sessionStorage.getItem(key);
    if (raw) {
      const data = JSON.parse(raw) as EmployeeData;
      if (Array.isArray(data.attendance) && Array.isArray(data.corrections)) return data;
    }
  } catch { /* Use the sample record if storage is unavailable. */ }
  return seedEmployeeData();
}
export function saveEmployeeData(data: EmployeeData) {
  try { sessionStorage.setItem(key, JSON.stringify(data)); } catch { /* Storage may be disabled. */ }
}
export function durationMinutes(entry: AttendanceEntry, now: number) {
  return Math.max(0, Math.floor(((entry.clockOut ? new Date(entry.clockOut).getTime() : now) - new Date(entry.clockIn).getTime()) / 60000));
}
export function durationLabel(minutes: number) {
  return Math.floor(minutes / 60) + "h" + (minutes % 60 ? " " + minutes % 60 + "m" : "");
}
export const employeeZone = "Europe/Athens";
export function employeeDate(value: Date | string, pattern = "yyyy-MM-dd") {
  return formatInTimeZone(new Date(value), employeeZone, pattern);
}
export function clockLabel(iso: string) { return employeeDate(iso, "HH:mm"); }

async function passwordHash(password: string) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(password));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
export async function verifyHarisPassword(password: string) {
  let saved: string | null = null;
  try { saved = sessionStorage.getItem(passwordKey); } catch { /* Default demo password. */ }
  if (!saved) return password === "haris";
  try { return (await passwordHash(password)) === saved; } catch { return false; }
}
export async function changeHarisPassword(current: string, next: string) {
  if (!(await verifyHarisPassword(current))) return false;
  try { sessionStorage.setItem(passwordKey, await passwordHash(next)); return true; } catch { return false; }
}

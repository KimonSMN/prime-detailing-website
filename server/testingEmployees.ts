import { isDeepStrictEqual } from "node:util";
import { z } from "zod";
import { defaultEmployeeProfile, skillOptions, type EmployeeData, type EmployeeProfile } from "../src/lib/testingEmployeeData";
import { unassignedTitle, validTitleUpdate } from "../src/lib/employeeTitles";
import { emptyEmployee } from "./testingWorkspace";
import { serverSupabase } from "./testingWorkspaceAuth";

type Db = ReturnType<typeof serverSupabase>;
type Account = { id: string; email?: string; app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown> };
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100), title: z.string().trim().min(1).max(100),
  status: z.enum(["Active", "Inactive"]),
  skills: z.array(z.string().trim().min(1).max(100)).max(50),
  skillRequests: z.array(z.string().trim().min(1).max(100)).max(50),
  workDays: z.array(z.number().int().min(0).max(6)).max(7).refine(a => new Set(a).size === a.length),
  startTime: time, endTime: time,
}).refine(p => p.endTime > p.startTime, "End time must be after start time.");
export const createEmployeeSchema = z.object({
  email: z.string().trim().email().max(320), password: z.string().min(8).max(128),
  name: z.string().trim().min(1).max(100), title: z.literal(unassignedTitle),
});

export function accountProfile(account: Account): EmployeeProfile {
  const name = String(account.app_metadata?.employee_name ?? account.user_metadata?.full_name ?? "Employee");
  const profile = defaultEmployeeProfile(account.id, name, account.email ?? "");
  if (account.app_metadata?.employee_name === "Haris") profile.skills = skillOptions.slice(0, 3);
  return profile;
}
export function attendanceKey(account: Account) {
  return account.app_metadata?.employee_name === "Haris" ? "Haris" : account.id;
}
async function readMeta(db: Db, key: string) {
  const { data, error } = await db.from("testing_workspace_meta").select("payload").eq("kind", "employee").eq("entity_id", key).maybeSingle();
  if (error) throw error;
  return data?.payload ?? null;
}
export async function readEmployee(db: Db, account: Account) {
  const [savedProfile, savedData] = await Promise.all([readMeta(db, "profile:" + account.id), readMeta(db, attendanceKey(account))]);
  return { profile: { ...accountProfile(account), ...(savedProfile ?? {}), id: account.id, email: account.email ?? "" } as EmployeeProfile,
    employee: (savedData ?? emptyEmployee()) as EmployeeData };
}
// Use the row timestamp as a short version token, even for long attendance histories.
export async function saveEmployeeMeta(db: Db, key: string, previous: unknown, next: unknown) {
  const { data: current, error: readError } = await db.from("testing_workspace_meta").select("payload,updated_at")
    .eq("kind", "employee").eq("entity_id", key).maybeSingle();
  if (readError) throw readError;
  const stored = current?.payload ?? null;
  if (!isDeepStrictEqual(stored, previous)) throw new Error("Employee data changed");
  const updated = Math.max(Date.now(), current ? new Date(current.updated_at).getTime() + 1 : 0);
  const row = { kind: "employee", entity_id: key, payload: next, updated_at: new Date(updated).toISOString() };
  if (stored === null) {
    const { error } = await db.from("testing_workspace_meta").insert(row);
    if (error?.code === "23505") throw new Error("Employee data changed");
    if (error) throw error;
  } else {
    const { data, error } = await db.from("testing_workspace_meta").update(row).eq("kind", "employee")
      .eq("entity_id", key).eq("updated_at", current!.updated_at).select("entity_id");
    if (error) throw error;
    if (!data?.length) throw new Error("Employee data changed");
  }
}
export async function listEmployees(db: Db) {
  const accounts: Account[] = [];
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    accounts.push(...data.users.filter(u => u.app_metadata?.workspace_role === "employee"));
    if (data.users.length < 1000) break;
  }
  return Promise.all(accounts.map(async account => await readEmployee(db, account)));
}
export async function employeeAccount(db: Db, id: string) {
  const { data, error } = await db.auth.admin.getUserById(id);
  if (error || !data.user || data.user.app_metadata?.workspace_role !== "employee") throw new Error("Employee not found");
  return data.user;
}
export async function saveProfile(db: Db, account: Account, previousProfile: EmployeeProfile, profile: EmployeeProfile) {
  const key = "profile:" + account.id;
  const previous = await readMeta(db, key);
  const normalized = { ...accountProfile(account), ...(previous ?? {}), id: account.id, email: account.email ?? "" };
  if (!isDeepStrictEqual(normalized, previousProfile)) throw new Error("Employee data changed");
  if (!validTitleUpdate(normalized.title, profile.title, profile.skills)) throw new Error("Approve all required skills before assigning this title.");
  await saveEmployeeMeta(db, key, previous, profile);
}
export async function saveAttendance(db: Db, account: Account, previous: EmployeeData, next: EmployeeData) {
  const key = attendanceKey(account);
  const stored = await readMeta(db, key);
  if (!isDeepStrictEqual(stored ?? emptyEmployee(), previous)) throw new Error("Employee data changed");
  await saveEmployeeMeta(db, key, stored, next);
}

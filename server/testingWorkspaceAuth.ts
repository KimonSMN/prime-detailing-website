import { createClient } from "@supabase/supabase-js";
import type { VercelRequest } from "@vercel/node";

export function serverSupabase() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Missing Supabase server configuration");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function workspaceIdentity(req: VercelRequest) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return null;
  const { data, error } = await serverSupabase().auth.getUser(token);
  if (error || !data.user) return null;
  const role = data.user.app_metadata?.workspace_role;
  if (role === "admin") return { role: "admin" as const, id: data.user.id };
  if (role === "employee") {
    return { role: "employee" as const, id: data.user.id, email: data.user.email ?? "",
      name: String(data.user.app_metadata?.employee_name ?? data.user.user_metadata?.full_name ?? "Employee"),
      legacyHaris: data.user.app_metadata?.employee_name === "Haris" };
  }
  return null;
}

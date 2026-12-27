import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const testingBackendEnabled = import.meta.env.VITE_TESTING_BACKEND === "supabase";
export const isLocalTestingPreview =
  import.meta.env.DEV &&
  import.meta.env.MODE === "testing-preview" &&
  typeof window !== "undefined" &&
  ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname);

export function testingCatalogueRequest<T>(query?: URLSearchParams) {
  const suffix = query ? "?" + query.toString() : "";
  return isLocalTestingPreview
    ? requestJson<T>("/__testing-preview/catalog" + suffix)
    : adminTestingRequest<T>("/api/testing-booking" + suffix);
}
let client: SupabaseClient | undefined;
export function testingAuth() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase browser configuration is missing.");
  return (client ??= createClient(url, key));
}
export async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error ?? "The request could not be completed.");
  return result as T;
}
export async function workspaceRequest<T>(body?: unknown): Promise<T> {
  const { data, error } = await testingAuth().auth.getSession();
  if (error || !data.session) throw new Error("Please sign in again.");
  return requestJson<T>("/api/testing-workspace", {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: "Bearer " + data.session.access_token },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

export async function adminAvailability(query: URLSearchParams) {
  const { data, error } = await testingAuth().auth.getSession();
  if (error || !data.session) throw new Error("Please sign in again.");
  return requestJson<{
    times: string[];
    slots: { time: string; status: "available" | "booked" | "unavailable"; booked: boolean }[];
  }>("/api/testing-admin-availability?" + query.toString(), {
    headers: { Authorization: "Bearer " + data.session.access_token },
  });
}

export function adminMonthAvailability(month: string, minutes: number) {
  const query = new URLSearchParams({ month, durationMinutes: String(minutes) });
  return adminTestingRequest<{
    days: Record<
      string,
      {
        status: "open" | "limited" | "full" | "closed";
        times: { time: string; until: string }[];
      }
    >;
  }>("/api/testing-admin-availability?" + query);
}

export async function adminTestingRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const { data, error } = await testingAuth().auth.getSession();
  if (error || !data.session) throw new Error("Please sign in again.");
  return requestJson<T>(url, {
    ...options,
    headers: { ...options.headers, Authorization: "Bearer " + data.session.access_token },
  });
}

export type BusyDays = Record<string, string[]>;
export async function fetchBusyDays(from: string, to: string): Promise<BusyDays> {
  const response = await fetch("/api/booking-availability?" + new URLSearchParams({ from, to }), { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load availability. Please try again.");
  const body = await response.json() as { days: BusyDays };
  return body.days;
}

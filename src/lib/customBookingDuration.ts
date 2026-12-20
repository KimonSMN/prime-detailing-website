// Custom service durations are entered as hours, minutes or working days.
export function customBookingMinutes(label: string): number | undefined {
  const match = /^\s*(\d+(?:[.,]\d+)?)\s*(h|hr|hrs|hours?|m|mins?|minutes?|d|days?)?\s*$/i.exec(label);
  if (!match) return undefined;
  const amount = Number(match[1].replace(",", "."));
  const unit = (match[2] ?? "h").toLowerCase();
  const minutes = Math.round(amount * (unit.startsWith("d") ? 480 : unit.startsWith("m") ? 1 : 60));
  return Number.isSafeInteger(minutes) && minutes > 0 && minutes <= 100000 ? minutes : undefined;
}

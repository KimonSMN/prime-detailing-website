import { format, parseISO, startOfMonth, subMonths } from "date-fns";
import { bookingTotalPaid } from "./testingAdminData";

type RevenueBooking = { date: string; price: number; tip?: number; status: string; hidden?: boolean };

export function athensDateKey(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Athens", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function earningsProgression(bookings: RevenueBooking[], period: "Weeks" | "Months", today: string) {
  const current = parseISO(today);
  const monthStart = startOfMonth(current);
  const key = (date: Date) => format(date, "yyyy-MM-dd");
  const completed = bookings.filter((b) => b.status === "Completed" && !b.hidden && b.date <= today);
  const count = period === "Months" ? 12 : Math.min(4, Math.ceil(current.getDate() / 7));

  return Array.from({ length: count }, (_, index) => {
    if (period === "Months") {
      const month = subMonths(monthStart, count - 1 - index);
      const monthKey = key(month).slice(0, 7);
      const total = completed.filter((b) => b.date.slice(0, 7) === monthKey).reduce((sum, b) => sum + bookingTotalPaid(b), 0);
      return { label: format(month, "MMM yyyy"), total };
    }
    const start = `${today.slice(0, 7)}-${String(index * 7 + 1).padStart(2, "0")}`;
    const end = index === count - 1 ? today : `${today.slice(0, 7)}-${String((index + 1) * 7).padStart(2, "0")}`;
    const total = completed.filter((b) => b.date >= start && b.date <= end).reduce((sum, b) => sum + bookingTotalPaid(b), 0);
    return { label: `Week ${index + 1}`, total };
  });
}

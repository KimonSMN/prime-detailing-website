import { fetchBusyDays, type BusyDays } from "./publicBookingAvailability";

type Range = { from: string; to: string };
type Entry = Range & { days: BusyDays; loadedAt: number };
type Pending = Range & { promise: Promise<BusyDays> };

const covers = (range: Range, from: string, to: string) =>
  range.from <= from && range.to >= to;

// Share the calendar's request with the time picker, including while it is in flight.
export class BookingAvailabilityCache {
  private entries: Entry[] = [];
  private pending: Pending[] = [];
  private generation = 0;

  constructor(
    private readonly fetchDays = fetchBusyDays,
    private readonly now = Date.now,
    private readonly ttl = 60_000,
  ) {}

  getDay(date: string): string[] | undefined {
    const entry = this.entries.find((item) => item.from <= date && date < item.to);
    return entry ? entry.days[date] ?? [] : undefined;
  }

  load(from: string, to: string): Promise<BusyDays> {
    const cached = this.entries.find((item) => covers(item, from, to));
    if (cached && this.now() - cached.loadedAt < this.ttl) return Promise.resolve(cached.days);
    const inFlight = this.pending.find((item) => covers(item, from, to));
    if (inFlight) return inFlight.promise;

    const generation = this.generation;
    const request: Pending = { from, to, promise: Promise.resolve({}) };
    request.promise = this.fetchDays(from, to).then((days) => {
      if (generation === this.generation) {
        this.entries = [
          { from, to, days, loadedAt: this.now() },
          ...this.entries.filter((item) => !covers(request, item.from, item.to)),
        ].slice(0, 6);
      }
      return days;
    }).finally(() => {
      this.pending = this.pending.filter((item) => item !== request);
    });
    this.pending.push(request);
    return request.promise;
  }

  invalidate() {
    this.generation++;
    this.entries = [];
    this.pending = [];
  }
}

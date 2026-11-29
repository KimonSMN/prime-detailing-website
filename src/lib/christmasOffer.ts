import { athensDateKey, isExtraStaffPeriod } from "./bookingDuration.js";

export function isFullDetail(name?: string | null) {
  const serviceName = name?.trim().toLowerCase().replace(/[\s_-]+/g, " ") ?? "";
  return /^full (?:(?:exterior (?:&|and) interior|interior (?:&|and) exterior) )?detail(?:ing)?(?: package)?$/.test(serviceName);
}

export function qualifiesForChristmasOffer(serviceName: string | null | undefined, date: string | Date) {
  return isFullDetail(serviceName) && isExtraStaffPeriod(date);
}

export function isChristmasOfferAvailable(now = new Date()) {
  return athensDateKey(now) <= "2026-12-31";
}

import { randomBytes } from "node:crypto";

export function makeInternalBookingEmail() {
  return `admin-booking-${Date.now()}-${randomBytes(6).toString("hex")}@internal.invalid`;
}

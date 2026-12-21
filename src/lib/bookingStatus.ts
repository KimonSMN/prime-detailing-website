import type { AdminBooking, BookingStatus } from "./testingAdminData";
import { isAnnualCoatingService } from "./vehicleCoatings";

export function needsCompletionDetails(booking: AdminBooking) {
  return isAnnualCoatingService(booking.serviceId) ||
    (/ceramic|κεραμ/i.test(booking.service) && !/maintenance|συντήρησ/i.test(booking.service));
}

export function withBookingStatus(booking: AdminBooking, status: BookingStatus): AdminBooking {
  const updated = { ...booking, status, workStatus: status === "Completed" ? "Completed" as const :
    booking.status === "Completed" ? "Scheduled" as const : booking.workStatus };
  if (status !== "Completed") {
    delete updated.coatingTypesToLog;
    delete updated.coatingLongevity;
  }
  return updated;
}

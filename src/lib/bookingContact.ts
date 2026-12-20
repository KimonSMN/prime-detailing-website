import { phoneKey } from "./clientContact";

export const OWNER_EMAIL = "kimonsmirlianos@gmail.com";
export const isOwnerEmail = (email: string | null | undefined) => (email ?? "").trim().toLowerCase() === OWNER_EMAIL;
export const isAdminBookingEmail = (email: string | null | undefined) => (email ?? "").trim().toLowerCase() === "admin";
export const isInternalBookingEmail = (email: string | null | undefined) =>
  /^admin-booking-[a-z0-9-]+@internal\.invalid$/i.test((email ?? "").trim());
export const isBookingEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
export const isClientContactEmail = (email: string) =>
  isBookingEmail(email) && !isOwnerEmail(email) && !isInternalBookingEmail(email);
export const hasClientBookingContact = (email: string | null | undefined, phone: string | null | undefined) =>
  isClientContactEmail(email ?? "") || !!phoneKey(phone);

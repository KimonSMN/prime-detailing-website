export function phoneKey(value: string | null | undefined): string {
  let digits = (value ?? "").replace(/\D/g, "");
  if (/^\s*(\+|00)/.test(value ?? "") && digits.length >= 11 && digits.length <= 15) digits = digits.slice(-10);
  else if (digits.length === 12 && digits.startsWith("30")) digits = digits.slice(2);
  return digits;
}

export function formatPhone(value: string | null | undefined): string {
  const digits = phoneKey(value);
  if (!digits) return "—";
  return digits.length === 10 ? `${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}` : (value ?? "").trim();
}

export function emailKey(value: string | null | undefined): string {
  return (value ?? "").trim().toLowerCase();
}

export function clientNameKey(value: string | null | undefined): string {
  return (value ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/ς/g, "σ")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim().split(/\s+/).filter(Boolean).sort().join(" ");
}

export function matchingClient<T extends { email: string; phone: string; emails?: string[]; phones?: string[]; deleted?: boolean }>(
  clients: T[], email: string, phone: string,
): T | undefined {
  const e = emailKey(email), p = phoneKey(phone);
  return (e ? clients.find((c) => !c.deleted && [c.email, ...(c.emails ?? [])].some((v) => emailKey(v) === e)) : undefined)
    ?? (p ? clients.find((c) => !c.deleted && [c.phone, ...(c.phones ?? [])].some((v) => phoneKey(v) === p)) : undefined);
}

export function matchingClients<T extends { email: string; phone: string; emails?: string[]; phones?: string[]; deleted?: boolean }>(clients: T[], email: string, phone: string): T[] {
  const e = emailKey(email), p = phoneKey(phone);
  return clients.filter((c) => !c.deleted && ((!!e && [c.email, ...(c.emails ?? [])].some((v) => emailKey(v) === e)) ||
    (!!p && [c.phone, ...(c.phones ?? [])].some((v) => phoneKey(v) === p))));
}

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

const greekPairs: [string, string][] = [
  ["μπ", "mp"], ["ντ", "nt"], ["γκ", "gk"], ["γγ", "ng"], ["ου", "ou"],
  ["αι", "e"], ["ει", "i"], ["οι", "i"], ["υι", "i"], ["αυ", "av"], ["ευ", "ev"], ["ηυ", "iv"],
  ["θ", "th"], ["ξ", "ks"], ["φ", "f"], ["χ", "ch"], ["ψ", "ps"],
];
const greekLetters: Record<string, string> = {
  α: "a", β: "v", γ: "g", δ: "d", ε: "e", ζ: "z", η: "i", ι: "i", κ: "k", λ: "l",
  μ: "m", ν: "n", ο: "o", π: "p", ρ: "r", σ: "s", ς: "s", τ: "t", υ: "i", ω: "o",
};

export function clientNameKey(value: string | null | undefined): string {
  let name = (value ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  for (const [from, to] of greekPairs) name = name.split(from).join(to);
  name = name.replace(/[α-ω]/g, (letter) => greekLetters[letter] ?? letter)
    .replace(/ph/g, "f").replace(/kh/g, "ch").replace(/(^|[^ct])h/g, "$1ch")
    .replace(/gi([aeou])/g, "i$1").replace(/(^|[^a-z])j(?=[aeou])/g, "$1i")
    .replace(/y/g, "i").replace(/ou/g, "u").replace(/c(?!h)/g, "k")
    .replace(/x/g, "ks").replace(/mp/g, "mb").replace(/(?<!m)b/g, "mb")
    .replace(/nt/g, "nd").replace(/gk/g, "g").replace(/v([kpstf])/g, "f$1")
    .replace(/([a-z])\1+/g, "$1");
  return name.replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean).sort().join(" ");
}

type ContactClient = { name?: string; nameAliases?: string[]; email: string; phone: string; emails?: string[]; phones?: string[]; deleted?: boolean };

export function matchingClient<T extends ContactClient>(clients: T[], email: string, phone: string, name = ""): T | undefined {
  const matches = matchingClients(clients, email, phone, name);
  return matches.length === 1 ? matches[0] : undefined;
}

export function matchingClients<T extends ContactClient>(clients: T[], email: string, phone: string, name = ""): T[] {
  const e = emailKey(email), p = phoneKey(phone);
  // Only current contact details identify a client. Historical aliases may
  // belong to someone else after an administrator replaces a contact.
  const contacts = clients.filter((c) => !c.deleted && ((!!e && emailKey(c.email) === e) ||
    (!!p && phoneKey(c.phone) === p)));
  if (contacts.length) return contacts;
  if (e || p) return [];
  const key = clientNameKey(name);
  if (!key) return [];
  return clients.filter((c) => !c.deleted && [c.name ?? "", ...(c.nameAliases ?? [])].some((n) => clientNameKey(n) === key));
}

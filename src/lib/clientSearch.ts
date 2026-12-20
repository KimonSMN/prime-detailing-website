import { clientNameKey, phoneKey } from "./clientContact";
import type { AdminClient } from "./testingAdminData";

const searchText = (value: string) => value.normalize("NFKD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/ς/g, "σ");

export function matchesClientSearch(client: AdminClient, query: string): boolean {
  const terms = query.split(",").map(term => term.trim()).filter(Boolean);
  if (!terms.length) return true;
  const names = [client.name, ...(client.nameAliases ?? [])];
  const fields = [...names, client.vehicle, ...(client.vehicles ?? []).map(v => v.name),
    client.email, client.phone, client.fallbackEmail ?? "", client.fallbackPhone ?? "",
    ...(client.emails ?? []), ...(client.phones ?? [])];
  return terms.some(term => {
    const text = searchText(term);
    if (fields.some(field => searchText(field).includes(text))) return true;
    const phone = /^[\d\s+().-]+$/.test(term) ? phoneKey(term) : "";
    if (phone && [client.phone, client.fallbackPhone ?? "", ...(client.phones ?? [])]
      .some(value => phoneKey(value).includes(phone))) return true;
    const name = clientNameKey(term);
    return !!name && names.some(value => clientNameKey(value).includes(name));
  });
}

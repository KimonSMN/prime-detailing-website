import { clientVehicles, makeId, type AdminData } from "./testingAdminData";

export type ClientMergeSelection = { target: string; sources: string[]; name: string; email: string; phone: string };
export type MergeClients = (selection: ClientMergeSelection) => Promise<void>;

export function mergeLocalClients(data: AdminData, selection: ClientMergeSelection): AdminData {
  const { target, sources, name, email, phone } = selection;
  const destination = data.clients.find(c => c.id === target);
  if (!destination) return data;
  const vehicles = [...clientVehicles(destination)];
  const mapping = new Map<string, string>();
  const sourceClients = data.clients.filter(c => sources.includes(c.id));
  for (const client of sourceClients) for (const vehicle of clientVehicles(client)) {
    let match = vehicles.find(v => v.name.trim().toLowerCase() === vehicle.name.trim().toLowerCase() &&
      v.plate.trim().toUpperCase() === vehicle.plate.trim().toUpperCase());
    if (!match) {
      match = { ...vehicle, id: vehicles.some(v => v.id === vehicle.id) ? makeId() : vehicle.id };
      vehicles.push(match);
    } else {
      match = { ...match, color: match.color || vehicle.color, notes: [match.notes, vehicle.notes].filter(Boolean).join("\n") };
      vehicles[vehicles.findIndex(v => v.id === match!.id)] = match;
    }
    mapping.set(JSON.stringify([client.id, vehicle.id]), match.id);
  }
  const remap = (clientId: string, vehicleId?: string) => vehicleId ? mapping.get(JSON.stringify([clientId, vehicleId])) ?? vehicleId : vehicleId;
  return { ...data,
    clients: data.clients.filter(c => !sources.includes(c.id)).map(c => c.id !== target ? c : { ...c, name, email, phone,
      fallbackEmail: "", fallbackPhone: "", emails: email ? [email] : [], phones: phone ? [phone] : [],
      nameAliases: [...new Set([...(c.nameAliases ?? []), c.name, ...sourceClients.flatMap(s => [s.name, ...(s.nameAliases ?? [])])])],
      vehicles, vehicle: vehicles[0]?.name ?? "" }),
    bookings: data.bookings.map(b => sources.includes(b.clientId) ? { ...b, clientId: target, vehicleId: remap(b.clientId, b.vehicleId) } : b),
    coatings: data.coatings?.map(c => sources.includes(c.clientId) ? { ...c, clientId: target, vehicleId: remap(c.clientId, c.vehicleId)! } : c),
  };
}

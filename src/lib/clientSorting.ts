import { clientVehicles, type AdminClient, type AdminBooking } from "./testingAdminData";

export type ClientSort = "name" | "vehicles" | "vehicleName" | "visits" | "revenue" | "average" | "lastVisit";
export type ClientSummary = { client: AdminClient; visits: AdminBooking[]; revenue: number };
export function sortClients(items: ClientSummary[], sort: ClientSort, direction: "asc" | "desc") {
  const vehicleNames = (c: AdminClient) => clientVehicles(c).map((v) => v.name).sort((a,b) => a.localeCompare(b)).join(", ");
  const value = (item: ClientSummary): string | number => {
    switch (sort) {
      case "name": return item.client.name;
      case "vehicles": return clientVehicles(item.client).length;
      case "vehicleName": return vehicleNames(item.client);
      case "visits": return item.visits.length;
      case "revenue": return item.revenue;
      case "average": return item.visits.length ? item.revenue / item.visits.length : 0;
      case "lastVisit": return item.visits[0]?.date ?? "";
    }
  };
  return [...items].sort((a, b) => {
    const av = value(a), bv = value(b);
    const comparison = typeof av === "number" && typeof bv === "number" ? av - bv : String(av).localeCompare(String(bv), undefined, { sensitivity: "base", numeric: true });
    return comparison * (direction === "asc" ? 1 : -1) || a.client.name.localeCompare(b.client.name);
  });
}

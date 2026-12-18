import type { AdminVehicle } from "./testingAdminData";

export type VehicleMerge = (clientId: string, vehicleIds: string[], name: string) => Promise<void>;
export type VehicleDelete = (clientId: string, vehicleId: string) => Promise<void>;

const brands = new Set([
  "alfa", "alfa-romeo", "audi", "aston", "bentley", "bmw", "bugatti", "cadillac", "chevrolet",
  "citroen", "citroën", "cupra", "dacia", "dodge", "ds", "ferrari", "fiat", "ford", "honda",
  "hyundai", "infiniti", "jaguar", "jeep", "kia", "lamborghini", "land", "lexus", "lotus",
  "maserati", "mazda", "mclaren", "mercedes", "mercedes-benz", "mini", "mitsubishi", "nissan",
  "opel", "peugeot", "porsche", "range", "renault", "rolls", "seat", "skoda", "škoda", "smart",
  "subaru", "suzuki", "tesla", "toyota", "volkswagen", "vw", "volvo", "mg", "byd",
  "βόλβο", "βολβο", "αουντι", "μπεμβε", "τογιότα", "τογιοτα", "μερκεντες", "μερσεντες",
]);
const key = (s: string) => s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/g, " ");
const startsWithBrand = (s: string) => brands.has(key(s).split(/[\s-]/)[0] ?? "");
const descriptor = /^(?:plug[ -]?in|hybrid|electric|diesel|petrol|gasoline|automatic|manual|turbo|awd|4wd|2wd|phev|ev)\b/i;

export function splitVehicleName(name: string): string[] {
  // Commas also occur in plates and descriptions. Split them only before a known make.
  const explicit = name.split(/\s+(?:and|και|κι)\s+|\s*[&+]\s*|[;\n]+|\s+\/\s+/iu);
  const parts: string[] = [];
  for (const piece of explicit) {
    const commaParts = piece.split(",");
    for (const raw of commaParts) {
      const part = raw.trim();
      if (!part) continue;
      if (parts.length && (descriptor.test(part) || (commaParts.length > 1 && !startsWithBrand(part) && raw !== commaParts[0]))) {
        parts[parts.length - 1] += ", " + part;
      } else parts.push(part);
    }
  }
  return parts.length ? parts : [name.trim()].filter(Boolean);
}

export function normalizeVehicles(vehicles: AdminVehicle[], makeId: () => string): {
  vehicles: AdminVehicle[]; idMap: Record<string, string>;
} {
  const result: AdminVehicle[] = [];
  const idMap: Record<string, string> = {};
  for (const vehicle of vehicles) {
    const names = splitVehicleName(vehicle.name);
    if (!names.length) continue;
    names.forEach((name, i) => {
      const item = i === 0 ? { ...vehicle, name } : { id: makeId(), name, color: "", plate: "", notes: "" };
      const same = result.find((v) => key(v.name) === key(name) &&
        ["color", "plate", "notes"].every((field) => {
          const a = v[field as "color" | "plate" | "notes"], b = item[field as "color" | "plate" | "notes"];
          return !a || !b || key(a) === key(b);
        }));
      if (same) {
        same.color ||= item.color; same.plate ||= item.plate; same.notes ||= item.notes;
        if (i === 0) idMap[vehicle.id] = same.id;
      } else {
        result.push(item);
        if (i === 0) idMap[vehicle.id] = item.id;
      }
    });
  }
  // An unannotated make alone is redundant when exactly one specific model is present.
  for (const item of [...result]) {
    const name = key(item.name);
    if (name.includes(" ") || item.color || item.plate || item.notes || !startsWithBrand(name)) continue;
    const specific = result.filter((v) => key(v.name).startsWith(name + " ") ||
      (name === "ds" && /^citroen ds \d/.test(key(v.name))));
    if (specific.length !== 1) continue;
    const replacement = specific[0].id;
    for (const id of Object.keys(idMap)) if (idMap[id] === item.id) idMap[id] = replacement;
    result.splice(result.indexOf(item), 1);
  }
  return { vehicles: result, idMap };
}

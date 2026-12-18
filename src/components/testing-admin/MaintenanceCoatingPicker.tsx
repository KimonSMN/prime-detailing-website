import { format, parseISO } from "date-fns";
import type { AdminData } from "@/lib/testingAdminData";
import { coatingExpiryDate, maintenanceOptions } from "@/lib/vehicleCoatings";

export function MaintenanceCoatingPicker({ data, clientId, vehicleId, date, value, onChange }: {
  data: AdminData; clientId: string; vehicleId: string; date: string;
  value: string[] | null; onChange: (ids: string[]) => void;
}) {
  if (!clientId || !vehicleId || !date) return <p className="text-sm text-[#aaa]">Choose a client and vehicle to see its coatings.</p>;
  const options = maintenanceOptions(data.coatings ?? [], clientId, vehicleId, date);
  const selected = value ?? options.map(o => o.coating.id);
  const label = (day: string) => format(parseISO(day), "dd MMM yyyy");
  return <section className="space-y-3 rounded-md border border-[#363636] bg-[#1a1b1b] p-4">
    <h3 className="font-semibold">Coatings to maintain</h3>
    {!options.length && <p className="text-sm text-amber-300">No active coatings are recorded for this vehicle on the visit date.</p>}
    {options.map(({ coating: c, canRemindAgain, nextAnnualDue }) => {
      const expiry = coatingExpiryDate(c);
      return <label key={c.id} className="flex items-start gap-3 rounded border border-[#353535] p-3 text-sm">
        <input type="checkbox" className="mt-1" checked={selected.includes(c.id)} onChange={e =>
          onChange(e.target.checked ? [...selected, c.id] : selected.filter(id => id !== c.id))} />
        <span><span className="block font-medium">{c.productName || c.coatingType}{c.productName ? " · " + c.coatingType : ""}</span>
          <span className="block text-xs text-[#aaa]">Applied {label(c.appliedOn)}{expiry ? " · Expires " + label(expiry) : " · Longevity not recorded"}</span>
          {canRemindAgain ? <span className="mt-1 block text-xs text-green-300">Next annual reminder {label(nextAnnualDue)}</span> :
            <span className="mt-1 block text-xs text-amber-300">Reapplication suggested {expiry ? label(expiry) : ""}. The next annual maintenance would fall on or after expiry.</span>}
        </span>
      </label>;
    })}
  </section>;
}

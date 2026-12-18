import { useId } from "react";
import type { CoatingPreset } from "@/lib/testingAdminData";
import type { CoatingProductInput } from "@/lib/vehicleCoatings";
import { control, Field } from "./AdminUI";

export function CoatingProductField({ value, onChange, presets = [] }: {
  value: CoatingProductInput; onChange: (value: CoatingProductInput) => void; presets?: CoatingPreset[];
}) {
  const listId = useId();
  const match = (name: string) => presets.find(p => p.name.trim().toLowerCase() === name.trim().toLowerCase());
  return <div className="space-y-3">
    <Field label="Coating name"><input maxLength={100} list={listId} value={value.name} placeholder="Choose or type a name"
      onChange={e => {
        const name = e.target.value, preset = match(name), previous = match(value.name);
        onChange({ name, months: preset ? String(preset.longevityMonths) :
          previous && value.months === String(previous.longevityMonths) ? "" : value.months });
      }} className={control} /></Field>
    <datalist id={listId}>{presets.map(p => <option key={p.id} value={p.name}>{p.longevityMonths} months</option>)}</datalist>
    <Field label="Longevity (months)"><input type="number" min="1" max="1200" step="1" value={value.months}
      placeholder="e.g. 36" onChange={e => onChange({ ...value, months: e.target.value })} className={control} /></Field>
  </div>;
}

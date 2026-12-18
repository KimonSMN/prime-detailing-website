import { type LongevityInput, parseLongevity } from "@/lib/vehicleCoatings";
import { control, Field } from "./AdminUI";

export function CoatingLongevityField({ value, onChange }: { value: LongevityInput; onChange: (value: LongevityInput) => void }) {
  const valid = parseLongevity(value) !== undefined;
  function changeUnit(unit: LongevityInput["unit"]) {
    if (unit === value.unit) return;
    const factor = unit === "years" ? 1 / 12 : 12;
    const convert = (n: string) => n && Number.isFinite(Number(n)) ? String(Number((Number(n) * factor).toFixed(6))) : n;
    onChange({ unit, min: convert(value.min), max: convert(value.max) });
  }
  return <fieldset className="space-y-2">
    <legend className="mb-2 text-sm text-[#bbb]">Expected longevity (optional)</legend>
    <div className="grid grid-cols-3 gap-2">
      <Field label="Minimum"><input type="number" min="0" step="any" value={value.min}
        onChange={e => onChange({ ...value, min: e.target.value })} className={control} placeholder="e.g. 2" /></Field>
      <Field label="Maximum"><input type="number" min="0" step="any" value={value.max}
        onChange={e => onChange({ ...value, max: e.target.value })} className={control} placeholder="Optional" /></Field>
      <Field label="Unit"><select value={value.unit} onChange={e => changeUnit(e.target.value as LongevityInput["unit"])} className={control}>
        <option value="years">Years</option><option value="months">Months</option>
      </select></Field>
    </div>
    {!valid && <p role="alert" className="text-xs text-red-400">Enter a positive duration in whole months, with maximum at least minimum.</p>}
    <p className="text-xs text-[#999]">Leave maximum blank for a single duration.</p>
  </fieldset>;
}

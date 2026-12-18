import { useEffect, useState } from "react";
import { adminTestingRequest, workspaceRequest } from "@/lib/testingBackend";
import { control, Field, heading, panel, primary, secondary } from "./AdminUI";

export default function DayBlocksView() {
  const [dates, setDates] = useState<string[]>([]);
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let active = true;
    adminTestingRequest<{ dates: string[] }>("/api/testing-workspace?view=day-blocks")
      .then(result => { if (active) setDates(result.dates); })
      .catch(e => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  async function change(day: string, blocked: boolean) {
    if (!day || busy) return;
    setBusy(true); setError("");
    try {
      const result = await workspaceRequest<{ dates: string[] }>({ dayBlock: { date: day, blocked } });
      setDates(result.dates);
      if (blocked) setDate("");
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update blocked dates."); }
    finally { setBusy(false); }
  }
  return <section className="max-w-3xl space-y-5">
    <h1 className={heading}>Blocked dates</h1>
    <p className="text-sm text-[#aaa]">Block an entire day to prevent new bookings. Existing bookings remain unchanged.</p>
    <form className={panel + " flex flex-wrap items-end gap-3 p-5"} onSubmit={e => { e.preventDefault(); void change(date, true); }}>
      <Field label="Date to block"><input required type="date" value={date} onChange={e => setDate(e.target.value)} className={control} /></Field>
      <button className={primary} disabled={busy || loading || !date}>Block date</button>
    </form>
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    <div className={panel + " space-y-3 p-5"}>
      <h2 className="text-lg font-medium">Blocked days</h2>
      {loading ? <p className="text-sm text-[#aaa]">Loading…</p> : dates.length === 0 ? <p className="text-sm text-[#aaa]">No full-day blocks.</p> :
        dates.map(day => <div key={day} className="flex items-center justify-between gap-3 border-t border-[#333] pt-3">
          <span>{day}</span><button disabled={busy} className={secondary} onClick={() => void change(day, false)}>Unblock</button>
        </div>)}
    </div>
  </section>;
}

import { useMemo, useState } from "react";
import { clientNameKey, emailKey, formatPhone, phoneKey } from "@/lib/clientContact";
import { type AdminClient, type AdminData } from "@/lib/testingAdminData";
import { ClientEditor } from "./ClientDetailsModal";
import { Empty, Modal, panel, primary, secondary } from "./AdminUI";

export type ClientReviewAction = "merge" | "dismiss" | "resolve_import" | "keep_import_separate";
export type ReviewHandler = (action: ClientReviewAction, source: string, target: string) => Promise<void>;
const pairKey = (a: string, b: string) => [a, b].sort().join(":");
const hasContact = (c: AdminClient) => !!(c.email?.trim() || phoneKey(c.phone) || c.emails?.some(Boolean) || c.phones?.some((p) => !!phoneKey(p)));

export function ClientReviewQueue({ data, onReview, onSaveClient }: {
  data: AdminData; onReview: ReviewHandler; onSaveClient: (client: AdminClient) => void;
}) {
  const [limit, setLimit] = useState(30);
  const [editing, setEditing] = useState<AdminClient | null>(null);
  const [choice, setChoice] = useState<{ action: "merge" | "resolve_import"; source: string; targets: string[]; target: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clients = useMemo(() => new Map(data.clients.filter((c) => !c.deleted).map((c) => [c.id, c])), [data.clients]);
  const pairs = useMemo(() => {
    const dismissed = new Set((data.dismissedClientMatches ?? []).map(([a, b]) => pairKey(a, b)));
    const groups = new Map<string, AdminClient[]>();
    for (const c of clients.values()) {
      const key = clientNameKey(c.name); if (!key) continue;
      groups.set(key, [...(groups.get(key) ?? []), c]);
    }
    const result: [AdminClient, AdminClient][] = [];
    for (const group of groups.values()) for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
      if (!dismissed.has(pairKey(group[i].id, group[j].id))) result.push([group[i], group[j]]);
    }
    return result;
  }, [clients, data.dismissedClientMatches]);
  const missing = [...clients.values()].filter((c) => !hasContact(c));
  const imports = data.clientImportReviews ?? [];
  const importChoice = choice?.action === "resolve_import" ? imports.find((item) => item.id === choice.source) : undefined;
  function matchReasons(item: (typeof imports)[number], client: AdminClient) {
    const reasons: string[] = [];
    const email = emailKey(item.email), phone = phoneKey(item.phone);
    if (email && [client.email, ...(client.emails ?? [])].some((v) => emailKey(v) === email)) reasons.push("Email matches");
    if (phone && [client.phone, ...(client.phones ?? [])].some((v) => phoneKey(v) === phone)) reasons.push("Phone matches");
    if (clientNameKey(item.name) && clientNameKey(item.name) === clientNameKey(client.name)) reasons.push("Name matches");
    return reasons.join(" · ") || "Previously flagged contact";
  }
  async function run(action: ClientReviewAction, source: string, target: string) {
    setBusy(true); setError("");
    try { await onReview(action, source, target); setChoice(null); }
    catch (e) { setError(e instanceof Error ? e.message : "Could not save this review."); }
    finally { setBusy(false); }
  }
  const card = panel + " p-4";
  const describe = (c: AdminClient) => [c.email, c.phone ? formatPhone(c.phone) : ""].filter(Boolean).join(" · ") || "No phone or email";
  return <section className="space-y-8">
    <div><h2 className="text-xl font-semibold">Client review</h2><p className="mt-1 text-sm text-[#aaa]">Review possible matches before combining client histories.</p></div>
    {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
    <div><h3 className="mb-3 text-lg font-medium">Conflicting contacts ({imports.length})</h3>
      <p className="mb-3 text-sm text-[#aaa]">These imports have contact details associated with more than one profile. Review the matching fields before linking.</p>
      <div className="space-y-2">{imports.slice(0, limit).map((item) => <article key={item.id} className={card}>
        <p className="font-medium">{item.name}</p><p className="text-sm text-[#aaa]">{[item.email, item.phone, item.vehicle, item.plate].filter(Boolean).join(" · ")}</p>
        <button disabled={busy || !item.candidateIds.some((id) => clients.has(id))} className={secondary + " mt-3"}
          onClick={() => setChoice({ action: "resolve_import", source: item.id, targets: item.candidateIds.filter((id) => clients.has(id)), target: "" })}>Review match</button>
      </article>)}</div>{!imports.length && <Empty>No conflicting imports.</Empty>}
    </div>
    <div><h3 className="mb-3 text-lg font-medium">Possible name matches ({pairs.length})</h3>
      <div className="space-y-2">{pairs.slice(0, limit).map(([a, b]) => <article key={pairKey(a.id, b.id)} className={card}>
        <p className="font-medium">{a.name} · {b.name}</p><p className="text-sm text-[#aaa]">{describe(a)} / {describe(b)}</p>
        <div className="mt-3 flex flex-wrap gap-2"><button disabled={busy} className={secondary} onClick={() => setChoice({ action: "merge", source: a.id, targets: [b.id], target: b.id })}>Review merge</button>
          <button disabled={busy} className={secondary} onClick={() => void run("dismiss", a.id, b.id)}>Keep separate</button></div>
      </article>)}</div>{!pairs.length && <Empty>No name matches to review.</Empty>}
    </div>
    <div><h3 className="mb-3 text-lg font-medium">Missing phone and email ({missing.length})</h3>
      <div className="space-y-2">{missing.slice(0, limit).map((c) => <article key={c.id} className={card + " flex items-center justify-between gap-3"}>
        <p>{c.name}</p><button className={secondary} onClick={() => setEditing(c)}>Add contact</button>
      </article>)}</div>{!missing.length && <Empty>Every client has contact information.</Empty>}
    </div>
    {(imports.length > limit || pairs.length > limit || missing.length > limit) && <button className={secondary} onClick={() => setLimit((n) => n + 30)}>Show more</button>}
    {editing && <ClientEditor client={editing} onClose={() => setEditing(null)} onSave={(c) => { onSaveClient(c); setEditing(null); }} />}
    {choice && <Modal title={choice.action === "merge" ? "Confirm client merge" : "Resolve imported client"} onClose={() => { if (!busy) { setChoice(null); setError(""); } }}>
      {choice.action === "resolve_import" && importChoice ? <>
        <p className="mb-3 text-sm text-[#aaa]">Different contact fields point to different profiles. Both existing profiles will remain separate.</p>
        <div className={panel + " mb-4 p-3 text-sm"}><p className="text-xs uppercase text-[#999]">Imported row</p>
          <p className="mt-1 font-medium">{importChoice.name}</p><p className="break-all text-[#aaa]">{[importChoice.email, importChoice.phone, importChoice.vehicle, importChoice.plate].filter(Boolean).join(" · ")}</p></div>
        <fieldset className="space-y-2"><legend className="mb-2 text-sm text-[#bbb]">Link this row to a profile</legend>
          {choice.targets.map((id) => { const client = clients.get(id); if (!client) return null;
            return <label key={id} className={panel + " flex cursor-pointer items-start gap-3 p-3 text-sm"}>
              <input type="radio" name="import-client" value={id} checked={choice.target === id} onChange={() => setChoice({ ...choice, target: id })} className="mt-1" />
              <span className="min-w-0"><span className="block font-medium">{client.name}</span><span className="block break-all text-[#aaa]">{describe(client)}</span>
                <span className="mt-1 block text-amber-400">{matchReasons(importChoice, client)}</span></span>
            </label>; })}
        </fieldset>
        <p className="mt-3 text-xs text-[#aaa]">Linking adds the imported vehicle to the selected profile. Keeping both separate leaves the import unlinked and retains it for audit.</p>
      </> : <>
      <p className="mb-4 text-sm text-[#aaa]">Choose the profile to keep. Bookings and vehicles move to that profile.</p>
      <label className="flex flex-col gap-2 text-sm">Client to keep<select className={secondary} value={choice.target} onChange={(e) => setChoice({ ...choice, target: e.target.value })}>
        {choice.action === "merge" && <option value={choice.source}>{clients.get(choice.source)?.name} · {describe(clients.get(choice.source)!)}</option>}
        {choice.targets.map((id) => <option key={id} value={id}>{clients.get(id)?.name} · {clients.has(id) ? describe(clients.get(id)!) : ""}</option>)}
      </select></label>
      </>}
      {error && <p role="alert" className="mt-3 text-sm text-red-400">{error}</p>}
      <button disabled={busy || !choice.target} className={primary + " mt-5"} onClick={() => {
        const source = choice.action === "merge" && choice.target === choice.source ? choice.targets[0] : choice.source;
        void run(choice.action, source, choice.target);
      }}>{busy ? "Saving…" : choice.action === "merge" ? "Confirm merge" : "Link import to selected client"}</button>
      {choice.action === "resolve_import" && <button disabled={busy} className={secondary + " ml-2 mt-5"}
        onClick={() => void run("keep_import_separate", choice.source, choice.source)}>Keep both profiles separate</button>}
    </Modal>}
  </section>;
}

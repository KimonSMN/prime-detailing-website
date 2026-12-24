import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { adminTestingRequest } from "@/lib/testingBackend";
import { athensDateKey, getBookingStartTimes } from "@/lib/bookingDuration";
import {
  studioSchema,
  type Category,
  type Treatment,
  type StudioCatalog,
  type CatalogResponse,
  type StudioQuote,
} from "@/lib/studioCatalog";
import { Field, Modal, control, heading, panel, primary, secondary } from "./AdminUI";

const api = "/api/testing-booking";
const post = (body: unknown) => adminTestingRequest(api, { method: "POST", body: JSON.stringify(body) });
const input = control + " min-w-0 w-full";
const grid = "grid gap-4 sm:grid-cols-2";
const amount = { type: "number", min: 0, step: 0.01 };
type Edit = { category: Category } | { item: Treatment };
function emptyCategory(order: number): Category {
  return {
    id: crypto.randomUUID(),
    name: "",
    nameEl: "",
    description: "",
    descriptionEl: "",
    image: "full",
    active: true,
    featured: false,
    order,
  };
}
function emptyItem(category: string, order: number): Treatment {
  return {
    ...emptyCategory(order),
    category,
    group: "",
    covers: [],
    upgrades: [],
    included: "",
    includedEl: "",
    surface: false,
    price: null,
    sizes: null,
    labour: "",
    days: "",
    years: "",
    minutes: null,
    mode: "quote",
  };
}
function replace<T extends Category>(list: T[], value: T) {
  return [...list.filter((x) => x.id !== value.id), value].sort((a, b) => a.order - b.order);
}

function Editor({
  edit,
  data,
  done,
  close,
}: {
  edit: Edit;
  data: CatalogResponse;
  done: () => void;
  close: () => void;
}) {
  const { catalog, revision } = data;
  const item = "item" in edit ? edit.item : null;
  const value = "category" in edit ? edit.category : edit.item;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [tiered, setTiered] = useState(!!item?.sizes);
  const [mode, setMode] = useState(item?.mode);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const get = (key: string) => String(form.get(key) ?? "").trim();
    const number = (key: string) => (get(key) ? Number(get(key)) : null);
    const common = {
      id: value.id,
      name: get("name"),
      nameEl: get("nameEl"),
      description: get("description"),
      descriptionEl: get("descriptionEl"),
      image: get("image"),
      active: form.has("active"),
      featured: form.has("featured"),
      order: Number(get("order")),
    };
    const next: StudioCatalog = { ...catalog };
    if (item) {
      next.items = replace(catalog.items, {
        ...common,
        category: get("category"),
        mode: mode!,
        price: number("price"),
        sizes: tiered ? [Number(get("small")), Number(get("medium")), Number(get("large"))] : null,
        labour: get("labour"),
        days: get("days"),
        years: get("years"),
        minutes: number("minutes"),
        included: get("included"),
        includedEl: get("includedEl"),
        surface: form.has("surface"),
        upgrades: form.getAll("upgrades").map(String),
        group: get("group"),
        covers: get("covers")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });
    } else next.categories = replace(catalog.categories, common);
    const parsed = studioSchema.safeParse(next);
    if (!parsed.success) {
      setError(
        parsed.error.issues.map((i) => [i.path[i.path.length - 1], i.message].filter(Boolean).join(" — ")).join(". "),
      );
      return;
    }
    setBusy(true);
    try {
      await post({ action: "save", catalog: parsed.data, revision });
      done();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <Modal title={item ? "Service & pricing" : "Service category"} onClose={close} size="wide">
      <form className="space-y-5" onSubmit={save}>
        <div className={grid}>
          {(["name", "nameEl", "description", "descriptionEl"] as const).map((key, i) => (
            <Field key={key} label={["Name", "Greek name", "Description", "Greek description"][i]}>
              {i < 2 ? (
                <input className={input} name={key} required defaultValue={value[key]} />
              ) : (
                <textarea className={input} name={key} required rows={3} defaultValue={value[key]} />
              )}
            </Field>
          ))}
          <Field label="Image URL, site path or preset">
            <input name="image" required className={input} defaultValue={value.image} list="studio-images" />
            <datalist id="studio-images">
              {["full", "hero", "wash", "paint", "ceramic"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </datalist>
          </Field>
          <Field label="Display order">
            <input className={input} type="number" defaultValue={value.order} name="order" required />
          </Field>
        </div>
        <div className="flex flex-wrap gap-5 text-sm">
          <label>
            <input type="checkbox" name="active" defaultChecked={value.active} /> Active
          </label>
          <label>
            <input type="checkbox" name="featured" defaultChecked={value.featured} /> Featured
          </label>
          {item && (
            <label>
              <input type="checkbox" name="surface" defaultChecked={item.surface} /> Surface treatment
            </label>
          )}
        </div>
        {item && (
          <>
            <div className={grid}>
              <Field label="Category">
                <select required className={input} name="category" defaultValue={item.category}>
                  {catalog.categories.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Availability">
                <select className={input} value={mode} onChange={(e) => setMode(e.target.value as Treatment["mode"])}>
                  <option value="quote">Quotation request</option>
                  <option value="consultation">Consultation</option>
                  <option value="appointment">Appointment request</option>
                  <option value="upgrade">Upgrade only</option>
                </select>
              </Field>
              <Field label="Pricing">
                <select
                  className={input}
                  value={tiered ? "size" : "base"}
                  onChange={(e) => setTiered(e.target.value === "size")}
                >
                  <option value="base">Starting price</option>
                  <option value="size">By vehicle size</option>
                </select>
              </Field>
              {!tiered ? (
                <Field label="Price in € · blank for quotation">
                  <input className={input} {...amount} name="price" defaultValue={item.price ?? ""} />
                </Field>
              ) : (
                ["small", "medium", "large"].map((size, i) => (
                  <Field key={size} label={size + " (€)"}>
                    <input {...amount} required className={input} name={size} defaultValue={item.sizes?.[i]} />
                  </Field>
                ))
              )}
              <Field label="Labour hours · e.g. 4–6">
                <input className={input} name="labour" defaultValue={item.labour} />
              </Field>
              <Field label="Multi-day estimate · e.g. 2–3">
                <input className={input} name="days" defaultValue={item.days} />
              </Field>
              <Field label="Scheduled working minutes">
                <input
                  type="number"
                  min={mode === "appointment" ? 1 : 0}
                  required={mode === "appointment"}
                  className={input}
                  name="minutes"
                  defaultValue={item.minutes ?? ""}
                />
              </Field>
              <Field label="Coating durability in years">
                <input className={input} name="years" defaultValue={item.years} />
              </Field>
              <Field label="Service or package inclusions · one per line">
                <textarea rows={7} className={input} name="included" defaultValue={item.included} />
              </Field>
              <Field label="Greek inclusions · # for section headings">
                <textarea rows={7} className={input} name="includedEl" defaultValue={item.includedEl} />
              </Field>
              <Field label="Upgrade group · blank for a base service">
                <input
                  className={input}
                  name="group"
                  defaultValue={item.group}
                  placeholder="e.g. glass"
                  required={mode === "upgrade"}
                />
              </Field>
              <Field label="Already included groups · comma separated">
                <input className={input} name="covers" defaultValue={item.covers.join(", ")} />
              </Field>
            </div>
            <p className="text-sm text-neutral-400">
              Use the same group for mutually exclusive upgrades. Missing minutes, multi-day estimates and work over one
              day require manual scheduling. Enter 0 only for upgrades that add no time.
            </p>
            <fieldset>
              <legend className="mb-3">Compatible upgrades</legend>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                {catalog.items
                  .filter((a) => a.id !== item.id && a.group)
                  .map((a) => (
                    <label key={a.id}>
                      <input
                        type="checkbox"
                        name="upgrades"
                        value={a.id}
                        defaultChecked={item.upgrades.includes(a.id)}
                      />{" "}
                      {a.name} · {a.group}
                    </label>
                  ))}
              </div>
            </fieldset>
          </>
        )}
        {error && (
          <p role="alert" className="text-red-300">
            {error}
          </p>
        )}
        <button className={primary} disabled={busy}>
          Save changes
        </button>
      </form>
    </Modal>
  );
}

function Enquiry({ quote, done }: { quote: StudioQuote; done: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function act(action: "close" | "schedule", form?: FormData) {
    setBusy(true);
    setError("");
    try {
      await post({
        action,
        requestId: quote.requestId,
        ...(form && {
          date: form.get("date"),
          time: form.get("time"),
          minutes: Number(form.get("minutes")),
          price: Number(form.get("price")),
        }),
      });
      done();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <details className={panel + " p-4 text-sm [overflow-wrap:anywhere]"}>
      <summary className="cursor-pointer">
        {quote.name} · {quote.service} · {quote.vehicle}{quote.size && " (" + quote.size + ")"} · {quote.created.slice(0, 10)}
      </summary>
      <p className="mt-4">
        {quote.email} · {quote.phone}
      </p>
      <p>{quote.upgrades.join(", ")}</p>
      <p>{quote.notes}</p>
      <p className="my-4 text-neutral-300">
        Estimate {quote.price == null ? "on request" : "€" + quote.price}. Agree the price and timing with the customer
        before scheduling.
      </p>
      <form
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          void act("schedule", new FormData(e.currentTarget));
        }}
      >
        <Field label="Date">
          <input required type="date" name="date" min={athensDateKey(new Date())} className={input} />
        </Field>
        <Field label="Time">
          <select name="time" required className={input}>
            {getBookingStartTimes("").map((time) => (
              <option key={time}>{time}</option>
            ))}
          </select>
        </Field>
        <Field label="Working minutes">
          <input type="number" name="minutes" min={1} required className={input} />
        </Field>
        <Field label="Agreed total (€)">
          <input {...amount} name="price" required className={input} />
        </Field>
        <button disabled={busy} className={primary}>
          Create pending booking
        </button>
        <button
          type="button"
          disabled={busy}
          className={secondary}
          onClick={() => {
            if (confirm("Close this enquiry without booking?")) void act("close");
          }}
        >
          Close enquiry
        </button>
      </form>
      {error && (
        <p className="mt-3 text-red-300" role="alert">
          {error}
        </p>
      )}
    </details>
  );
}

export default function StudioManager({ children, refresh }: { children: ReactNode; refresh: () => void }) {
  const [legacy, setLegacy] = useState(false);
  const [edit, setEdit] = useState<Edit>();
  const { data, isError, refetch } = useQuery({
    queryKey: ["manage-studio"],
    queryFn: () => adminTestingRequest<CatalogResponse>(api + "?manage=1"),
    gcTime: 0,
    retry: 1,
    refetchOnWindowFocus: !edit,
    refetchOnReconnect: !edit,
  });
  const catalog = data?.catalog;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-3">
        <button className={legacy ? secondary : primary} onClick={() => setLegacy(false)}>
          Studio services & pricing
        </button>
        <button className={legacy ? primary : secondary} onClick={() => setLegacy(true)}>
          Legacy catalogue
        </button>
        <a className={secondary} href="/testing-booking">
          New studio request
        </a>
      </div>
      {legacy ? (
        children
      ) : (
        <>
          <h1 className={heading}>Studio services & pricing</h1>
          {isError && (
            <p role="alert">
              Could not load the catalogue. <button onClick={() => refetch()}>Retry</button>
            </p>
          )}
          {!data && !isError && <p role="status">Loading…</p>}
          {data && catalog && (
            <>
              <section className="space-y-3">
                <h2 className="font-semibold">Open enquiries ({data.quotes?.length ?? 0})</h2>
                {data.quotes?.map((q) => (
                  <Enquiry
                    key={q.requestId}
                    quote={q}
                    done={() => {
                      void refetch();
                      refresh();
                    }}
                  />
                ))}
              </section>
              <button
                className={secondary}
                onClick={() => setEdit({ category: emptyCategory(catalog.categories.length + 1) })}
              >
                + Add category
              </button>
              {catalog.categories.map((g) => (
                <section key={g.id} className={panel + " p-5"}>
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="mr-auto text-lg font-semibold">
                      {g.name}
                      {!g.active && " · Inactive"}
                    </h2>
                    <button className={secondary} onClick={() => setEdit({ category: g })}>
                      Edit category
                    </button>
                    <button
                      className={secondary}
                      onClick={() => setEdit({ item: emptyItem(g.id, catalog.items.length + 1) })}
                    >
                      + Add service
                    </button>
                  </div>
                  {catalog.items
                    .filter((t) => t.category === g.id)
                    .map((t) => (
                      <button
                        key={t.id}
                        onClick={() => setEdit({ item: t })}
                        className="mt-3 flex w-full flex-wrap items-center justify-between gap-3 border-t border-neutral-700 pt-3 text-left text-sm hover:underline"
                      >
                        <span>
                          {t.name}
                          {t.featured && " ★"} · {t.active ? t.mode : "Inactive"}
                        </span>
                        <span className="text-neutral-300">
                          {t.sizes?.map((p) => "€" + p).join(" / ") ?? (t.price == null ? "Quote" : "€" + t.price)} ·
                          Edit
                        </span>
                      </button>
                    ))}
                </section>
              ))}
              {edit && (
                <Editor
                  data={data}
                  edit={edit}
                  close={() => setEdit(undefined)}
                  done={() => {
                    setEdit(undefined);
                    void refetch();
                  }}
                />
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

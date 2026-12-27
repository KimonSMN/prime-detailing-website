import { useState, type FormEvent, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ClipboardList, Image, Layers, Loader2, Plus, Search, Settings2, Tags } from "lucide-react";
import type { CatalogItem } from "@/lib/testingAdminData";
import { studioImage } from "@/lib/useStudio";
import { CatalogCards } from "./AdminViews";
import { adminTestingRequest } from "@/lib/testingBackend";
import { athensDateKey, getBookingStartTimes } from "@/lib/bookingDuration";
import {
  conflicts,
  studioSchema,
  testingServiceGroups,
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
type Edit = { category: Category } | { item: Treatment; addon?: boolean };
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

function EditorSection({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: typeof Settings2;
  children: ReactNode;
}) {
  return (
    <details className="group rounded-xl border border-neutral-700 bg-[#1b1b1b]">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-5 py-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-[#393939] bg-[#262626] text-neutral-300">
            <Icon size={17} aria-hidden="true" />
          </span>
          <span>
            <span className="block font-semibold text-white">{title}</span>
            <span className="mt-1 block text-sm text-neutral-400">{description}</span>
          </span>
        </span>
        <ChevronDown
          size={18}
          aria-hidden="true"
          className="shrink-0 text-neutral-400 group-open:rotate-180 motion-safe:transition-transform"
        />
      </summary>
      <div className="space-y-4 border-t border-neutral-700 px-5 py-5">{children}</div>
    </details>
  );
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
  const [image, setImage] = useState(value.image);
  const [upgradeSearch, setUpgradeSearch] = useState("");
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
      nameEl: value.nameEl || get("name"),
      description: get("description"),
      descriptionEl: value.descriptionEl || get("description"),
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
        includedEl: item.name ? item.includedEl : get("included"),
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
    <Modal
      title={value.name ? "Edit " + value.name : item ? "New service" : "New category"}
      onClose={close}
      size="wide"
    >
      <form
        className="mt-5 space-y-4"
        aria-busy={busy}
        onSubmit={save}
        onInvalidCapture={(event) => {
          const section = (event.target as HTMLElement).closest("details");
          if (section) section.open = true;
        }}
      >
        <EditorSection icon={Settings2} title="Overview" description="Service names, descriptions and visibility.">
          <div className={grid}>
            <Field label="Name">
              <input className={input} name="name" required defaultValue={value.name} />
            </Field>
            <Field label="Display order">
              <input className={input} type="number" defaultValue={value.order} name="order" required />
            </Field>
          </div>
          <Field label="Description">
            <textarea className={input} name="description" required rows={3} defaultValue={value.description} />
          </Field>
          <div className="flex flex-wrap gap-2 border-t border-[#303030] pt-4 text-sm">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#393939] px-3 py-2 has-[:checked]:bg-[#292929]">
              <input type="checkbox" name="active" defaultChecked={value.active} /> Active
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#393939] px-3 py-2 has-[:checked]:bg-[#292929]">
              <input type="checkbox" name="featured" defaultChecked={value.featured} /> Featured
            </label>
            {item && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#393939] px-3 py-2 has-[:checked]:bg-[#292929]">
                <input type="checkbox" name="surface" defaultChecked={item.surface} /> Surface treatment
              </label>
            )}
          </div>
        </EditorSection>
        <EditorSection icon={Image} title="Service image" description="Choose a site preset or paste the image URL.">
          <div className={grid}>
            <img
              src={studioImage(image || "full")}
              alt="Service image preview"
              className="aspect-video w-full rounded-lg bg-neutral-800 object-cover"
            />
            <Field label="Image URL, site path or preset">
              <input
                name="image"
                required
                className={input}
                value={image}
                onChange={(event) => setImage(event.target.value)}
                list="studio-images"
              />
              <datalist id="studio-images">
                {["full", "hero", "wash", "paint", "ceramic"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </datalist>
            </Field>
          </div>
        </EditorSection>
        {item && (
          <>
            <EditorSection
              icon={Tags}
              title="Pricing & booking"
              description="Set vehicle prices, booking availability and working time."
            >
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
              </div>
            </EditorSection>
            <EditorSection
              icon={ClipboardList}
              title="What’s included"
              description="Edit the list shown on the service page."
            >
              <Field label="Inclusions · one per line · # for section headings">
                <textarea rows={7} className={input} name="included" defaultValue={item.included} />
              </Field>
            </EditorSection>
            <EditorSection
              icon={Layers}
              title="Compatible upgrades"
              description="Choose add-ons and control which options can be combined."
            >
              <div className={grid}>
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
                Use the same group for mutually exclusive upgrades. Missing minutes, multi-day estimates and work over
                one day require manual scheduling. Enter 0 only for upgrades that add no time.
              </p>
              <fieldset>
                <legend className="mb-3 text-sm font-medium">Available upgrades</legend>
                <label className="relative mb-3 block">
                  <Search size={16} className="pointer-events-none absolute left-3 top-3 text-neutral-400" />
                  <input
                    type="search"
                    aria-label="Search upgrades"
                    placeholder="Search by name or group"
                    className={input + " pl-9"}
                    value={upgradeSearch}
                    onChange={(event) => setUpgradeSearch(event.target.value)}
                  />
                </label>
                <div className="grid max-h-72 gap-2 overflow-auto text-sm sm:grid-cols-2">
                  {catalog.items
                    .filter((a) => !a.archived && a.id !== item.id && a.group)
                    .map((a) => (
                      <label
                        key={a.id}
                        hidden={!(a.name + " " + a.group).toLowerCase().includes(upgradeSearch.trim().toLowerCase())}
                        className="rounded-lg border border-neutral-700 px-3 py-2 hover:bg-neutral-800 has-[:checked]:border-emerald-500/60"
                      >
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
            </EditorSection>
          </>
        )}
        <div className="sticky bottom-0 z-10 space-y-3 border-t border-neutral-700 bg-[#1a1b1b] py-3">
          {error && (
            <p role="alert" className="text-red-300">
              {error}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" className={secondary} disabled={busy} onClick={close}>
              Cancel
            </button>
            <button className={primary} disabled={busy}>
              {busy && <Loader2 size={16} aria-hidden="true" className="motion-safe:animate-spin" />}
              {busy ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function AddonEditor({
  item,
  data,
  close,
  done,
}: {
  item: Treatment;
  data: CatalogResponse;
  close: () => void;
  done: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const group = item.group || item.id;
  const addon = { ...item, group };
  const services = testingServiceGroups(data.catalog)
    .flatMap((category) => category.items)
    .filter((service) => !service.surface && !conflicts(service, addon));
  const serviceIds = new Set(services.map((service) => service.id));
  const initialPrice = item.sizes ? Math.min(...item.sizes) : item.price;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "").trim();
    const name = read("name");
    const description = read("description");
    const price = read("price") ? Number(read("price")) : null;
    const compatible = new Set(form.getAll("compatible").map(String));
    const updated = {
      ...addon,
      name,
      description,
      price,
      nameEl: item.nameEl || name,
      descriptionEl: item.descriptionEl || description,
      sizes: price === initialPrice ? item.sizes : null,
      minutes: read("hours") ? Math.round(Number(read("hours")) * 60) : null,
    };
    const catalog = studioSchema.safeParse({
      ...data.catalog,
      items: replace(data.catalog.items, updated).map((service) =>
        serviceIds.has(service.id)
          ? {
              ...service,
              upgrades: [
                ...service.upgrades.filter((id) => id !== item.id),
                ...(compatible.has(service.id) ? [item.id] : []),
              ],
            }
          : service,
      ),
    });
    if (!catalog.success) {
      setError(catalog.error.issues[0]?.message ?? "Check the add-on details.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await post({ action: "save", catalog: catalog.data, revision: data.revision });
      done();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the add-on.");
      setBusy(false);
    }
  }

  return (
    <Modal
      title={item.name ? "Edit " + item.name : "New add-on"}
      onClose={() => {
        if (!busy) close();
      }}
    >
      <form className="space-y-4" onSubmit={save} aria-busy={busy}>
        <Field label="Name">
          <input className={input} name="name" required defaultValue={item.name} />
        </Field>
        <div className={grid}>
          <Field label="Price (€)">
            <input
              className={input}
              name="price"
              {...amount}
              defaultValue={initialPrice ?? ""}
              placeholder="On request"
            />
          </Field>
          <Field label="Duration (hours)">
            <input
              className={input}
              name="hours"
              type="number"
              min={0}
              step="any"
              defaultValue={item.minutes == null ? "" : Number((item.minutes / 60).toFixed(4))}
              placeholder="Not set"
            />
          </Field>
        </div>
        <Field label="Description">
          <textarea className={input} name="description" rows={3} required defaultValue={item.description} />
        </Field>
        <fieldset>
          <legend className="mb-2 text-sm text-neutral-300">Compatible services</legend>
          <div className="max-h-56 divide-y divide-[#303030] overflow-auto rounded-md border border-[#373737]">
            {services.map((service) => (
              <label
                key={service.id}
                className="flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-[#262626]"
              >
                <input
                  type="checkbox"
                  name="compatible"
                  value={service.id}
                  defaultChecked={service.upgrades.includes(item.id)}
                />
                {service.name}
              </label>
            ))}
            {!services.length && <p className="p-3 text-sm text-neutral-400">No compatible active services.</p>}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-[#303030] pt-4">
          <button type="button" className={secondary} disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className={primary} disabled={busy}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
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
        {quote.name} · {quote.service} · {quote.vehicle}
        {quote.size && " (" + quote.size + ")"} · {quote.created.slice(0, 10)}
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
  const [type, setType] = useState<CatalogItem["type"]>("service");
  const [edit, setEdit] = useState<Edit>();
  const [deleting, setDeleting] = useState<CatalogItem>();
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [pendingId, setPendingId] = useState<string>();
  const saving = !!pendingId;
  const [saveError, setSaveError] = useState("");
  const queryClient = useQueryClient();
  const { data, isError, refetch } = useQuery({
    queryKey: ["manage-studio"],
    queryFn: () => adminTestingRequest<CatalogResponse>(api + "?manage=1"),
    gcTime: 0,
    retry: 1,
    refetchOnWindowFocus: !edit && !saving && !deleting,
    refetchOnReconnect: !edit && !saving && !deleting,
  });
  const catalog = data?.catalog;
  const core = testingServiceGroups(catalog, true).flatMap((group) => group.items);
  const upgradeIds = new Set(core.flatMap((item) => item.upgrades));
  const upgrades =
    catalog?.items.filter(
      (item) =>
        !item.archived && (upgradeIds.has(item.id) || (item.mode === "upgrade" && item.category !== "signature")),
    ) ?? [];
  const cardItem = (item: Treatment, cardType: CatalogItem["type"]): CatalogItem => ({
    id: item.id,
    type: cardType,
    name: item.name,
    description: item.description,
    price: item.sizes ? Math.min(...item.sizes) : (item.price ?? 0),
    quote: !item.sizes && item.price == null,
    duration:
      [
        item.labour && item.labour + " hours",
        item.days && item.days + " days",
        item.years && item.years + " years of protection",
      ]
        .filter(Boolean)
        .join(" · ") || (item.minutes == null ? "On request" : item.minutes + " minutes"),
    enabled: item.active,
    compatible: core.filter((service) => service.upgrades.includes(item.id)).map((service) => service.id),
  });
  const services = core.map((item) => cardItem(item, "service"));
  const items = type === "service" ? services : upgrades.map((item) => cardItem(item, "addon"));

  async function reloadCatalogue() {
    await Promise.all([refetch(), queryClient.invalidateQueries({ queryKey: ["testing-studio"] })]);
  }

  async function toggle(item: CatalogItem) {
    if (!data || saving) return;
    setPendingId(item.id);
    setSaveError("");
    try {
      await post({
        action: "save",
        revision: data.revision,
        catalog: {
          ...data.catalog,
          items: data.catalog.items.map((service) =>
            service.id === item.id ? { ...service, active: !item.enabled } : service,
          ),
        },
      });
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : "Could not update service availability.");
    } finally {
      await reloadCatalogue();
      setPendingId(undefined);
    }
  }

  async function deleteItem() {
    if (!data || !deleting || deletingBusy) return;
    setDeletingBusy(true);
    setDeleteError("");
    try {
      await post({
        action: "save",
        revision: data.revision,
        catalog: {
          ...data.catalog,
          items: data.catalog.items.map((item) =>
            item.id === deleting.id ? { ...item, active: false, archived: true } : item,
          ),
        },
      });
      setDeleting(undefined);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Could not delete the catalogue item.");
    } finally {
      await reloadCatalogue();
      setDeletingBusy(false);
    }
  }

  if (legacy) {
    return (
      <>
        <button className={secondary + " mb-5"} onClick={() => setLegacy(false)}>
          Back to testing services
        </button>
        {children}
      </>
    );
  }
  return (
    <>
      <h1 className={heading}>Catalog &amp; Services</h1>
      <div className="my-5 flex flex-wrap items-center gap-2">
        {(
          [
            ["addon", "Add-ons Management"],
            ["service", "Core Services & Pricing"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            aria-pressed={type === key}
            onClick={() => setType(key)}
            className={type === key ? secondary : "px-3 py-2 text-sm text-[#999] hover:text-white"}
          >
            {label}
          </button>
        ))}
        <button
          className={secondary + " ml-auto"}
          disabled={!catalog || saving}
          onClick={() => {
            if (!catalog) return;
            const item = emptyItem(type === "addon" ? "ceramic" : "auto", catalog.items.length + 1);
            setEdit({ item: type === "addon" ? { ...item, mode: "upgrade" } : item, addon: type === "addon" });
          }}
        >
          <Plus size={16} /> Add {type === "addon" ? "add-on" : "service"}
        </button>
      </div>
      {saveError && (
        <p role="alert" className="mb-4 text-sm text-red-400">
          {saveError}
        </p>
      )}
      {isError && (
        <p role="alert">
          Could not load the catalogue. <button onClick={() => refetch()}>Retry</button>
        </p>
      )}
      {!data && !isError && <p role="status">Loading…</p>}
      {catalog && (
        <CatalogCards
          items={items}
          catalog={services}
          type={type}
          busy={saving}
          pendingId={pendingId}
          onToggle={(item) => void toggle(item)}
          onDelete={(item) => {
            if (saving || deletingBusy) return;
            setDeleteError("");
            setDeleting(item);
          }}
          onEdit={(item) => {
            const treatment = catalog.items.find((entry) => entry.id === item.id);
            if (treatment) setEdit({ item: treatment, addon: type === "addon" });
          }}
        />
      )}
      {data && (
        <details className={panel + " mt-6 space-y-3 p-5"}>
          <summary className="cursor-pointer font-semibold">Open enquiries ({data.quotes?.length ?? 0})</summary>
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
        </details>
      )}
      <button className={secondary + " mt-5"} onClick={() => setLegacy(true)}>
        Legacy catalogue
      </button>
      {deleting && (
        <Modal
          title={"Delete " + deleting.name + "?"}
          onClose={() => {
            if (!deletingBusy) setDeleting(undefined);
          }}
        >
          <p className="text-sm leading-relaxed text-neutral-300">
            This removes the item from the CRM catalogue, Testing Services, and Testing Booking. Existing booking
            records are preserved.
          </p>
          {deleteError && (
            <p role="alert" className="mt-4 text-sm text-red-300">
              {deleteError}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" className={secondary} disabled={deletingBusy} onClick={() => setDeleting(undefined)}>
              Cancel
            </button>
            <button
              type="button"
              className="rounded-md bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 disabled:opacity-50"
              disabled={deletingBusy}
              onClick={() => void deleteItem()}
            >
              {deletingBusy ? "Deleting…" : "Delete item"}
            </button>
          </div>
        </Modal>
      )}
      {edit &&
        data &&
        ("item" in edit && edit.addon ? (
          <AddonEditor
            item={edit.item}
            data={data}
            close={() => setEdit(undefined)}
            done={() => {
              setEdit(undefined);
              void reloadCatalogue();
            }}
          />
        ) : (
          <Editor
            data={data}
            edit={edit}
            close={() => setEdit(undefined)}
            done={() => {
              setEdit(undefined);
              void reloadCatalogue();
            }}
          />
        ))}
    </>
  );
}

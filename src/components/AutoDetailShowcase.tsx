import type { ReactNode } from "react";
import { Check, ImageIcon } from "lucide-react";
import type { Treatment } from "@/lib/studioCatalog";

type Chapter = "exterior" | "interior" | "protections" | "upgrades";
type Photo = { src: string; alt: string };

// Add approved result photos here by catalogue service ID and chapter.
const photos: Record<string, Partial<Record<Chapter, Photo>>> = {};

const titles: Record<Chapter, string> = {
  exterior: "Exterior",
  interior: "Interior",
  protections: "Protections",
  upgrades: "Optional Upgrades",
};

const finish = /\b(sealant|wax|coating|protect(?:ion|ant|ive)|conditioning|conditioner|dressing)\b/i;

function includedChapters(service: Treatment, lines: string[], premium: Treatment[]) {
  const chapters = { exterior: [] as string[], interior: [] as string[], protections: [] as string[] };
  let area: keyof typeof chapters = service.id === "interior-premium" ? "interior" : "exterior";
  for (const line of lines) {
    if (line.startsWith("# ")) {
      const label = line.slice(2).trim().toLowerCase();
      if (label.startsWith("interior")) area = "interior";
      if (label.startsWith("exterior")) area = "exterior";
      if (label.startsWith("protection")) area = "protections";
      continue;
    }
    const reference = service.id === "complete" && premium.find(
      (item) => line.toLowerCase() === ("Everything in " + item.name).toLowerCase(),
    );
    if (reference) {
      const included = includedChapters(reference, reference.included.split("\n").filter(Boolean), []);
      for (const key of ["exterior", "interior", "protections"] as const) {
        chapters[key].push(...included[key]);
      }
    } else {
      const chapter = /^everything in interior\b/i.test(line) ? "interior" : area;
      chapters[finish.test(line) ? "protections" : chapter].push(line);
    }
  }
  return chapters;
}

export function AutoDetailShowcase({
  service, title, description, hero, lines, premium, upgrades, pricing,
}: {
  service: Treatment;
  title: string;
  description: string;
  hero: string;
  lines: string[];
  premium: Treatment[];
  upgrades: { id: string; name: string; description: string }[];
  pricing: ReactNode;
}) {
  const included = includedChapters(service, lines, premium);
  const chapters: { id: Chapter; content: ReactNode }[] = [];
  for (const id of ["exterior", "interior", "protections"] as const) {
    const details = [...new Set(included[id])];
    if (details.length) chapters.push({
      id,
      content: <ul className="space-y-3">
        {details.map((line) => <li key={line} className="flex items-start gap-3">
          <Check size={17} aria-hidden="true" className="mt-1 shrink-0 text-neutral-500" />
          <span>{line}</span>
        </li>)}
      </ul>,
    });
  }
  if (upgrades.length) chapters.push({
    id: "upgrades",
    content: <dl className="divide-y divide-white/10">
      {upgrades.map((upgrade) => <div key={upgrade.id} className="py-3 first:pt-0 last:pb-0">
        <dt className="font-medium text-white">{upgrade.name}</dt>
        {upgrade.description && <dd className="mt-1 text-sm leading-relaxed text-neutral-400">{upgrade.description}</dd>}
      </div>)}
    </dl>,
  });

  return <article className="mt-10">
    <header className="grid items-center gap-8 pb-12 md:grid-cols-2 md:gap-14 md:pb-20">
      <div>
        <h1 className="text-[clamp(2.75rem,6vw,5.5rem)] font-bold leading-[1.02] tracking-tight">{title}</h1>
        <p className="mt-5 max-w-lg text-lg leading-relaxed text-neutral-300">{description}</p>
      </div>
      <img className="aspect-video w-full rounded-[20px] object-cover" src={hero} alt="" />
    </header>
    {chapters.map(({ id, content }, index) => {
      const photo = photos[service.id]?.[id];
      return <section key={id} aria-labelledby={id} className="grid items-center gap-7 border-t border-white/15 py-10 md:grid-cols-2 md:gap-14 md:py-16">
        <div className={index % 2 === 0 ? "md:order-2" : undefined}>
          <h2 id={id} className="mb-5 text-3xl font-semibold tracking-tight sm:text-4xl">{titles[id]}</h2>
          <div className="leading-relaxed text-neutral-300">{content}</div>
        </div>
        {photo ? <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async"
          className="aspect-[4/3] w-full rounded-[20px] object-cover" /> :
          <div aria-hidden="true" className="grid aspect-[4/3] place-items-center rounded-[20px] border border-white/10 bg-[#181818] text-neutral-600">
            <ImageIcon size={28} strokeWidth={1.2} />
          </div>}
      </section>;
    })}
    <section aria-labelledby="detail-pricing" className="border-t border-white/15 pt-10 md:pt-16">
      <div className="rounded-[20px] bg-[#181818] p-6 sm:p-10">
        <h2 id="detail-pricing" className="mb-6 text-3xl font-semibold tracking-tight">Price &amp; hours</h2>
        {pricing}
      </div>
    </section>
  </article>;
}

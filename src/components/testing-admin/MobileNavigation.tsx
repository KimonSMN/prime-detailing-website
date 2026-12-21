import { useEffect, useRef, useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";

type NavigationItem<T extends string> = { id: T; label: string; icon?: ReactNode; badge?: ReactNode };

export function MobileNavigation<T extends string>({ items, current, onNavigate, footer }: {
  items: readonly NavigationItem<T>[]; current: T; onNavigate: (id: T) => void; footer?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element || !open) return;
    element.showModal();
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener("change", closeOnDesktop);
    closeOnDesktop();
    return () => {
      desktop.removeEventListener("change", closeOnDesktop);
      element.close();
      trigger.current?.focus({ preventScroll: true });
    };
  }, [open]);
  return <div className="sticky top-0 z-40 border-b border-[#303030] bg-[#111212] lg:hidden">
    <div className="flex min-h-14 items-center justify-between gap-3 px-4">
      <span className="text-base font-medium">Prime Detailing</span>
      <button ref={trigger} type="button" aria-label="Open navigation menu" aria-expanded={open}
        onClick={() => setOpen(true)} className="inline-flex size-11 items-center justify-center rounded-md border border-[#373737] text-[#eee]">
        <Menu size={21} />
      </button>
    </div>
    <dialog ref={dialog} data-lenis-prevent="" aria-label="Workspace navigation" onCancel={(event) => { event.preventDefault(); setOpen(false); }}
      onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}
      className="workspace-navigation-dialog fixed inset-y-0 left-0 right-auto m-0 h-dvh max-h-dvh w-[min(20rem,90vw)] max-w-none overflow-y-auto border-r border-[#373737] bg-[#171818] p-4 text-white backdrop:bg-black/65">
      <div className="flex items-center justify-between gap-3">
        <span className="font-semibold">Prime Detailing</span>
        <button type="button" aria-label="Close navigation menu" onClick={() => setOpen(false)}
          className="inline-flex size-11 items-center justify-center rounded-md border border-[#373737]"><X size={20} /></button>
      </div>
      <nav aria-label="Workspace pages" className="mt-5 space-y-1">
        {items.map(({ id, label, icon, badge }) => <button key={id} type="button" aria-current={current === id ? "page" : undefined}
          onClick={() => { setOpen(false); onNavigate(id); }}
          className={"flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-left text-sm " + (current === id ? "bg-white font-medium text-[#111]" : "text-[#ddd] hover:bg-[#292929]")}>
          {icon}{label}{badge && <span className="ml-auto">{badge}</span>}
        </button>)}
      </nav>
      {footer && <div className="mt-6 border-t border-[#303030] pt-4">{footer}</div>}
    </dialog>
  </div>;
}

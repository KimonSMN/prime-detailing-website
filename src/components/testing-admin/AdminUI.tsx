import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export const panel = "rounded-lg border border-[#303030] bg-[#1b1b1b]";
export const control = "rounded-md border border-[#373737] bg-[#1b1b1b] px-3 py-2 text-sm text-white outline-none placeholder:text-[#858585] focus:border-[#aaa]";
export const secondary = "inline-flex items-center justify-center gap-2 rounded-md border border-[#373737] bg-[#1b1b1b] px-3 py-2 text-sm text-[#ddd] hover:bg-[#292929]";
export const primary = "inline-flex items-center justify-center gap-2 rounded-md bg-white px-4 py-2 text-sm font-medium text-[#111] hover:bg-[#ddd] disabled:cursor-not-allowed disabled:opacity-40";
export const heading = "text-3xl font-semibold tracking-tight text-white";

export function Modal({ title, children, onClose, size = "default", hideScrollbar = false }: { title: string; children: ReactNode; onClose: () => void; size?: "default" | "wide" | "compact"; hideScrollbar?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const detail = size !== "default";
  useLayoutEffect(() => {
    const dialog = ref.current;
    const previousFocus = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog ref={ref} data-lenis-prevent="" aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className={"fixed inset-0 m-auto w-[calc(100%-2rem)] overflow-y-auto overscroll-contain text-white " + (hideScrollbar ? "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden " : "") + (detail
        ? "max-h-[calc(100dvh-16px)] rounded-md border border-[#303030] bg-[#151616] p-[18px] backdrop:bg-black/70 backdrop:backdrop-blur-[2px] "
        : "max-h-[90dvh] rounded-xl border border-[#383838] bg-[#191919] p-6 shadow-2xl backdrop:bg-black/70 ") +
        (size === "wide" ? "max-w-[720px]" : size === "compact" ? "max-w-[370px]" : "max-w-lg")}>
      <div className={detail ? "pr-7" : "mb-5 flex items-center justify-between gap-4"}>
        <h2 id={titleId} className={detail ? "text-xl font-bold leading-tight uppercase" : "text-xl font-semibold"}>{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close dialog" className={detail
          ? "absolute right-2 top-2 inline-flex size-6 items-center justify-center rounded border border-[#353535] bg-[#202020] text-[#aaa] hover:text-white"
          : secondary}><X size={detail ? 14 : 16} /></button>
      </div>
      {children}
    </dialog>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="flex flex-col gap-1.5 text-sm text-[#bbb]"><span>{label}</span>{children}</label>;
}

export function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    Pending: "border-amber-500/25 bg-amber-500/10 text-amber-400",
    Confirmed: "border-sky-500/25 bg-sky-500/10 text-sky-400",
    Completed: "border-green-500/25 bg-green-500/10 text-green-400",
  };
  return <span className={"inline-flex rounded border px-2 py-1 text-[11px] font-medium uppercase " + (colors[status] ?? "")}>{status}</span>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="p-6 text-sm text-[#999]">{children}</p>;
}

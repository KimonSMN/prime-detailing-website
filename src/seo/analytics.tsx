import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { usePublicLanguage } from "./usePublicLanguage";
import { publicPages, servicePages } from "./pages";

import { measurementId, preferenceKey, trackPublicEvent, updateAnalytics } from "./tracking";

export function AnalyticsConsent() {
  const { pathname } = useLocation();
  const lang = usePublicLanguage();
  const isPublic = Object.prototype.hasOwnProperty.call(publicPages, pathname.replace(/\/+$/, "") || "/");
  const [choice, setChoice] = useState(() => {
    try { return localStorage.getItem(preferenceKey); } catch { return null; }
  });
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    if (!measurementId) return;
    updateAnalytics(isPublic && choice === "yes");
    if (!isPublic || choice !== "yes") return;
    trackPublicEvent("page_view");
    if (servicePages.some((service) => service.path === pathname)) trackPublicEvent("service_view");
    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const href = link?.getAttribute("href");
      if (!href) return;
      if (href.startsWith("tel:")) trackPublicEvent("click_to_call");
      else if (/^https:\/\/(?:wa\.me|api\.whatsapp\.com)\//i.test(href)) trackPublicEvent("whatsapp_click");
      else if (/^\/(?:en\/)?(?:booking|paint-correction-booking)(?:[?#/]|$)/.test(href)) trackPublicEvent("booking_cta_click");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [isPublic, pathname, choice]);

  if (!measurementId || !isPublic) return null;
  const choose = (value: string) => {
    try { localStorage.setItem(preferenceKey, value); } catch { /* use the choice for this visit */ }
    if (value !== "yes") updateAnalytics(false);
    setChoice(value);
    setShowSettings(false);
  };
  return choice && !showSettings
    ? <div className="bg-background px-5 pb-3 text-center"><button type="button" className="text-xs text-muted-foreground underline"
        onClick={() => setShowSettings(true)}>{lang === "el" ? "Ρυθμίσεις αναλυτικών στοιχείων" : "Analytics settings"}</button></div>
    : <aside aria-label={lang === "el" ? "Επιλογή αναλυτικών στοιχείων" : "Analytics preference"}
        className="fixed inset-x-4 bottom-4 z-[60] mx-auto max-w-lg rounded-lg border border-border bg-background p-4 text-foreground shadow-xl">
        <p className="text-sm">{lang === "el"
          ? "Με την άδειά σας, χρησιμοποιούμε Google Analytics για να μετράμε επισκέψεις και αιτήματα κράτησης."
          : "With your permission, we use Google Analytics to measure visits and booking requests."}</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button type="button" className="rounded border border-border px-3 py-2 text-sm" onClick={() => choose("no")}>{lang === "el" ? "Απόρριψη" : "Decline"}</button>
          <button type="button" className="rounded border border-border px-3 py-2 text-sm" onClick={() => choose("yes")}>{lang === "el" ? "Αποδοχή" : "Allow analytics"}</button>
        </div>
      </aside>;
}

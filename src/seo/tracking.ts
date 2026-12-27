import { localizedPath, publicPages, SITE, type Language } from "./pages";

type EventName = "booking_submitted" | "generate_lead" | "click_to_call" | "booking_cta_click" | "whatsapp_click" | "service_view" | "page_view";
type Tracker = (...args: unknown[]) => void;
export const measurementId = /^G-[A-Z0-9]+$/.test(import.meta.env.VITE_GA4_MEASUREMENT_ID ?? "")
  ? import.meta.env.VITE_GA4_MEASUREMENT_ID as string : undefined;
export const preferenceKey = "prime-analytics-v1";
let enabled = false;
let tag: Tracker | undefined;

function currentPage() {
  const full = location.pathname.replace(/\/+$/, "") || "/";
  const lang: Language = /^\/en(?:\/|$)/.test(full) ? "en" : "el";
  const path = lang === "en" ? full.slice(3) || "/" : full;
  return Object.prototype.hasOwnProperty.call(publicPages, path) ? { path, lang } : undefined;
}

export function trackPublicEvent(event: EventName) {
  if (!enabled || !tag) return;
  const page = currentPage();
  if (!page) return;
  tag("event", event, { page_location: SITE + localizedPath(page.path, page.lang), page_referrer: "" });
}

export function updateAnalytics(allowed: boolean) {
  if (!measurementId) return;
  Reflect.set(window, "ga-disable-" + measurementId, !allowed);
  enabled = allowed;
  if (!allowed) return;
  if (!tag) {
    const queue: unknown[] = [];
    Reflect.set(window, "dataLayer", queue);
    // The Google tag consumes the arguments object produced by its documented bootstrap.
    // eslint-disable-next-line prefer-rest-params
    tag = function (..._args: unknown[]) { queue.push(arguments); };
    Reflect.set(window, "gtag", tag);
    tag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    tag("consent", "update", { analytics_storage: "granted" });
    tag("js", new Date());
    const page = currentPage();
    tag("config", measurementId, {
      send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
      page_referrer: "", page_location: page ? SITE + localizedPath(page.path, page.lang) : SITE + "/",
    });
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
    document.head.append(script);
  }
}

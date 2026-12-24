import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import type { CatalogResponse, Category, Treatment, Size } from "@/lib/studioCatalog";
import { priceFor } from "@/lib/studioCatalog";
import { adminTestingRequest } from "@/lib/testingBackend";
import full from "@/assets/home/full.png";
import paint from "@/assets/home/paint.png";
import ceramic from "@/assets/home/ceramic.png";
import hero from "@/assets/home/hero.png";
import wash from "@/assets/services/maintenance-wash.png";

const images: Record<string, string> = { full, paint, ceramic, hero, wash };
export const studioImage = (key: string) => images[key] ?? key;
export const pill =
  "inline-flex min-h-[52px] items-center justify-center rounded-full bg-white px-8 py-3 text-center text-sm font-bold text-black hover:bg-neutral-200 disabled:opacity-50";
export const eyebrow = "font-mono text-xs uppercase tracking-[.15em] text-neutral-400";

export function useStudio() {
  const { t, i18n } = useTranslation("studio");
  const el = i18n.resolvedLanguage === "el";
  const { data, isError } = useQuery({
    queryKey: ["testing-studio"],
    queryFn: () => adminTestingRequest<CatalogResponse>("/api/testing-booking"),
    retry: 1,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
  function name(item: Category) {
    return el ? item.nameEl : item.name;
  }
  function description(item: Category) {
    return el ? item.descriptionEl : item.description;
  }
  function lines(item: Treatment) {
    return (el ? item.includedEl : item.included).split("\n").filter(Boolean);
  }
  function money(price: number | null) {
    return price == null
      ? t("onRequest")
      : new Intl.NumberFormat(el ? "el-GR" : "en-IE", {
          style: "currency",
          currency: "EUR",
          minimumFractionDigits: 0,
        }).format(price);
  }
  function cost(item: Treatment, size?: Size) {
    const price = item.sizes ? (size ? priceFor(item, size) : Math.min(...item.sizes)) : item.price;
    return (price != null && item.mode !== "upgrade" && !(item.sizes && size) ? t("from") + " " : "") + money(price);
  }
  function timing(item: Treatment) {
    return [
      item.labour && item.labour + " " + t("labour"),
      item.days && item.days + " " + t("days"),
      item.years && item.years + " " + t("years"),
    ]
      .filter(Boolean)
      .join(" · ");
  }
  return {
    catalog: data?.catalog,
    revision: data?.revision,
    isError,
    t,
    name,
    description,
    lines,
    money,
    cost,
    timing,
  };
}

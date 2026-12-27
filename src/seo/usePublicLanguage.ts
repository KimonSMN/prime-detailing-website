import { useTranslation } from "react-i18next";

export function usePublicLanguage() {
  const { i18n } = useTranslation();
  return i18n.resolvedLanguage === "en" ? "en" : "el";
}

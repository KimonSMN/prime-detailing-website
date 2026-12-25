import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";

import enStudio from "./locales/en/studio.json";
import elStudio from "./locales/el/studio.json";
import en from "./locales/en/common.json";
import el from "./locales/el/common.json";

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { common: en, studio: enStudio },
      el: { common: el, studio: elStudio },
    },
    fallbackLng: "en",
    supportedLngs: ["en", "el"],
    load: "languageOnly", // <-- normalize en-US -> en
    ns: ["common", "studio"],
    defaultNS: "common",
    interpolation: { escapeValue: false },
    detection: {
      order: ["querystring", "localStorage", "htmlTag", "navigator"],
      lookupQuerystring: "lng",
      caches: ["localStorage"],
    },
    returnEmptyString: false, // safer: don’t treat "" as valid
  });

i18n.on("languageChanged", (lng) => {
  document.documentElement.lang = lng || "en";
});

export const testingI18n = i18n.createInstance();
void testingI18n.init({
  lng: "en",
  supportedLngs: ["en"],
  resources: { en: { common: en, studio: enStudio } },
  ns: ["common", "studio"],
  defaultNS: "common",
  interpolation: { escapeValue: false },
  initImmediate: false,
});

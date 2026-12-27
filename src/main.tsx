// main.tsx (or index.tsx)
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import i18n from "i18next";
import "./i18n";
import { localizedPath, publicPages } from "./seo/pages";
import { HelmetProvider } from "react-helmet-async";

const url = new URL(window.location.href);
const path = url.pathname.replace(/^\/en(?=\/|$)/, "").replace(/\/+$/, "") || "/";
const preferred = url.searchParams.get("lng");
if (Object.prototype.hasOwnProperty.call(publicPages, path) && (preferred === "el" || preferred === "en")) {
  url.pathname = localizedPath(path, preferred);
  url.searchParams.delete("lng");
  window.history.replaceState(window.history.state, "", url);
  void i18n.changeLanguage(preferred);
}

createRoot(document.getElementById("root")!).render(
  <HelmetProvider>
    <App />
  </HelmetProvider>
);

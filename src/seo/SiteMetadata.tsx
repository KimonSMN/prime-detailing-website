import { Helmet } from "react-helmet-async";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { metaElements } from "./MetaTags";
import { privatePaths, publicPaths } from "./metadata";

// Capture the deployment-level restriction before Helmet starts updating the head.
const preview = document.querySelector('meta[name="prime-preview"]') !== null;

export function SiteMetadata() {
  const { pathname } = useLocation();
  const { i18n } = useTranslation();
  const lang = i18n.resolvedLanguage === "en" ? "en" : "el";
  const metadataLanguage = new URLSearchParams(window.location.search).get("lng") === "en" ? "en" : "el";
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  const known = publicPaths.includes(path) || privatePaths.includes(path) || path.startsWith("/testing-services/");
  return <Helmet htmlAttributes={{ lang }}>{metaElements(known ? path : "/404", metadataLanguage, preview)}</Helmet>;
}

import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import { localizedPath } from "@/seo/pages";

function FlagEN() {
  // Simplified UK flag (Union Jack)
  return (
    <svg viewBox="0 0 60 36" className="h-4 w-6 rounded-sm overflow-hidden">
      <rect width="60" height="36" fill="#012169" />
      <path d="M0,0 60,36 M60,0 0,36" stroke="#fff" strokeWidth="10" />
      <path d="M0,0 60,36 M60,0 0,36" stroke="#C8102E" strokeWidth="6" />
      <path d="M30,0 v36 M0,18 h60" stroke="#fff" strokeWidth="12" />
      <path d="M30,0 v36 M0,18 h60" stroke="#C8102E" strokeWidth="8" />
    </svg>
  );
}

function FlagEL() {
  // Greek flag
  return (
    <svg viewBox="0 0 90 60" className="h-4 w-6 rounded-sm overflow-hidden">
      <rect width="90" height="60" fill="#0D5EAF" />
      {Array.from({ length: 5 }).map((_, i) => (
        <rect key={i} y={i * 12 + 6} width="90" height="6" fill="#fff" />
      ))}
      <rect width="36" height="36" fill="#0D5EAF" />
      <rect y="15" width="36" height="6" fill="#fff" />
      <rect x="15" width="6" height="36" fill="#fff" />
    </svg>
  );
}

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const isEL = i18n.resolvedLanguage?.startsWith("el");

  const { pathname, search, hash } = useLocation();
  const params = new URLSearchParams(search);
  params.delete("lng");
  const suffix = (params.size ? "?" + params.toString() : "") + hash;

  return (
    <div
      className="relative select-none"
      role="group"
      aria-label="Language Switcher"
    >
      <div className="relative flex items-center gap-1 rounded-full bg-background/70 backdrop-blur px-1 py-1 border border-border shadow-sm">
        {/* Animated pill */}
        <div
          className={`absolute top-1 bottom-1 w-[50%] rounded-full bg-zinc-200/10 transition-all duration-300 ${
            isEL ? "right-1" : "left-1"
          }`}
          aria-hidden="true"
        />
        <a
          lang="en" hrefLang="en" href={localizedPath(pathname, "en") + suffix}
          className={`relative z-10 flex items-center gap-2 px-3 py-1.5 rounded-full transition-colors ${
            !isEL
              ? "text-secondary"
              : "text-foreground/70 hover:text-foreground"
          }`}
          aria-current={!isEL}
        >
          <FlagEN />
          <span className="text-sm font-medium">EN</span>
        </a>
        <a
          lang="el" hrefLang="el" href={localizedPath(pathname, "el") + suffix}
          className={`relative z-10 flex items-center gap-2 px-3 py-1.5 rounded-full transition-colors ${
            isEL ? "text-secondary" : "text-foreground/70 hover:text-foreground"
          }`}
          aria-current={isEL}
        >
          <FlagEL />
          <span className="text-sm font-medium">EL</span>
        </a>
      </div>
    </div>
  );
}

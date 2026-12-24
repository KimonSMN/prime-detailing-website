import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "./ui/language-switcher";
import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import "@fontsource-variable/inter";

const linkClass = "whitespace-nowrap text-base font-normal leading-6";
const bookingClass =
  "inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-[9px] border border-white bg-white/10 px-[19px] text-base font-bold leading-6 hover:bg-white/20";

export default function SiteNavigation() {
  const { t } = useTranslation("studio");
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <nav
      aria-label="Main navigation"
      className="relative z-10 flex h-[65px] shrink-0 items-center justify-between gap-4 border-b border-white/[.31] bg-gradient-to-r from-transparent to-[#0d0d0d]/80 px-4 font-[family-name:'Inter_Variable',Arial,sans-serif] font-normal text-white backdrop-blur-sm sm:px-8 md:h-[73px]"
      onKeyDown={(event) => {
        if (event.key === "Escape" && menuOpen) {
          closeMenu();
          event.currentTarget.querySelector("button")?.focus();
        }
      }}
    >
      {/* Edit the destinations here to update navigation across every page. */}
      <Link
        to="/testing-home-page"
        className="whitespace-nowrap text-sm font-bold leading-7 sm:text-lg md:text-xl"
        onClick={closeMenu}
      >
        Prime Detailing
      </Link>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-white/10 lg:hidden"
        aria-label={menuOpen ? "Close menu" : "Open menu"}
        aria-expanded={menuOpen}
        aria-controls="home-navigation-links"
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
      </button>
      <div
        id="home-navigation-links"
        className={cn(
          "max-lg:absolute max-lg:right-4 max-lg:top-full max-lg:w-[min(224px,calc(100%_-_32px))] max-lg:flex-col max-lg:gap-1 max-lg:rounded-[9px] max-lg:border max-lg:border-white/[.31] max-lg:bg-[#0d0d0d] max-lg:p-2 max-lg:[&_a]:px-3 max-lg:[&_a]:py-2.5 lg:flex lg:items-center md:gap-4 lg:gap-8",
          menuOpen ? "flex" : "hidden",
        )}
      >
        <Link to="/testing-home-page" className={linkClass} onClick={closeMenu}>
          {t("home").toUpperCase()}
        </Link>
        <Link to="/testing-services" className={linkClass} onClick={closeMenu}>
          {t("services").toUpperCase()}
        </Link>
        <Link to="/testing-collection" className={linkClass} onClick={closeMenu}>
          {t("collection").toUpperCase()}
        </Link>
        <Link to="/testing-booking" className={bookingClass} onClick={closeMenu}>
          {t("book")}
        </Link>
        <LanguageSwitcher />
      </div>
    </nav>
  );
}

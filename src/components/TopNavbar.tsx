// src/components/TopNavbar.tsx
import { Link, NavLink } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LanguageSwitcher } from "@/components/ui/language-switcher";

const TopNavbar = () => {
  const [open, setOpen] = useState(false);
  const { i18n } = useTranslation();
  const greek = i18n.resolvedLanguage === "el";

  return (
    <header className="sticky top-0 z-50 bg-background border-b border-border">
      {/* Top bar */}
      <div className="mx-auto flex items-center justify-between px-4 py-3 md:py-4">
        {/* Left: Brand */}
        <Link
          to="/"
          className="
          font-extrabold tracking-wide
          text-sm sm:text-lg md:text-xl
          text-foreground hover:text-foreground/90
          ml-4
        "
          aria-label="Prime Detailing home"
        >
          PRIME
          <span className="text-secondary ml-1.5 text-sm sm:text-lg md:text-xl">
            DETAILING
          </span>
        </Link>

        {/* Right: Desktop nav + Mobile button */}
        <div className="flex items-center justify-end mr-4">
          {/* Desktop menu */}
          <nav className="hidden md:flex items-center gap-8">
            <NavLink
              to="/"
              className={({ isActive }) =>
                `text-base font-medium ${
                  isActive
                    ? "text-secondary"
                    : "text-muted-foreground hover:text-foreground"
                }`
              }
            >
              {greek ? "Αρχική" : "Home"}
            </NavLink>

            <NavLink
              to="/services"
              className={({ isActive }) =>
                `text-base font-medium ${
                  isActive
                    ? "text-secondary"
                    : "text-muted-foreground hover:text-foreground"
                }`
              }
            >
              {greek ? "Υπηρεσίες" : "Services"}
            </NavLink>

            <NavLink
              to="/gallery"
              className={({ isActive }) =>
                `text-base font-medium ${
                  isActive
                    ? "text-secondary"
                    : "text-muted-foreground hover:text-foreground"
                }`
              }
            >
              {greek ? "Συλλογή" : "Gallery"}
            </NavLink>

            {/* Language selector (desktop) */}
            <div className="pl-2 border-l pr-2 border-r border-border">
              <LanguageSwitcher />
            </div>

            <Link
              to="/booking"
              className="
                rounded-full
                bg-blue-500
                text-black
                px-5 py-2
                text-base font-semibold
                hover:bg-blue-600
                transition
              "
            >
              {greek ? "Κλείστε ραντεβού" : "Book an Appointment"}
            </Link>
          </nav>

          {/* Mobile menu button */}
          <button
            className="md:hidden p-2 rounded-md hover:bg-accent"
            onClick={() => setOpen(!open)}
            aria-label={greek ? "Μενού" : "Menu"}
            aria-expanded={open}
          >
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {open && (
        <div className="absolute right-4 mt-2 w-56 rounded-lg border border-border bg-background shadow-lg md:hidden">
          {/* Language selector row */}
          <div className="flex justify-end p-2">
            <LanguageSwitcher />
          </div>
          <div className="h-px bg-border" />

          <nav className="flex flex-col p-2 text-right">
            <NavLink
              to="/"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2 text-base font-medium ${
                  isActive
                    ? "text-secondary"
                    : "text-foreground hover:text-secondary"
                }`
              }
            >
              {greek ? "Αρχική" : "Home"}
            </NavLink>

            <NavLink
              to="/services"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2 text-base font-medium ${
                  isActive
                    ? "text-secondary"
                    : "text-foreground hover:text-secondary"
                }`
              }
            >
              {greek ? "Υπηρεσίες" : "Services"}
            </NavLink>

            <NavLink
              to="/gallery"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `block px-3 py-2 text-base font-medium ${
                  isActive
                    ? "text-secondary"
                    : "text-foreground hover:text-secondary"
                }`
              }
            >
              {greek ? "Συλλογή" : "Gallery"}
            </NavLink>

            <NavLink
              to="/booking"
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `
                  block px-3 py-2
                  rounded-md
                  text-base font-semibold
                  text-center
                  border
                  transition
                  ${
                    isActive
                      ? "bg-secondary border-secondary text-black hover:bg-secondary-hover"
                      : "border-secondary text-foreground hover:bg-secondary/10 hover:text-secondary"
                  }
                `
              }
            >
              {greek ? "Κλείστε ραντεβού" : "Book an Appointment"}
            </NavLink>
          </nav>
        </div>
      )}
    </header>
  );
};

export default TopNavbar;

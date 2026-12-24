import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import "@fontsource-variable/inter";

const linkClass = "whitespace-nowrap text-base font-normal leading-6";
const bookingClass =
  "inline-flex min-h-10 items-center justify-center whitespace-nowrap rounded-[9px] border border-white bg-white/10 px-[19px] text-base font-bold leading-6 hover:bg-white/20";

export default function SiteNavigation({ variant = "default" }: { variant?: "default" | "services" }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);
  const servicesVariant = variant === "services";

  return (
    <nav
      aria-label="Main navigation"
      className={cn(
        "relative z-10 flex h-[65px] shrink-0 items-center justify-between gap-4 border-b border-white/[.31] bg-gradient-to-r from-transparent to-[#0d0d0d]/80 px-4 font-[family-name:'Inter_Variable',Arial,sans-serif] font-normal text-white backdrop-blur-sm sm:px-8 md:h-[73px]",
        servicesVariant && "xl:h-[104px] xl:px-8",
      )}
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
        className={cn(
          "whitespace-nowrap text-sm font-bold leading-7 sm:text-lg md:text-xl",
          servicesVariant && "xl:text-[36px] xl:leading-[44px]",
        )}
        onClick={closeMenu}
      >
        Prime Detailing
      </Link>
      <button
        type="button"
        className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-white/10 md:hidden"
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
          "max-md:absolute max-md:right-4 max-md:top-full max-md:w-[min(224px,calc(100%_-_32px))] max-md:flex-col max-md:gap-1 max-md:rounded-[9px] max-md:border max-md:border-white/[.31] max-md:bg-[#0d0d0d] max-md:p-2 max-md:[&_a]:px-3 max-md:[&_a]:py-2.5 md:flex md:items-center md:gap-8",
          servicesVariant && "xl:gap-12",
          menuOpen ? "flex" : "hidden",
        )}
      >
        <Link
          to="/testing-home-page"
          className={cn(linkClass, servicesVariant && "xl:text-2xl xl:leading-[29px]")}
          onClick={closeMenu}
        >
          HOME
        </Link>
        <Link
          to="/testing-services"
          className={cn(linkClass, servicesVariant && "xl:text-2xl xl:leading-[29px]")}
          onClick={closeMenu}
        >
          SERVICES
        </Link>
        <Link
          to="/testing-collection"
          className={cn(linkClass, servicesVariant && "xl:text-2xl xl:leading-[29px]")}
          onClick={closeMenu}
        >
          COLLECTION
        </Link>
        <Link
          to="/testing-booking"
          className={cn(bookingClass, servicesVariant && "xl:min-h-[50px] xl:w-[269px] xl:text-[22px] xl:leading-[29px]")}
          onClick={closeMenu}
        >
          Book An Appointment
        </Link>
      </div>
    </nav>
  );
}

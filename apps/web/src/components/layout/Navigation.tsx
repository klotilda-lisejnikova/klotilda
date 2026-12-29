"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { instagramUrl } from "@klotilda/domain";
import { Link, usePathname } from "@/i18n/navigation";
import LanguageSwitcher from "@/components/ui/LanguageSwitcher";

interface NavLink {
  href: string;
  label: string;
}

const MOBILE_MENU_ID = "mobile-menu";

/** Whether the page belongs to the link: the shop's does on every page of the shop. */
const isCurrent = (href: string, pathname: string) =>
  !href.includes("#") && (pathname === href || pathname.startsWith(`${href}/`));

export default function Navigation({ links }: { links: NavLink[] }) {
  const t = useTranslations("nav");
  const instagram = useTranslations("home.contact")("instagram");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // While the phone menu is open: Esc closes it, the page underneath does not scroll, and it
  // closes by itself once the window grows to the desktop layout.
  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const desktop = window.matchMedia("(min-width: 768px)");
    const onDesktop = () => desktop.matches && setOpen(false);

    window.addEventListener("keydown", onKey);
    desktop.addEventListener("change", onDesktop);
    const root = document.documentElement;
    const previousOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    return () => {
      window.removeEventListener("keydown", onKey);
      desktop.removeEventListener("change", onDesktop);
      root.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <>
      {/* Desktop */}
      <nav className="hidden items-center gap-6 md:flex">
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            aria-current={isCurrent(link.href, pathname) ? "page" : undefined}
            className="hover:text-moss-deep decoration-moss text-sm text-stone-600 decoration-2 underline-offset-8 transition-colors aria-[current=page]:text-stone-900 aria-[current=page]:underline"
          >
            {link.label}
          </Link>
        ))}
        <LanguageSwitcher />
      </nav>

      {/* Mobile */}
      <div className="flex items-center md:hidden">
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-label={t("menu")}
          aria-expanded={open}
          aria-controls={MOBILE_MENU_ID}
          className="-my-2 flex h-11 w-11 items-center justify-center text-stone-700"
        >
          <svg
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            {open ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 6h16M4 12h16M4 18h16"
              />
            )}
          </svg>
        </button>
      </div>

      {/* Mobile menu: the whole screen under the header. */}
      <div
        id={MOBILE_MENU_ID}
        className={`bg-paper fixed inset-x-0 top-16 bottom-0 z-50 flex flex-col justify-between overflow-y-auto px-4 pt-6 pb-8 transition-[opacity,visibility] duration-200 md:hidden ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      >
        <nav className="flex flex-col">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              aria-current={isCurrent(link.href, pathname) ? "page" : undefined}
              className="decoration-moss border-b border-stone-300/60 py-4 font-serif text-4xl font-medium text-stone-800 decoration-2 underline-offset-8 aria-[current=page]:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="mt-10 flex items-center justify-between gap-6 text-base text-stone-700">
          <a
            href={instagramUrl(instagram)}
            target="_blank"
            rel="noopener noreferrer"
            className="py-2 underline underline-offset-4"
          >
            {t("instagram")}
          </a>
          <LanguageSwitcher
            label={t("language")}
            className="py-2 underline underline-offset-4"
          />
        </div>
      </div>
    </>
  );
}

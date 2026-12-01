import { useEffect, useState } from "react";
import {
  MobileNav,
  MobileNavHeader,
  MobileNavMenu,
  MobileNavToggle,
  Navbar,
  NavbarButton,
  NavBody,
  NavItems,
} from "@/components/ui/resizable-navbar";
import { getStartedHref, navLinks } from "@/data";
import { Logo } from "./Logo";

export function Header() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      document.querySelector<HTMLButtonElement>('[aria-controls="mobile-nav"]')?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <Navbar>
      <NavBody className="mt-2 px-5">
        <Logo />
        <NavItems items={navLinks} className="text-base" />
        <NavbarButton href={getStartedHref} className="rounded-full bg-azure px-5 py-2.5 text-base text-ink hover:bg-white">
          Get started
        </NavbarButton>
      </NavBody>

      <MobileNav className={open ? "bg-ink" : undefined}>
        <MobileNavHeader>
          <Logo />
          <MobileNavToggle isOpen={open} onClick={() => setOpen(!open)} />
        </MobileNavHeader>
        <MobileNavMenu
          isOpen={open}
          className="max-h-[calc(100dvh-6rem)] gap-1 overflow-y-auto border border-line p-4 dark:bg-panel"
        >
          {navLinks.map((item) => (
            <a key={item.link} href={item.link} onClick={close} className="w-full rounded-lg px-3 py-3 text-lg hover:bg-line">
              {item.name}
            </a>
          ))}
          <NavbarButton
            href={getStartedHref}
            onClick={close}
            className="mt-3 w-full rounded-lg bg-azure py-3 text-base text-ink"
          >
            Get started
          </NavbarButton>
        </MobileNavMenu>
      </MobileNav>
    </Navbar>
  );
}

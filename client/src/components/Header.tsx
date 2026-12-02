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
import { useAuth } from "@/auth";
import { navLinks } from "@/data";
import { linkClick } from "@/router";
import { Logo } from "./Logo";

export function Header() {
  const { user, openAccount } = useAuth();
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
        <div className="relative z-20 flex items-center gap-2">
          {user ? (
            <NavbarButton href="/dashboard" onClick={linkClick} className="rounded-full bg-azure px-5 py-2.5 text-base text-ink hover:bg-white">
              Dashboard
            </NavbarButton>
          ) : (
            <>
              <NavbarButton as="button" type="button" onClick={() => openAccount("signin")} variant="secondary" className="rounded-full px-3 py-2.5 text-base">
                Log in
              </NavbarButton>
              <NavbarButton as="button" type="button" onClick={() => openAccount("signup")} className="rounded-full bg-azure px-4 py-2.5 text-base text-ink hover:bg-white">
                Sign up
              </NavbarButton>
            </>
          )}
        </div>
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
          {user ? (
            <>
              <p className="mt-3 w-full px-3 text-sm break-all text-mist">Signed in as {user.email}</p>
              <NavbarButton
                href="/dashboard"
                onClick={(event: React.MouseEvent<HTMLAnchorElement>) => { close(); linkClick(event); }}
                className="mt-2 w-full rounded-lg bg-azure py-3 text-base text-ink"
              >
                Dashboard
              </NavbarButton>
            </>
          ) : (
            <>
              <NavbarButton
                as="button"
                type="button"
                onClick={() => { close(); openAccount("signin"); }}
                className="mt-3 w-full rounded-lg border border-line bg-transparent py-3 text-base text-white"
              >
                Log in
              </NavbarButton>
              <NavbarButton
                as="button"
                type="button"
                onClick={() => { close(); openAccount("signup"); }}
                className="mt-2 w-full rounded-lg bg-azure py-3 text-base text-ink"
              >
                Sign up
              </NavbarButton>
            </>
          )}
        </MobileNavMenu>
      </MobileNav>
    </Navbar>
  );
}

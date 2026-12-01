import { navLinks } from "@/data";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="border-t border-line bg-panel py-10">
      <div className="wrap">
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <Logo />
          <nav aria-label="Footer" className="flex flex-wrap gap-x-7">
            {navLinks.map((item) => (
              <a key={item.link} href={item.link} className="py-2.5 hover:text-azure">
                {item.name}
              </a>
            ))}
          </nav>
        </div>
        <div className="mt-6 max-w-3xl space-y-3 text-[0.9375rem] text-mist">
          <p>
            Crypto prices can change quickly, and you could lose all the money you put in. Nothing
            on this page is financial advice.
          </p>
          <p>© {new Date().getFullYear()} Velox</p>
        </div>
      </div>
    </footer>
  );
}

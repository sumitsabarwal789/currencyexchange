import { useAuth, type AuthMode } from "@/auth";
import { linkClick, navigate } from "@/router";
import { Logo } from "./Logo";

const linkClass = "min-h-11 content-center rounded-lg px-3 font-semibold text-mist hover:text-white";

/** A simple top bar for pages other than the landing page. */
export function SiteHeader() {
  const { user, openAccount } = useAuth();

  // The log-in form lives on the landing page, so go there first, then open it.
  const goToAccount = (mode: AuthMode) => {
    navigate("/");
    setTimeout(() => openAccount(mode));
  };

  return (
    <header className="border-b border-line bg-panel/60">
      <div className="wrap flex min-h-18 items-center justify-between gap-4 py-3">
        <Logo href="/" label="Velox home" />
        <nav aria-label="Main" className="flex items-center gap-1 sm:gap-2">
          <a href="/" onClick={linkClick} className={linkClass}>Home</a>
          {user ? (
            <a href="/dashboard" onClick={linkClick} className="ml-1 min-h-11 content-center rounded-full bg-azure px-5 font-bold text-ink hover:bg-white">
              Dashboard
            </a>
          ) : (
            <>
              <button type="button" onClick={() => goToAccount("signin")} className={linkClass}>Log in</button>
              <button
                type="button"
                onClick={() => goToAccount("signup")}
                className="ml-1 min-h-11 rounded-full bg-azure px-5 font-bold text-ink hover:bg-white"
              >
                Sign up
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

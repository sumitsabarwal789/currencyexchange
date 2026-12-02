import { linkClick } from "@/router";

export function Logo({ href = "#main", label = "Velox, back to top" }: { href?: string; label?: string }) {
  return (
    <a
      href={href}
      onClick={href.startsWith("/") ? linkClick : undefined}
      aria-label={label}
      className="display relative z-20 inline-flex min-h-11 items-center gap-2.5 text-2xl"
    >
      <svg viewBox="0 0 27 18" className="w-7 fill-azure" aria-hidden="true">
        <path d="M0 0h8l4.5 10L19 0h8L14.5 18H9z" />
      </svg>
      Velox
    </a>
  );
}

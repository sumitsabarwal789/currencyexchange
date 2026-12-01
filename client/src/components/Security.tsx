import { GlowingEffect } from "@/components/ui/glowing-effect";

const controls = [
  {
    name: "Two-factor sign-in",
    text: "Add a second check, so a password alone isn’t enough to get in.",
    icon: "M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5zM12 15v2",
  },
  {
    name: "Approved withdrawal addresses",
    text: "Limit withdrawals to wallet addresses you’ve already approved.",
    icon: "M4 6h16v13H4zM4 10h16M8 15l2 2 4-4",
  },
  {
    name: "Device review",
    text: "See which devices are signed in, and sign out any you don’t recognise.",
    icon: "M3 5h13v10H3zM7 19h5M18 9h3v11h-5v-2",
  },
];

export function Security() {
  return (
    <section id="security" aria-labelledby="security-title" className="py-16 lg:py-24">
      <div className="wrap">
        <div className="grid items-end gap-5 md:grid-cols-2 lg:gap-20">
          <h2 id="security-title" className="section-title">Keep control of your account</h2>
          <p className="max-w-lg text-lg text-mist">
            Crypto transfers usually can’t be reversed. These controls help you stop a problem
            before money leaves.
          </p>
        </div>
        <ul className="mt-10 grid gap-4 md:grid-cols-3">
          {controls.map((control) => (
            <li key={control.name} className="relative rounded-2xl border border-line bg-panel p-6">
              <GlowingEffect disabled={false} spread={40} proximity={64} inactiveZone={0.01} borderWidth={2} />
              <svg viewBox="0 0 24 24" className="size-9 fill-none stroke-azure stroke-[1.75]" aria-hidden="true">
                <path d={control.icon} strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <h3 className="mt-8 text-xl leading-snug font-bold">{control.name}</h3>
              <p className="mt-2 text-mist">{control.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

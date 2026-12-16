import Link from "next/link";

const links = [
  { label: "Home", href: "/" }, { label: "Rankings", href: "/leaderboards" },
  { label: "My Lifts", href: "/my-lifts" }, { label: "Profile", href: "/profile" },
];

export function Navigation({ mobile = false }: { mobile?: boolean }) {
  return <nav aria-label={mobile ? "Mobile navigation" : "Main navigation"}
    className={mobile ? "fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-[var(--line)] bg-[var(--paper)] pb-[env(safe-area-inset-bottom)] text-center text-[var(--brand-deep)] md:hidden" : "hidden gap-5 md:flex"}>
    {links.map(({ label, href }) => <Link className="flex min-h-12 items-center justify-center px-2 text-sm font-semibold hover:underline" key={href} href={href}>{label}</Link>)}
  </nav>;
}

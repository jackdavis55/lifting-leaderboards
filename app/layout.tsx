import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { logout } from "@/app/auth/actions";
import { Navigation } from "@/components/navigation";
import { getMember } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Strength Leaderboard | Active Life Centre Coxhoe", template: "%s | Active Life Centre Coxhoe" },
  description: "The Active Life Centre Coxhoe strength leaderboard for six gym lifts.",
};

export default async function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  const member = await getMember();
  return <html lang="en-GB"><body className="flex min-h-dvh flex-col">
    <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-white focus:p-3">Skip to content</a>
    <header className="border-b border-[var(--line)] bg-[var(--paper)] text-[var(--brand-deep)]">
      <div className="mx-auto flex min-h-20 max-w-6xl items-center justify-between gap-4 px-4 py-2">
        <Link href="/" className="shrink-0">
          <Image src="/active-life-centre.svg" alt="Active Life Centre Coxhoe" width={320} height={174}
            className="h-auto w-36 md:w-44" loading="eager" unoptimized />
        </Link>
        <Navigation />
        {member
          ? <form action={logout} className="shrink-0">
            <button type="submit" className="min-h-11 cursor-pointer text-sm font-semibold hover:underline">Log out</button>
          </form>
          : <Link href="/login" className="flex min-h-11 shrink-0 items-center text-sm font-semibold hover:underline">Log in</Link>}
      </div>
    </header>
    <main id="content" tabIndex={-1} className="mx-auto w-full max-w-6xl grow px-4 py-8 md:py-12">{children}</main>
    <footer className="bg-[var(--brand-deep)] pb-20 text-[var(--paper)] md:pb-0">
      <nav aria-label="Site information" className="mx-auto flex max-w-6xl flex-wrap gap-6 px-4 py-4 text-sm">
        <Link className="py-3 hover:underline" href="/rules">Rules</Link><Link className="py-3 hover:underline" href="/privacy">Privacy</Link><Link className="py-3 hover:underline" href="/terms">Terms</Link>
      </nav>
    </footer>
    <Navigation mobile />
  </body></html>;
}

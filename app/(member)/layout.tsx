import { requireMember } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireMember();
  return children;
}

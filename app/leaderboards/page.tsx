import { Leaderboard } from "@/components/leaderboard";
import type { SearchParams } from "@/lib/ranking/query";

export const dynamic = "force-dynamic";

export default async function Rankings({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <Leaderboard query={await searchParams} />;
}

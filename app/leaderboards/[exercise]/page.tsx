import { Leaderboard } from "@/components/leaderboard";
import type { SearchParams } from "@/lib/ranking/query";

export const dynamic = "force-dynamic";

export default async function ExerciseRankings({ params, searchParams }: {
  params: Promise<{ exercise: string }>; searchParams: Promise<SearchParams>;
}) {
  const [{ exercise }, query] = await Promise.all([params, searchParams]);
  return <Leaderboard slug={exercise} query={query} />;
}

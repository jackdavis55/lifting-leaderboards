import { ageBands, sexes } from "@/lib/member/fields";

export type SearchParams = Record<string, string | string[] | undefined>;
export const pageSize = 25;

export function readPage(value: SearchParams[string]) {
  if (typeof value !== "string" || !/^\d+$/.test(value)) return 1;
  const page = Number(value);
  return Number.isInteger(page) && page >= 1 && page <= 80_000_000 ? page : 1;
}

export function rankingFilters(query: SearchParams) {
  return {
    mode: query.mode === "relative" ? "relative" as const : "absolute" as const,
    sex: sexes.find((value) => value === query.sex),
    age: ageBands.find((value) => value === query.age),
    page: readPage(query.page),
  };
}

export type RankingFilters = ReturnType<typeof rankingFilters>;

export function rankingHref(path: string, filters: RankingFilters) {
  const query = new URLSearchParams();
  if (filters.mode === "relative") query.set("mode", filters.mode);
  if (filters.sex) query.set("sex", filters.sex);
  if (filters.age) query.set("age", filters.age);
  if (filters.page > 1) query.set("page", String(filters.page));
  const search = query.toString();
  return search ? path + "?" + search : path;
}

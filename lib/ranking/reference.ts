export const exercises = [
  "flat-bench", "incline-bench", "squat", "deadlift", "overhead-press", "weighted-pull-up",
] as const;

type Exercise = typeof exercises[number];
type Mode = "absolute" | "relative";
type Status = "submitted" | "verified" | "rejected" | "withdrawn" | "superseded";
type Ratio = { numerator: bigint; denominator: bigint };

export interface Attempt {
  id: string;
  exercise: Exercise;
  /** Integer hundredths of a kilogram. */
  load: number;
  bodyweight: number;
  date: string;
  status: Status;
}

const compare = (a: Ratio, b: Ratio) => {
  const difference = a.numerator * b.denominator - b.numerator * a.denominator;
  return difference > 0n ? 1 : difference < 0n ? -1 : 0;
};

const add = (a: Ratio, b: Ratio): Ratio => ({
  numerator: a.numerator * b.denominator + b.numerator * a.denominator,
  denominator: a.denominator * b.denominator,
});

function score(attempt: Attempt, mode: Mode): Ratio {
  return mode === "absolute"
    ? { numerator: BigInt(attempt.load), denominator: 100n }
    : { numerator: BigInt(attempt.load) * 100n, denominator: BigInt(attempt.bodyweight) };
}

export function personalBests(attempts: readonly Attempt[], mode: Mode, verifiedOnly = false) {
  const ordered = attempts.filter((attempt) => attempt.status === "verified" || (!verifiedOnly && attempt.status === "submitted"))
    .sort((a, b) => compare(score(b, mode), score(a, mode)) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  return exercises.flatMap((exercise) => {
    const best = ordered.find((attempt) => attempt.exercise === exercise);
    return best ? [best] : [];
  });
}

export interface Lifter {
  id: string;
  alias: string;
  sex: string;
  ageBand: string;
  optedIn: boolean;
  attempts: readonly Attempt[];
}

export function rankLifters(lifters: readonly Lifter[], options: {
  mode: Mode; exercise?: Exercise; verifiedOnly?: boolean; sex?: string; ageBand?: string; offset?: number; limit?: number;
}) {
  const rows = lifters
    .filter((lifter) => lifter.optedIn && (!options.sex || lifter.sex === options.sex)
      && (!options.ageBand || lifter.ageBand === options.ageBand))
    .flatMap((lifter) => {
      const bests = personalBests(lifter.attempts, options.mode, options.verifiedOnly)
        .filter((attempt) => !options.exercise || attempt.exercise === options.exercise);
      if (bests.length !== (options.exercise ? 1 : exercises.length)) return [];
      const total = bests.map((attempt) => score(attempt, options.mode))
        .reduce(add, { numerator: 0n, denominator: 1n });
      return [{ id: lifter.id, alias: lifter.alias, total, verified: bests.every((attempt) => attempt.status === "verified") }];
    })
    .sort((a, b) => compare(b.total, a.total) || a.alias.localeCompare(b.alias) || a.id.localeCompare(b.id));

  let rank = 0;
  const ranked = rows.map((row, index) => {
    if (index === 0 || compare(row.total, rows[index - 1].total) !== 0) rank = index + 1;
    return { id: row.id, alias: row.alias, score: Number(row.total.numerator) / Number(row.total.denominator), verified: row.verified, rank };
  });
  const offset = options.offset ?? 0;
  return ranked.slice(offset, options.limit === undefined ? undefined : offset + options.limit);
}

import { describe, expect, it } from "vitest";
import { exercises, personalBests, rankLifters, type Attempt, type Lifter } from "../lib/ranking/reference";

function lifter(id: string, kg: number, loads: number[], sex = "male"): Lifter {
  return {
    id, alias: id, sex, ageBand: "18-29", optedIn: true,
    attempts: loads.map((load, index) => ({
      id: String(index), exercise: exercises[index], load: load * 100,
      bodyweight: kg * 100, date: "2025-01-01", status: "submitted",
    })),
  };
}

describe("ranking contract", () => {
  it("reverses the overall example when ranked by relative score", () => {
    const alpha = lifter("Alpha", 80, [100, 80, 140, 180, 60, 30]);
    const beta = lifter("Beta", 60, [80, 60, 110, 140, 45, 25], "female");
    expect(rankLifters([alpha, beta], { mode: "absolute" }).map((row) => row.score)).toEqual([590, 460]);
    const relative = rankLifters([alpha, beta], { mode: "relative" });
    expect(relative.map((row) => row.id)).toEqual(["Beta", "Alpha"]);
    expect(relative[0].score).toBeCloseTo(766.6667, 4);
    expect(relative[1].score).toBe(737.5);
  });

  it("selects independent PBs and uses earliest date then stable ID", () => {
    const [early] = lifter("A", 80, [100]).attempts;
    const late: Attempt = { ...early, id: "5", load: 10500, bodyweight: 9000, date: "2025-02-01" };
    expect(personalBests([late, early], "absolute")).toEqual([late]);
    expect(personalBests([{ ...early, id: "1" }, late, early], "relative")).toEqual([early]);
    expect(personalBests([{ ...late, status: "withdrawn" }, early], "absolute")).toEqual([early]);
  });

  it("filters before ranking, paginates after ties and counts a zero pull-up", () => {
    const rows = [
      lifter("A", 80, [105, 30, 40, 50, 60, 0], "female"),
      lifter("B", 80, [100, 30, 40, 50, 60, 0]),
      lifter("C", 80, [100, 30, 40, 50, 60, 0]),
      lifter("D", 80, [95, 30, 40, 50, 60, 0]),
      lifter("Missing", 80, [100, 30, 40, 50, 60]),
      { ...lifter("Hidden", 80, [500, 30, 40, 50, 60, 0]), optedIn: false },
    ];
    expect(rankLifters(rows, { mode: "absolute" }).map((row) => row.rank)).toEqual([1, 2, 2, 4]);
    expect(rankLifters(rows, { mode: "absolute", sex: "male", offset: 1, limit: 2 }).map((row) => row.rank)).toEqual([1, 3]);
    expect(rankLifters(rows, { mode: "absolute", verifiedOnly: true })).toEqual([]);
  });
});

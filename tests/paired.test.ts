import { describe, expect, it } from "vitest";
import { chengdu } from "../src/config.ts";
import {
  compare,
  fixed350Markets,
  pairedMean100,
  report100,
} from "../src/experiment.ts";

const seeds = Array.from({ length: 100 }, (_, i) => i + 1);

describe("fixed-base paired sensitivity experiment", () => {
  it("changes only segment base counts; weekday and weekend both sum to 350", () => {
    const original = structuredClone(chengdu);
    const markets = fixed350Markets();
    for (const [i, r] of Object.values(markets).entries()) {
      const b = [70, 175, 280][i]!;
      const expected = structuredClone(chengdu);
      for (const k of ["weekday", "weekend"] as const) {
        expect(r.demand.business[k] + r.demand.leisure[k]).toBe(350);
        expected.demand.business[k] = b;
        expected.demand.leisure[k] = 350 - b;
      }
      expect(r).toEqual(expected);
    }
    expect(chengdu).toEqual(original);
  });
  it("uses sample SD, paired SE and Student-t(99), retaining underlying precision", () => {
    // The integers 1..100 have sample variance 100*101/12.
    const v = pairedMean100(seeds);
    const se = Math.sqrt(101 / 12);
    expect(v.mean).toBeCloseTo(50.5, 10);
    expect(v.sd).toBeCloseTo(10 * se, 10);
    expect(v.se).toBeCloseTo(se, 10);
    expect(v.ci95[0]).toBeCloseTo(50.5 - 1.9842169515 * se, 8);
    expect(v.ci95[1]).toBeCloseTo(50.5 + 1.9842169515 * se, 8);
    expect(pairedMean100(seeds.map(() => -149)).ci95).toEqual([-149, -149]);
    expect(() => pairedMean100(seeds.slice(1))).toThrow();
    expect(() => pairedMean100([...seeds.slice(1), Infinity])).toThrow();
  });
  it("contrasts same-seed cash flows, not independent plan summaries", () => {
    const r = fixed350Markets().mixed;
    const summary = report100(seeds, r, 7);
    const panel = seeds.map((s) => compare(s, r, 7));
    for (const [ix, [i, j]] of (
      [
        [1, 0],
        [2, 0],
        [2, 1],
      ] as const
    ).entries()) {
      const diff = panel.map((row) => row[i]!.cashFlow - row[j]!.cashFlow);
      const entry = summary.differences[ix]!;
      expect(entry.from).toBe(panel[0]![j]!.plan);
      expect(entry.to).toBe(panel[0]![i]!.plan);
      expect(entry).toMatchObject(pairedMean100(diff));
    }
    expect(summary.plans.reduce((sum, p) => sum + p.winRate, 0)).toBeCloseTo(
      1,
      12,
    );
    expect(() => report100([...seeds.slice(1), 100], r, 1)).toThrow();
  });
});

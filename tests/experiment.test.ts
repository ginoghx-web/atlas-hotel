import { it, expect } from "vitest";
import { chengdu, leisureSeason, mixedSeason, plans } from "../src/config.ts";
import {
  batch,
  compare,
  forecast,
  decide,
  evaluate,
  stats,
} from "../src/experiment.ts";
import { run, createWorld } from "../src/world.ts";

it("同种子逐日配对，竞争者根据前日结果调价", () => {
  const [a, b, c] = plans.map((p) => run(createWorld(p, 13)).events);
  for (const row of [b!, c!]) {
    expect(row.map((e) => e.demand)).toEqual(a!.map((e) => e.demand));
    expect(row[0]!.offers[2]!.rate).toBe(a![0]!.offers[2]!.rate);
    expect(row.map((e) => e.offers[2]!.rate)).not.toEqual(
      a!.map((e) => e.offers[2]!.rate),
    );
  }
  const other = run(createWorld("A", 14));
  expect(other.events[0]!.offers.map((o) => o.rate)).toEqual(
    a![0]!.offers.map((o) => o.rate),
  );
});
it("施工损失仅列示，相对 A 的现金差已经包含停房", () => {
  const [a, b] = compare(1);
  const [shortA, shortB] = compare(1, chengdu, 5);
  expect(b!.estimatedLostRevenue).toBe(shortA!.revenue - shortB!.revenue);
  expect(b!.incremental).toBe(b!.profit - b!.investment - a!.profit);
  expect(b!.adr).toBe(Math.round(b!.revenue / b!.sold));
  expect(b!.revPAR).toBe(Math.round(b!.revenue / b!.available));
  expect(b!.occupancy).toBe(b!.sold / b!.available);
});
it("改变方案名称不改变物理条件对应的收益", () => {
  const r = structuredClone(chengdu);
  r.construction.rooms = { A: 0, B: 24, C: 12 };
  expect(compare(1, r)[1]!.cashFlow).toBe(compare(1)[2]!.cashFlow);
});
it("正式与预测抽样隔离，决策可改选，复盘不改写预测", () => {
  const w = createWorld("B", 1);
  const before = run(w);
  const snapshot = forecast();
  expect(run(w)).toEqual(before);
  expect(
    run(createWorld("B", 1, chengdu, "forecast")).events.map((e) => e.demand),
  ).not.toEqual(before.events.map((e) => e.demand));
  expect(decide(snapshot).selected).toBe(snapshot.recommended);
  const decision = decide(snapshot, "B");
  const archived = JSON.stringify(decision);
  snapshot.rules.costs.fixed = 0;
  const result = evaluate(decision, 1);
  expect(result.actual.cashFlow).toBe(before.world.cash - chengdu.openingCash);
  const expected = decision.snapshot.options[1]!.cashFlow;
  expect(result.error).toBe(result.actual.cashFlow - expected.mean);
  expect(result.inside).toBe(
    result.actual.cashFlow >= expected.p10 &&
      result.actual.cashFlow <= expected.p90,
  );
  expect(evaluate(decision, 2).actual.cashFlow).not.toBe(
    result.actual.cashFlow,
  );
  expect(JSON.stringify(decision)).toBe(archived);
  expect(forecast()).toEqual(decision.snapshot);
});
it("小样本可核对分位、总体标准差和并列胜率", () => {
  expect(stats([-2, 0, 2, 4])).toEqual({
    mean: 1,
    sd: 2,
    p10: -2,
    p90: 4,
    negative: 0.25,
  });
  const r = structuredClone(chengdu);
  r.construction.rooms = { A: 0, B: 0, C: 0 };
  expect(batch([3], r).map((x) => x.winRate)).toEqual([1 / 3, 1 / 3, 1 / 3]);
  expect(() => batch([1, 1])).toThrow();
});
it("100 组配对实验在不同客群结构下逆转", () => {
  const seeds = Array.from({ length: 100 }, (_, i) => i + 1);
  const [base, leisure, mixed] = [chengdu, leisureSeason, mixedSeason].map(
    (r) => batch(seeds, r),
  );
  for (const group of [base!, leisure!, mixed!]) {
    expect(group.reduce((n, x) => n + x.winRate, 0)).toBeCloseTo(1);
    expect(group[0]!.incremental.mean).toBe(0);
    for (const x of group) {
      expect(x.businessDemand).toEqual(group[0]!.businessDemand);
      expect(x.cashFlow.sd).toBeGreaterThan(0);
      expect(x.cashFlow.p10).toBeLessThan(x.cashFlow.mean);
    }
  }
  expect(base![2]!.incremental.mean).toBeGreaterThan(0);
  expect(leisure![2]!.incremental.mean).toBeLessThan(0);
  expect(leisure![1]!.incremental.mean).toBeLessThan(0);
  expect(mixed![1]!.winRate).toBeGreaterThan(0);
  expect(forecast(chengdu).recommended).not.toBe(
    forecast(leisureSeason).recommended,
  );
}, 20000);

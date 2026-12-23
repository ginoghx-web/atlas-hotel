import {
  chengdu,
  plans,
  validateRules,
  type Plan,
  type Rules,
} from "./config.ts";
import type { Stream } from "./calendar.ts";
import { createWorld, run, type Event } from "./world.ts";

function per(n: number, d: number) {
  return d ? Math.round(n / d) : null;
}

function summarize(result: ReturnType<typeof run>, baseline: Event[]) {
  const { events, world } = result;
  const { rules: r, duration } = world;
  const sum = (value: (e: Event) => number) =>
    events.reduce((n, e) => n + value(e), 0);
  const closed = sum((e) => e.closed);
  const available = r.player.rooms * events.length - closed;
  const sales = (e: Event) => e.offers[0].sold + e.offers[1].sold;
  const sold = sum(sales);
  const business = sum(
    (e) => e.offers[0].guests.business + e.offers[1].guests.business,
  );
  const revenue = sum((e) => e.ledger.revenue);
  const cashFlow = world.cash - r.openingCash;
  const during = baseline.slice(0, duration);
  return {
    plan: world.plan,
    duration,
    closed,
    available,
    sold,
    business,
    leisure: sold - business,
    businessShare: sold ? business / sold : null,
    occupancy: sold / available,
    adr: per(revenue, sold),
    revPAR: per(revenue, available),
    rates: events[0]!.offers.map((o, i) => ({
      hotel: o.hotel,
      executive: o.executive,
      average: per(
        sum((e) => e.offers[i]!.capacity * e.offers[i]!.rate),
        sum((e) => e.offers[i]!.capacity),
      ),
    })),
    demand: {
      business: sum((e) => e.demand.business),
      leisure: sum((e) => e.demand.leisure),
    },
    revenue,
    variable: sum((e) => e.ledger.variable),
    fixed: sum((e) => e.ledger.fixed),
    profit: sum((e) => e.ledger.profit),
    investment: sum((e) => e.ledger.investment),
    cashFlow,
    incremental: cashFlow - baseline.reduce((n, e) => n + e.ledger.cashFlow, 0),
    estimatedLostRevenue: during.reduce(
      (n, e, i) => n + e.ledger.revenue - events[i]!.ledger.revenue,
      0,
    ),
    estimatedLostSales: during.reduce(
      (n, e, i) => n + sales(e) - sales(events[i]!),
      0,
    ),
  };
}

export function compare(
  seed: number,
  r = chengdu,
  days = r.horizon,
  stream: Stream = "actual",
) {
  const results = plans.map((p) => run(createWorld(p, seed, r, stream), days));
  return results.map((result) => summarize(result, results[0]!.events));
}

export function stats(values: number[]) {
  if (!values.length) throw new RangeError("empty panel");
  const sorted = [...values].sort((a, b) => a - b);
  const mean = values.reduce((n, v) => n + v, 0) / values.length;
  const quantile = (p: number) => sorted[Math.ceil(p * values.length) - 1]!;
  return {
    mean: Math.round(mean),
    sd: Math.round(
      Math.sqrt(
        values.reduce((n, v) => n + (v - mean) ** 2, 0) / values.length,
      ),
    ),
    p10: quantile(0.1),
    p90: quantile(0.9),
    negative: values.filter((v) => v < 0).length / values.length,
  };
}

function samplePanel(
  seeds: number[],
  r = chengdu,
  days = r.horizon,
  stream: Stream = "actual",
) {
  if (!seeds.length || new Set(seeds).size !== seeds.length)
    throw new RangeError("distinct seeds required");
  return seeds.map((seed) => compare(seed, r, days, stream));
}

type Panel = ReturnType<typeof samplePanel>;

function summarizePanel(panel: Panel) {
  const tops = panel.map((row) => {
    const best = Math.max(...row.map((x) => x.cashFlow));
    return row.filter((x) => x.cashFlow === best);
  });
  return plans.map((plan, i) => {
    const samples = panel.map((row) => row[i]!);
    const wins = tops.reduce(
      (n, top) => n + (top.some((x) => x.plan === plan) ? 1 / top.length : 0),
      0,
    );
    return {
      plan,
      winRate: wins / panel.length,
      cashFlow: stats(samples.map((x) => x.cashFlow)),
      incremental: stats(samples.map((x) => x.incremental)),
      profit: stats(samples.map((x) => x.profit)),
      businessDemand: stats(samples.map((x) => x.demand.business)),
      leisureDemand: stats(samples.map((x) => x.demand.leisure)),
      investment: samples[0]!.investment,
      closed: samples[0]!.closed,
    };
  });
}

// 日常预测允许任意合法样本量；正式报告的置信区间只针对预注册的 100 个种子。
export function batch(
  seeds: number[],
  r = chengdu,
  days = r.horizon,
  stream: Stream = "actual",
) {
  return summarizePanel(samplePanel(seeds, r, days, stream));
}

const formalSampleSize = 100;
const tCritical99 = 1.9842169515; // Student t(99), 双侧 95% 区间使用 97.5% 分位数。

export function pairedMean100(differences: readonly number[]) {
  if (
    differences.length !== formalSampleSize ||
    differences.some((d) => !Number.isSafeInteger(d))
  )
    throw new RangeError(
      "pairedMean100 needs 100 safe-integer differences in fen",
    );
  const n = differences.length;
  const center = differences[0]!;
  const mean =
    center + differences.reduce((acc, d) => acc + (d - center) / n, 0);
  const sd = Math.sqrt(
    differences.reduce((acc, d) => acc + (d - mean) ** 2, 0) / (n - 1),
  );
  const se = sd / Math.sqrt(n);
  const margin = tCritical99 * se;
  return { n, mean, sd, se, ci95: [mean - margin, mean + margin] as const };
}

// 所有方案和配对差值来自同一张 seed×plan 面板，不减两组独立样本的均值。
export function report100(seeds: number[], r: Rules, days = r.horizon) {
  if (seeds.length !== formalSampleSize)
    throw new RangeError("report100 requires 100 distinct seeds");
  const panel = samplePanel(seeds, r, days, "actual");
  const pairs = [
    [1, 0],
    [2, 0],
    [2, 1],
  ] as const;
  const differences = pairs.map(([i, j]) => ({
    from: plans[j],
    to: plans[i],
    ...pairedMean100(panel.map((row) => row[i]!.cashFlow - row[j]!.cashFlow)),
  }));
  return { plans: summarizePanel(panel), differences };
}

// 声明式试验梯度 20% / 50% / 80%，不是对原三市场的调参。
// 两类客群独立抽样；350 是基础日总量，不强行重标化某个种子的实际需求。
export function fixed350Markets() {
  const mix = (business: number): Rules => {
    const r = structuredClone(chengdu);
    r.demand.business.weekday = r.demand.business.weekend = business;
    r.demand.leisure.weekday = r.demand.leisure.weekend = 350 - business;
    return r;
  };
  return { leisure: mix(70), mixed: mix(175), business: mix(280) };
}

// 只接收公开初始参数与预测编号。正式种子仅在执行阶段传入。
export function forecast(r: Rules = chengdu, days = r.horizon, firstSeed = 1) {
  validateRules(r);
  const { samples, riskWeight } = r.forecast;
  if (!(riskWeight >= 0 && riskWeight <= 1))
    throw new RangeError("risk weight");
  if (!Number.isSafeInteger(samples) || samples < 2)
    throw new RangeError("forecast samples");
  const panel = batch(
    Array.from({ length: samples }, (_, i) => firstSeed + i),
    r,
    days,
    "forecast",
  );
  const options = panel.map((x) => ({
    ...x,
    score: Math.round(
      (1 - riskWeight) * x.incremental.mean + riskWeight * x.incremental.p10,
    ),
  }));
  const best = options.reduce((a, b) => (b.score > a.score ? b : a));
  return {
    date: r.start,
    rules: structuredClone(r),
    days,
    firstSeed,
    options,
    recommended: best.plan,
    reason: `推荐 ${best.plan}。相对 A 的预计增量现金流为 ${best.incremental.mean} 分，P10 为 ${best.incremental.p10} 分。按下行权重 ${riskWeight} 计算，综合得分 ${best.score} 分为最高值。`,
  };
}

export function decide(
  snapshot: ReturnType<typeof forecast>,
  selected: Plan = snapshot.recommended,
) {
  return structuredClone({ snapshot, selected });
}

export function evaluate(
  decision: ReturnType<typeof decide>,
  actualSeed: number,
) {
  const { snapshot, selected } = decision;
  const actual = compare(actualSeed, snapshot.rules, snapshot.days).find(
    (o) => o.plan === selected,
  )!;
  const expected = snapshot.options.find((o) => o.plan === selected)!.cashFlow;
  return {
    decision,
    actual,
    error: actual.cashFlow - expected.mean,
    inside: actual.cashFlow >= expected.p10 && actual.cashFlow <= expected.p90,
  };
}

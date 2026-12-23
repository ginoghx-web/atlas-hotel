import { chengdu, plans, type Plan, type Rules } from "./config.ts";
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

export function batch(
  seeds: number[],
  r = chengdu,
  days = r.horizon,
  stream: Stream = "actual",
) {
  if (!seeds.length || new Set(seeds).size !== seeds.length)
    throw new RangeError("distinct seeds required");
  const panel = seeds.map((seed) => compare(seed, r, days, stream));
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
      winRate: wins / seeds.length,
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

// 只接收公开初始参数与预测编号。正式种子仅在执行阶段传入。
export function forecast(r: Rules = chengdu, days = r.horizon, firstSeed = 1) {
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

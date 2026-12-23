export const plans = ["A", "B", "C"] as const;
export type Plan = (typeof plans)[number];
export const segments = ["business", "leisure"] as const;
export type Segment = (typeof segments)[number];
export type Counts = Record<Segment, number>;

export interface Hotel {
  id: string;
  rooms: number;
  rate: number;
  service: number;
  brand: number;
}

// 成都实验市场，全部门店与数据均为虚构假设。货币为人民币分。
export const chengdu = {
  start: "2027-03-01",
  horizon: 90,
  openingCash: 30_000_000,
  player: { id: "Atlas", rooms: 80, rate: 39000, service: 0.8, brand: 0.65 },
  rivals: [
    { id: "全季（虚构）", rooms: 90, rate: 37000, service: 0.76, brand: 0.8 },
    { id: "亚朵（虚构）", rooms: 75, rate: 46000, service: 0.85, brand: 0.9 },
    { id: "汉庭（虚构）", rooms: 100, rate: 29000, service: 0.65, brand: 0.75 },
  ] as Hotel[],
  construction: {
    rooms: { A: 0, B: 12, C: 24 },
    perRoom: 500000,
    setupDays: 2,
    roomsPerDay: 4,
  },
  costs: { fixed: 1400000, standard: 7800, executive: 11200 },
  pricing: {
    premium: 18500,
    target: 0.72,
    feedback: 0.35,
    competition: 0.3,
    min: 0.75,
    max: 1.4,
  },
  demand: {
    business: {
      weekday: 235,
      weekend: 75,
      sensitivity: 0.42,
      upgradeUtility: 1.8,
    },
    leisure: {
      weekday: 115,
      weekend: 255,
      sensitivity: 0.87,
      upgradeUtility: 0.08,
    },
    season: 0.15,
    noise: 0.32,
  },
  choice: {
    outside: 75,
    service: 2,
    brand: 1.2,
    referenceQuality: 0.75,
    referenceRate: 39000,
    priceStep: 10000,
  },
  forecast: { samples: 40, riskWeight: 0.3 },
};
export type Rules = typeof chengdu;

// 探索客群结构敏感性，其他参数保持一致。
function tourismMarket(weekday: number, weekend: number): Rules {
  const r = structuredClone(chengdu);
  Object.assign(r.demand.business, { weekday, weekend });
  Object.assign(r.demand.leisure, { weekday: 240, weekend: 350 });
  return r;
}
export const leisureSeason = tourismMarket(90, 30);
export const mixedSeason = tourismMarket(120, 40);

// Simulation input boundary; these are computational guardrails, not calibrated
// Chengdu market values. Monetary fields use integer fen, rates are multipliers.
export function validateRules(r: Rules): void {
  const unit = (key: string, v: number) => range(key, v, 0, 1);
  const fen = (key: string, v: number, min = 0) =>
    range(key, v, min, Number.MAX_SAFE_INTEGER, true);
  if (!r || typeof r !== "object")
    throw new RangeError("rules: expected object");
  const object = (key: string, v: unknown) => {
    if (!v || typeof v !== "object" || Array.isArray(v))
      throw new RangeError(key + ": expected object");
  };
  for (const k of [
    "player",
    "construction",
    "costs",
    "pricing",
    "demand",
    "choice",
    "forecast",
  ] as const)
    object(k, r[k]);
  object("construction.rooms", r.construction.rooms);
  for (const k of segments) object("demand." + k, r.demand[k]);
  if (typeof r.start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(r.start))
    throw new RangeError("start: expected YYYY-MM-DD");
  const dt = new Date(r.start + "T00:00:00Z");
  if (
    !Number.isFinite(dt.valueOf()) ||
    dt.toISOString().slice(0, 10) !== r.start
  )
    throw new RangeError("start: invalid date");
  range("horizon", r.horizon, 1, 36525, true);
  fen("openingCash", r.openingCash);
  if (!Array.isArray(r.rivals) || r.rivals.length > 1000)
    throw new RangeError("rivals: expected at most 1000 hotels");
  const hotels = [r.player, ...r.rivals],
    ids = new Set<string>();
  for (const [i, h] of hotels.entries()) {
    const k = i === 0 ? "player" : `rivals[${i - 1}]`;
    if (typeof h?.id !== "string" || !h.id.trim() || ids.has(h.id))
      throw new RangeError(k + ".id: empty or duplicate");
    ids.add(h.id);
    range(k + ".rooms", h.rooms, 1, 1e6, true);
    fen(k + ".rate", h.rate, 1);
    unit(k + ".service", h.service);
    unit(k + ".brand", h.brand);
  }
  const c = r.construction;
  for (const p of plans)
    range("construction.rooms." + p, c.rooms[p], 0, r.player.rooms - 1, true);
  range("construction.setupDays", c.setupDays, 0, 36525, true);
  range("construction.roomsPerDay", c.roomsPerDay, 1, 1e6, true);
  fen("construction.perRoom", c.perRoom);
  for (const k of ["fixed", "standard", "executive"] as const)
    fen("costs." + k, r.costs[k]);
  const p = r.pricing;
  fen("pricing.premium", p.premium);
  unit("pricing.target", p.target);
  unit("pricing.feedback", p.feedback);
  unit("pricing.competition", p.competition);
  range("pricing.min", p.min, Number.MIN_VALUE, 1);
  range("pricing.max", p.max, 1, 10);
  let maxPlayerRate = 0;
  for (const h of hotels) {
    const lo = Math.round(h.rate * p.min),
      max = Math.round(h.rate * p.max) + (h === r.player ? p.premium : 0);
    if (lo < 1)
      throw new RangeError("pricing.min: rounds below one fen for " + h.id);
    fen("pricing.max: maximum quote", max, 1);
    fen("rate × rooms", max * h.rooms);
    if (h === r.player) maxPlayerRate = max;
  }
  for (const s of segments) {
    const d = r.demand[s],
      k = "demand." + s + ".";
    for (const day of ["weekday", "weekend"] as const)
      range(k + day, d[day], 0, 1e7, true);
    range(k + "sensitivity", d.sensitivity, 0, 100);
    range(k + "upgradeUtility", d.upgradeUtility, -100, 100);
  }
  unit("demand.noise", r.demand.noise);
  unit("demand.season", r.demand.season);
  const q = r.choice;
  range("choice.outside", q.outside, Number.MIN_VALUE, 1e9);
  for (const k of ["brand", "service"] as const)
    range("choice." + k, q[k], 0, 100);
  unit("choice.referenceQuality", q.referenceQuality);
  fen("choice.referenceRate", q.referenceRate, 1);
  fen("choice.priceStep", q.priceStep, 1);
  range("forecast.samples", r.forecast.samples, 2, 10000, true);
  unit("forecast.riskWeight", r.forecast.riskWeight);
  const investment = Math.max(...plans.map((k) => c.rooms[k])) * c.perRoom;
  const daily =
    (maxPlayerRate + Math.max(r.costs.standard, r.costs.executive)) *
      r.player.rooms +
    r.costs.fixed;
  // Guarantee integer accounting even under the extrema of this configuration.
  fen(
    "cash range over horizon",
    r.openingCash + investment + r.horizon * daily,
  );
}
function range(
  key: string,
  value: number,
  lo: number,
  hi: number,
  integer = false,
) {
  if (
    !Number.isFinite(value) ||
    value < lo ||
    value > hi ||
    (integer && !Number.isSafeInteger(value))
  )
    throw new RangeError(
      `${key}: expected ${integer ? "integer" : "finite number"} in [${lo}, ${hi}]`,
    );
}

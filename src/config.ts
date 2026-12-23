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

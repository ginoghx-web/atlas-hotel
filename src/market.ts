import {
  segments,
  type Counts,
  type Hotel,
  type Rules,
  type Segment,
} from "./config.ts";

export interface Signal {
  occupancy: number;
  quote: number;
}
export type Bulletin = Record<string, Signal>;

export function quote(r: Rules, h: Hotel, previous: Bulletin) {
  const own = Object.hasOwn(previous, h.id) ? previous[h.id] : undefined;
  if (!own) return h.rate;
  const p = r.pricing;
  const rivals = [r.player, ...r.rivals].filter((x) => x.id !== h.id);
  const pressure =
    rivals.reduce((sum, x) => sum + previous[x.id]!.quote / x.rate - 1, 0) /
    Math.max(1, rivals.length);
  const factor =
    1 + p.feedback * (own.occupancy - p.target) + p.competition * pressure;
  return Math.round(h.rate * Math.max(p.min, Math.min(p.max, factor)));
}

export function offer(
  h: Hotel,
  capacity: number,
  rate: number,
  executive = false,
) {
  return {
    hotel: h.id,
    service: h.service,
    brand: h.brand,
    capacity,
    rate,
    executive,
    sold: 0,
    guests: { business: 0, leisure: 0 } as Counts,
  };
}
export type Offer = ReturnType<typeof offer>;

function attractiveness(r: Rules, o: Offer, s: Segment) {
  const c = r.choice;
  const segment = r.demand[s];
  const value =
    c.service * (o.service - c.referenceQuality) +
    c.brand * (o.brand - c.referenceQuality) -
    (segment.sensitivity * (o.rate - c.referenceRate)) / c.priceStep +
    (o.executive ? segment.upgradeUtility : 0);
  return (o.capacity - o.sold) * Math.exp(value);
}

// 最大余数法，平分时按输入顺序。
function split(total: number, weights: number[]) {
  const sum = weights.reduce((a, b) => a + b, 0);
  const exact = weights.map((w) => (total * w) / sum);
  const counts = exact.map(Math.floor);
  const left = total - counts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((n, i) => ({ i, remainder: n - counts[i]! }))
    .sort((a, b) => b.remainder - a.remainder);
  for (const { i } of order.slice(0, left)) counts[i] = counts[i]! + 1;
  return counts;
}

// 每轮超额申请按客群比例接纳，未获房者重新选择。只更新当日新建的报价。
export function clearMarket(r: Rules, offers: Offer[], demand: Counts) {
  const waiting = { ...demand };
  const outside = { business: 0, leisure: 0 };
  while (waiting.business + waiting.leisure > 0) {
    const requests = segments.map((s) => {
      const shares = split(waiting[s], [
        ...offers.map((o) => attractiveness(r, o, s)),
        r.choice.outside,
      ]);
      outside[s] += shares.pop()!;
      waiting[s] = 0;
      return shares;
    });
    offers.forEach((o, i) => {
      const asked = requests.map((row) => row[i]!);
      const total = asked[0]! + asked[1]!;
      const free = o.capacity - o.sold;
      const accepted = total > free ? split(free, asked) : asked;
      segments.forEach((s, j) => {
        o.guests[s] += accepted[j]!;
        o.sold += accepted[j]!;
        waiting[s] += asked[j]! - accepted[j]!;
      });
    });
  }
  return outside;
}

export function publish(offers: Offer[]): Bulletin {
  const result: Bulletin = Object.create(null);
  for (const id of new Set(offers.map((o) => o.hotel))) {
    const rows = offers.filter((o) => o.hotel === id);
    const capacity = rows.reduce((n, o) => n + o.capacity, 0);
    if (capacity)
      result[id] = {
        occupancy: rows.reduce((n, o) => n + o.sold, 0) / capacity,
        quote: Math.round(
          rows.reduce((n, o) => n + o.rate * o.capacity, 0) / capacity,
        ),
      };
  }
  return result;
}

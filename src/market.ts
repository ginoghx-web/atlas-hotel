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
  const rivals = [r.player, ...r.rivals]
    .filter((x) => x.id !== h.id)
    .sort((a, b) => cmp(a.id, b.id));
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

function utility(r: Rules, o: Offer, s: Segment) {
  const c = r.choice;
  const segment = r.demand[s];
  const value =
    c.service * (o.service - c.referenceQuality) +
    c.brand * (o.brand - c.referenceQuality) -
    (segment.sensitivity * (o.rate - c.referenceRate)) / c.priceStep +
    (o.executive ? segment.upgradeUtility : 0);
  return value;
}

// Hamilton apportionment: callers supply canonical group / segment order.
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
  for (const s of segments)
    if (!Number.isSafeInteger(demand[s]) || demand[s] < 0)
      throw new RangeError("market.demand." + s);
  if (!Number.isSafeInteger(demand.business + demand.leisure))
    throw new RangeError("market.totalDemand");
  if (!Number.isFinite(r.choice.outside) || r.choice.outside <= 0)
    throw new RangeError("choice.outside");
  const waiting = { ...demand };
  const outside = { business: 0, leisure: 0 };
  // Integer awards must be made once per economic alternative, not per listing.
  // Retain both segment utilities: they include every choice attribute.
  const groups = new Map<
    string,
    { key: string; logU: number[]; free: number; won: Counts; members: Offer[] }
  >();
  for (const o of offers) {
    const logU = segments.map((s) => utility(r, o, s));
    if (
      !logU.every(Number.isFinite) ||
      !Number.isSafeInteger(o.capacity) ||
      o.capacity < 0 ||
      !Number.isSafeInteger(o.rate) ||
      o.rate < 1 ||
      !segments.every(
        (s) => Number.isSafeInteger(o.guests[s]) && o.guests[s] >= 0,
      ) ||
      !Number.isSafeInteger(o.sold) ||
      o.sold < 0 ||
      o.sold > o.capacity ||
      o.sold !== o.guests.business + o.guests.leisure
    )
      throw new RangeError(
        "market.offer: invalid utility, price, inventory or guests",
      );
    const cost =
      o.hotel === r.player.id
        ? o.executive
          ? r.costs.executive
          : r.costs.standard
        : 0;
    const key = JSON.stringify([o.hotel, o.rate, ...logU, cost]);
    const g = groups.get(key) ?? {
      key,
      logU,
      free: 0,
      won: { business: 0, leisure: 0 },
      members: [],
    };
    g.members.push(o);
    g.free += o.capacity - o.sold;
    if (!Number.isSafeInteger(g.free))
      throw new RangeError("market.group.capacity");
    groups.set(key, g);
  }
  const alternatives = [...groups.values()].sort((a, b) => cmp(a.key, b.key));
  while (waiting.business + waiting.leisure > 0) {
    const requests = segments.map((s, j) => {
      // Log-sum-exp keeps finite, very large/small utilities representable.
      const logWeights = alternatives.map((g) =>
        g.free > 0 ? Math.log(g.free) + g.logU[j]! : -Infinity,
      );
      logWeights.push(Math.log(r.choice.outside));
      const max = logWeights.reduce((a, b) => Math.max(a, b), -Infinity);
      const shares = split(
        waiting[s],
        logWeights.map((w) => Math.exp(w - max)),
      );
      outside[s] += shares.pop()!;
      waiting[s] = 0;
      return shares;
    });
    alternatives.forEach((g, i) => {
      const asked = requests.map((row) => row[i]!);
      const total = asked[0]! + asked[1]!;
      const accepted = total > g.free ? split(g.free, asked) : asked;
      segments.forEach((s, j) => {
        g.won[s] += accepted[j]!;
        g.free -= accepted[j]!;
        waiting[s] += asked[j]! - accepted[j]!;
      });
    });
  }
  // Report back into the original offers, preserving each row's integer capacity.
  for (const g of alternatives) {
    const members = g.members.sort(
      (a, b) =>
        a.capacity - b.capacity ||
        a.sold - b.sold ||
        Number(a.executive) - Number(b.executive) ||
        a.guests.business - b.guests.business ||
        a.guests.leisure - b.guests.leisure,
    );
    for (const s of segments) {
      if (!g.won[s]) continue;
      const award = split(
        g.won[s],
        members.map((o) => o.capacity - o.sold),
      );
      members.forEach((o, i) => {
        o.guests[s] += award[i]!;
        o.sold += award[i]!;
      });
    }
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

function cmp(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

import { chengdu, plans, type Plan, type Rules } from "./config.ts";
import { calendar, demandFor, type Stream } from "./calendar.ts";
import {
  clearMarket,
  offer,
  publish,
  quote,
  type Bulletin,
  type Offer,
} from "./market.ts";

export function createWorld(
  plan: Plan,
  seed: number,
  rules: Rules = chengdu,
  stream: Stream = "actual",
) {
  const { construction: c, player } = rules;
  if (!plans.includes(plan) || !Number.isSafeInteger(seed))
    throw new RangeError("plan or seed");
  if (calendar(rules.start, 0).date !== rules.start)
    throw new RangeError("start date");
  const hotels = [player, ...rules.rivals];
  const money = [
    rules.openingCash,
    c.perRoom,
    ...Object.values(rules.costs),
    rules.pricing.premium,
    ...hotels.map((h) => h.rate),
  ];
  if (
    money.some((v) => !Number.isSafeInteger(v) || v < 0) ||
    hotels.some((h) => h.rate === 0)
  )
    throw new RangeError("integer fen required");
  if (
    new Set(hotels.map((h) => h.id)).size !== hotels.length ||
    hotels.some((h) => !Number.isSafeInteger(h.rooms) || h.rooms <= 0)
  )
    throw new RangeError("invalid hotels");
  const rooms = c.rooms[plan];
  if (
    !Number.isInteger(rooms) ||
    rooms < 0 ||
    rooms >= player.rooms ||
    !Number.isSafeInteger(c.setupDays) ||
    c.setupDays < 0 ||
    !Number.isSafeInteger(c.roomsPerDay) ||
    c.roomsPerDay <= 0 ||
    rules.choice.outside <= 0
  )
    throw new RangeError("inventory or choice");
  const duration = rooms ? c.setupDays + Math.ceil(rooms / c.roomsPerDay) : 0;
  return {
    version: 1,
    plan,
    seed,
    stream,
    rules: structuredClone(rules),
    rooms,
    duration,
    day: 0,
    cash: rules.openingCash,
    previous: {} as Bulletin,
  };
}
export type World = ReturnType<typeof createWorld>;
export function save(world: World) {
  return JSON.stringify(world);
}
export function restore(json: string): World {
  const w = JSON.parse(json) as World;
  if (w.version !== 1) throw new Error("unsupported version");
  return w;
}

export function settle(
  r: Rules,
  standard: number,
  executive: number,
  revenue: number,
  investment: number,
) {
  const variable = standard * r.costs.standard + executive * r.costs.executive;
  const fixed = r.costs.fixed;
  const profit = revenue - variable - fixed;
  return {
    revenue,
    variable,
    fixed,
    profit,
    investment,
    cashFlow: profit - investment,
  };
}

export function step(w: World) {
  const { rules: r, day, rooms, duration, previous } = w;
  const { date, demand } = demandFor(r, w.stream, w.seed, day);
  const closed = day < duration ? rooms : 0;
  const rate = quote(r, r.player, previous);
  const standard = offer(r.player, r.player.rooms - rooms, rate);
  const executive = offer(
    r.player,
    rooms - closed,
    rate + r.pricing.premium,
    true,
  );
  const offers: [Offer, Offer, ...Offer[]] = [
    standard,
    executive,
    ...r.rivals.map((h) => offer(h, h.rooms, quote(r, h, previous))),
  ];
  const outside = clearMarket(r, offers, demand);
  const bulletin = publish(offers);
  const revenue =
    standard.sold * standard.rate + executive.sold * executive.rate;
  const ledger = settle(
    r,
    standard.sold,
    executive.sold,
    revenue,
    day === 0 ? rooms * r.construction.perRoom : 0,
  );
  const cash = w.cash + ledger.cashFlow;
  if (!Number.isSafeInteger(cash)) throw new RangeError("cash");
  const event = { date, demand, outside, closed, offers, ledger, cash };
  return { world: { ...w, previous: bulletin, cash, day: day + 1 }, event };
}
export type Event = ReturnType<typeof step>["event"];

export function run(initial: World, days = initial.rules.horizon) {
  if (!Number.isSafeInteger(days) || days < 1) throw new RangeError("days");
  let world = initial;
  const events: Event[] = [];
  for (let i = 0; i < days; i++) {
    const result = step(world);
    events.push(result.event);
    world = result.world;
  }
  return { world, events };
}

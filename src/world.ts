import {
  chengdu,
  plans,
  validateRules,
  type Plan,
  type Rules,
} from "./config.ts";
import { demandFor, type Stream } from "./calendar.ts";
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
  validateRules(rules);
  const c = rules.construction;
  if (!plans.includes(plan) || !Number.isSafeInteger(seed))
    throw new RangeError("plan or seed");
  if (stream !== "actual" && stream !== "forecast")
    throw new RangeError("stream");
  const rooms = c.rooms[plan];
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
  const expected = createWorld(w.plan, w.seed, w.rules, w.stream);
  if (
    !Number.isSafeInteger(w.day) ||
    w.day < 0 ||
    !Number.isSafeInteger(w.cash) ||
    w.rooms !== expected.rooms ||
    w.duration !== expected.duration
  )
    throw new RangeError(
      "state: invalid day, cash, construction rooms or duration",
    );
  if (
    !w.previous ||
    typeof w.previous !== "object" ||
    Array.isArray(w.previous)
  )
    throw new RangeError("state.previous: expected bulletin");
  const ids =
    w.day === 0 ? [] : [w.rules.player, ...w.rules.rivals].map((h) => h.id);
  if (Object.keys(w.previous).length !== ids.length)
    throw new RangeError("state.previous: invalid hotels");
  for (const id of ids) {
    const signal = Object.hasOwn(w.previous, id) ? w.previous[id] : undefined;
    if (
      !signal ||
      !Number.isFinite(signal.occupancy) ||
      signal.occupancy < 0 ||
      signal.occupancy > 1 ||
      !Number.isSafeInteger(signal.quote) ||
      signal.quote <= 0
    )
      throw new RangeError(
        "state.previous: invalid quote or occupancy for " + id,
      );
  }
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

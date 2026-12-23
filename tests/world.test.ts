import { it, expect } from "vitest";
import { chengdu, plans, segments } from "../src/config.ts";
import { calendar, demandFor, draw } from "../src/calendar.ts";
import { createWorld, run, step, save, restore, settle } from "../src/world.ts";

it("相同输入重现每日事件，不消耗外部状态", () => {
  const w = createWorld("B", 42);
  const before = save(w);
  expect(run(w)).toEqual(run(createWorld("B", 42)));
  expect(save(w)).toBe(before);
  expect(run(w, 4).events.map((e) => e.demand)).not.toEqual(
    run(createWorld("B", 43), 4).events.map((e) => e.demand),
  );
  expect(draw("actual", 42, "2027-03-01", "business")).not.toBe(
    draw("actual", 42, "2027-03-01", "leisure"),
  );
});
it("世界独立持有配置", () => {
  const r = structuredClone(chengdu);
  const a = createWorld("A", 1, r),
    b = createWorld("A", 1, r);
  r.player.rate = 0;
  a.rules.player.rate = 1;
  expect(step(b).event.offers[0]!.rate).toBe(39000);
});
it("按日跨越闰日，周末和季节作用于不同客群", () => {
  expect(calendar("2028-02-28", 1).date).toBe("2028-02-29");
  const r = structuredClone(chengdu);
  r.demand.noise = 0;
  r.start = "2027-01-01";
  expect(demandFor(r, "actual", 1, 0).demand).toEqual({
    business: 235,
    leisure: 115,
  });
  expect(demandFor(r, "actual", 1, 1).demand).toEqual({
    business: 75,
    leisure: 255,
  });
  r.start = "2027-04-01";
  expect(demandFor(r, "actual", 1, 0).demand.business).toBe(270);
});
it("施工中存盘再运行与连续运行一致", () => {
  const a = createWorld("C", 12);
  const first = run(a, 4);
  const rest = run(restore(save(first.world)), 86);
  expect({ ...rest, events: [...first.events, ...rest.events] }).toEqual(
    run(a),
  );
  expect(() => restore('{"version":2}')).toThrow();
});
it.each(plans)("方案 %s 每日库存、客群、收支守恒", (plan) => {
  const w = createWorld(plan, 7);
  let cash = chengdu.openingCash;
  for (const e of run(w).events) {
    const [standard, executive] = e.offers;
    expect(standard!.capacity + executive!.capacity + e.closed).toBe(80);
    for (const o of e.offers) {
      expect(o.sold).toBe(o.guests.business + o.guests.leisure);
      expect(o.sold).toBeLessThanOrEqual(o.capacity);
      for (const s of segments) {
        expect(Number.isInteger(o.guests[s])).toBe(true);
        expect(o.guests[s]).toBeGreaterThanOrEqual(0);
      }
    }
    for (const s of segments) {
      expect(e.outside[s]).toBeGreaterThanOrEqual(0);
      expect(e.offers.reduce((n, o) => n + o.guests[s], e.outside[s])).toBe(
        e.demand[s],
      );
    }
    const l = e.ledger;
    expect(l.revenue).toBe(
      standard!.sold * standard!.rate + executive!.sold * executive!.rate,
    );
    expect(l.variable).toBe(standard!.sold * 7800 + executive!.sold * 11200);
    expect(l.fixed).toBe(1400000);
    expect(l.profit).toBe(l.revenue - l.variable - l.fixed);
    expect(l.cashFlow).toBe(l.profit - l.investment);
    cash += l.cashFlow;
    expect(e.cash).toBe(cash);
    expect(Object.values(l).every(Number.isSafeInteger)).toBe(true);
  }
});
it.each([
  ["A", 0, 0],
  ["B", 12, 5],
  ["C", 24, 8],
] as const)("%s 仅开工日扣款，完工后开放商务房", (plan, n, duration) => {
  const { events } = run(createWorld(plan, 2), 10);
  events.forEach((e, i) => {
    expect(e.closed).toBe(i < duration ? n : 0);
    expect(e.offers[1]!.capacity).toBe(i < duration ? 0 : n);
    expect(e.ledger.investment).toBe(i === 0 ? n * 500000 : 0);
  });
});
it.each([0, 1000000])("客群基数 %i 时仍受容量约束", (base) => {
  const r = structuredClone(chengdu);
  for (const s of segments) r.demand[s].weekday = base;
  const e = step(createWorld("A", 1, r)).event;
  for (const o of e.offers) expect(o.sold).toBe(base ? o.capacity : 0);
  expect(e.outside.business + e.outside.leisure).toBe(
    e.demand.business + e.demand.leisure - (base ? 345 : 0),
  );
  if (!base) expect(e.ledger.cashFlow).toBe(-1400000);
});
it("手算两间标准和一间商务", () => {
  expect(settle(chengdu, 2, 1, 2 * 39000 + 57500, 0)).toEqual({
    revenue: 135500,
    variable: 26800,
    fixed: 1400000,
    profit: -1291300,
    investment: 0,
    cashFlow: -1291300,
  });
});
it("拒绝非法天数和库存", () => {
  expect(() => run(createWorld("A", 1), 0)).toThrow();
  const r = structuredClone(chengdu);
  r.construction.rooms.B = 81;
  expect(() => createWorld("B", 1, r)).toThrow();
});
it("调价不使用当日需求，响应昨日公开报价", () => {
  const yesterday = step(createWorld("B", 8)).world;
  const today = step(yesterday).event;
  const quiet = structuredClone(yesterday);
  quiet.rules.demand.business.weekday = 0;
  const alternative = step(quiet).event;
  expect(alternative.demand).not.toEqual(today.demand);
  expect(alternative.offers.map((o) => o.rate)).toEqual(
    today.offers.map((o) => o.rate),
  );
  const publicChange = structuredClone(yesterday);
  publicChange.previous.Atlas!.quote += 10000;
  expect(step(publicChange).event.offers[2]!.rate).toBeGreaterThan(
    today.offers[2]!.rate,
  );
});
it("拒绝分以下金额、无效日期和重复门店", () => {
  const r = structuredClone(chengdu);
  r.costs.fixed = 123.45;
  expect(() => createWorld("A", 1, r)).toThrow();
  r.costs.fixed = 0;
  r.start = "2027-02-29";
  expect(() => createWorld("A", 1, r)).toThrow();
  r.start = chengdu.start;
  r.rivals[0]!.id = r.player.id;
  expect(() => createWorld("A", 1, r)).toThrow();
});

import { it, expect } from "vitest";
import { chengdu, segments, type Counts } from "../src/config.ts";
import { clearMarket, offer, publish, type Offer } from "../src/market.ts";

function snapshot(sizes: number[], demand: Counts, reverse = false) {
  const rows = [
    ...sizes.map((n) => offer(chengdu.player, n, 39000)),
    ...chengdu.rivals.map((h) => offer(h, h.rooms, h.rate)),
  ];
  if (reverse) rows.reverse();
  const outside = clearMarket(chengdu, rows, demand);
  const summary: Record<string, Counts> = {};
  for (const o of rows) {
    const n = summary[o.hotel] ?? { business: 0, leisure: 0 };
    for (const s of segments) n[s] += o.guests[s];
    summary[o.hotel] = n;
    expect(o.sold).toBe(o.guests.business + o.guests.leisure);
    expect(o.sold).toBeLessThanOrEqual(o.capacity);
  }
  for (const s of segments)
    expect(rows.reduce((n, o) => n + o.guests[s], outside[s])).toBe(demand[s]);
  return { outside, summary, signals: publish(rows) };
}
it("rounds once per economic alternative: 80 → 68+12 retains Atlas=2 and outside=1", () => {
  const d = { business: 10, leisure: 0 },
    a = snapshot([80], d);
  expect(a.summary.Atlas?.business).toBe(2);
  expect(a.outside.business).toBe(1);
  expect(snapshot([68, 12], d)).toEqual(a);
  expect(snapshot([12, 68], d, true)).toEqual(a);
});
it("integer occupancies and each segment survive merge, 3-way partitions, empty rows and permutations under capacity pressure", () => {
  for (const business of [0, 3, 10, 71, 500])
    for (const leisure of [0, 9, 245, 1000]) {
      const d = { business, leisure },
        a = snapshot([80], d);
      for (const sizes of [
        [1, 11, 68],
        [40, 40],
        [0, 0, 80],
        [5, 15, 25, 35],
      ])
        for (const reverse of [true, false])
          expect(snapshot(sizes, d, reverse)).toEqual(a);
    }
});
it("rejects invalid stock instead of allowing negative/NaN guests into clearing", () => {
  const row = offer(chengdu.player, 80, 39000);
  for (const override of [
    { capacity: NaN },
    { sold: 81 },
    { rate: 0 },
    { capacity: -1 },
  ] as Partial<Offer>[])
    expect(() =>
      clearMarket(chengdu, [{ ...row, ...override }], {
        business: 10,
        leisure: 0,
      }),
    ).toThrow(/market.offer/);
});
it("unchanged variable costs and receipts after splitting standard listings beside an equal-price executive listing", () => {
  const r = structuredClone(chengdu);
  r.pricing.premium = 0;
  r.demand.business.upgradeUtility = r.demand.leisure.upgradeUtility = 0;
  expect(r.costs.standard).not.toBe(r.costs.executive);
  function totals(partitions: number[], business: number, leisure: number) {
    const std = partitions.map((n) => offer(r.player, n, r.player.rate)),
      exec = offer(r.player, 24, r.player.rate, true);
    const rows = [
      exec,
      ...r.rivals.map((h) => offer(h, h.rooms, h.rate)),
      ...std,
    ];
    const outside = clearMarket(r, rows, { business, leisure });
    const standard = std.reduce((n, o) => n + o.sold, 0);
    return {
      standard,
      executive: exec.sold,
      cost: r.costs.standard * standard + r.costs.executive * exec.sold,
      revenue: r.player.rate * (standard + exec.sold),
      outside,
    };
  }
  for (const b of [2, 20, 170, 480])
    for (const l of [0, 55, 101])
      expect(totals([1, 12, 43], b, l)).toEqual(totals([56], b, l));
});

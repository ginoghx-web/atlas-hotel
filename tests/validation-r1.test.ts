import { it, expect } from "vitest";
import { chengdu, validateRules, type Rules } from "../src/config.ts";
import { createWorld, step, save, restore } from "../src/world.ts";
import { forecast } from "../src/experiment.ts";
type Case = [string, (r: Rules) => void];
const invalid: Case[] = [
  [
    "pricing.min",
    (r) => {
      r.pricing.min = -1;
      r.pricing.feedback = 2;
      r.demand.business.weekday = r.demand.leisure.weekday = 0;
    },
  ],
  [
    "pricing.feedback",
    (r) => {
      r.pricing.feedback = 2;
    },
  ],
  [
    "pricing.min",
    (r) => {
      r.pricing.min = 0;
    },
  ],
  [
    "pricing.max",
    (r) => {
      r.pricing.max = 0.5;
    },
  ],
  [
    "pricing.competition",
    (r) => {
      r.pricing.competition = Infinity;
    },
  ],
  [
    "pricing.target",
    (r) => {
      r.pricing.target = 1.1;
    },
  ],
  [
    "pricing.premium",
    (r) => {
      r.pricing.premium = 0.5;
    },
  ],
  [
    "pricing.min",
    (r) => {
      r.player.rate = 1;
      r.pricing.min = 0.25;
    },
  ],
  [
    "demand.noise",
    (r) => {
      r.demand.noise = 1.1;
    },
  ],
  [
    "demand.season",
    (r) => {
      r.demand.season = NaN;
    },
  ],
  [
    "demand.business.weekday",
    (r) => {
      r.demand.business.weekday = -1;
    },
  ],
  [
    "demand.leisure.weekend",
    (r) => {
      r.demand.leisure.weekend = 0.1;
    },
  ],
  [
    "demand.leisure.sensitivity",
    (r) => {
      r.demand.leisure.sensitivity = -0.5;
    },
  ],
  [
    "demand.business.upgradeUtility",
    (r) => {
      r.demand.business.upgradeUtility = -Infinity;
    },
  ],
  [
    "costs.fixed",
    (r) => {
      r.costs.fixed = -1;
    },
  ],
  [
    "costs.executive",
    (r) => {
      r.costs.executive = 3.4;
    },
  ],
  [
    "construction.rooms.C",
    (r) => {
      r.construction.rooms.C = 80;
    },
  ],
  [
    "construction.roomsPerDay",
    (r) => {
      r.construction.roomsPerDay = 0;
    },
  ],
  [
    "construction.perRoom",
    (r) => {
      r.construction.perRoom = Infinity;
    },
  ],
  [
    "construction.setupDays",
    (r) => {
      r.construction.setupDays = -1;
    },
  ],
  [
    "forecast.samples",
    (r) => {
      r.forecast.samples = 1;
    },
  ],
  [
    "forecast.riskWeight",
    (r) => {
      r.forecast.riskWeight = NaN;
    },
  ],
  [
    "choice.outside",
    (r) => {
      r.choice.outside = 0;
    },
  ],
  [
    "choice.priceStep",
    (r) => {
      r.choice.priceStep = 0;
    },
  ],
  [
    "choice.service",
    (r) => {
      r.choice.service = Infinity;
    },
  ],
  [
    "choice.referenceQuality",
    (r) => {
      r.choice.referenceQuality = -1;
    },
  ],
  [
    "player.rooms",
    (r) => {
      r.player.rooms = 1.5;
    },
  ],
  [
    "player.rate",
    (r) => {
      r.player.rate = -1;
    },
  ],
  [
    "rivals[0].id",
    (r) => {
      r.rivals[0]!.id = r.player.id;
    },
  ],
  [
    "rivals[0].service",
    (r) => {
      r.rivals[0]!.service = NaN;
    },
  ],
  [
    "start",
    (r) => {
      r.start = "2027-02-29";
    },
  ],
  [
    "horizon",
    (r) => {
      r.horizon = 0;
    },
  ],
  [
    "openingCash",
    (r) => {
      r.openingCash = NaN;
    },
  ],
  [
    "cash range",
    (r) => {
      r.costs.fixed = Number.MAX_SAFE_INTEGER;
    },
  ],
];
it.each(invalid)(
  "rejects config with path %s before creating any world",
  (key, edit) => {
    const r = structuredClone(chengdu);
    edit(r);
    // Unused plans and fields must be validated too.
    if (key === "pricing.min" && r.pricing.feedback === 2) {
      expect(() => createWorld("A", 1, r)).toThrow(/pricing/);
    } else expect(() => createWorld("A", 1, r)).toThrow(key);
  },
);
it("forecast refuses invalid sample count before allocating it", () => {
  const r = structuredClone(chengdu);
  r.forecast.samples = 2 ** 35;
  expect(() => forecast(r)).toThrow(/forecast.samples/);
});
it("valid zero demand/cost/noise and inclusive limits produce positive finite integral prices", () => {
  const r = structuredClone(chengdu);
  r.demand.business.weekday = r.demand.leisure.weekday = 0;
  r.demand.season = r.demand.noise = 0;
  r.pricing.feedback = 1;
  r.pricing.target = 1;
  r.pricing.min = 0.5;
  r.player.rate = 1;
  r.costs.fixed = 0;
  validateRules(r);
  const first = step(createWorld("A", 0, r)),
    second = step(first.world);
  expect(second.event.offers[0].rate).toBe(1);
  expect(Number.isSafeInteger(second.world.cash)).toBe(true);
});
it("valid extremes in preference need no exp overflow", () => {
  const r = structuredClone(chengdu);
  r.choice.priceStep = 1;
  r.choice.referenceRate = 100000;
  r.demand.business.sensitivity = 100;
  const e = step(createWorld("A", 1, r)).event;
  expect(
    e.offers.reduce((n, o) => n + o.guests.business, e.outside.business),
  ).toBe(e.demand.business);
});
it("restore cannot bypass rules, inventory or public quote validation", () => {
  const w = step(createWorld("C", 1)).world;
  expect(() => restore(save({ ...w, rooms: -1 }))).toThrow(/construction/);
  expect(() => restore(save({ ...w, previous: {} }))).toThrow(/previous/);
  w.previous.Atlas!.quote = -1;
  expect(() => restore(save(w))).toThrow(/previous/);
  w.rules.pricing.max = -1;
  expect(() => restore(save(w))).toThrow(/pricing/);
});

import { expect, test } from "vitest";
import { chengdu } from "../src/config.ts";
import { forecast } from "../src/experiment.ts";
import {
  advance,
  approve,
  defer,
  newDesk,
  report,
  selectPlan,
} from "../src/desk.ts";
const outlook = forecast(chengdu, 90, 1);
const draft = () => newDesk("standard", outlook, 1);
test("defer does not run or reveal the formal world; invalid early reports rejected", () => {
  const a = defer(draft());
  expect(a.world).toBeNull();
  expect(a.events).toHaveLength(0);
  expect(() => report(a)).toThrow();
  expect(() => advance(a, 7)).toThrow();
});
test("delegation chooses recommendation, manual option takes precedence only for manual confirmation", () => {
  const a = selectPlan(draft(), "A");
  expect(approve(a, true).selected).toBe(outlook.recommended);
  expect(approve(a).selected).toBe("A");
  expect(() => selectPlan(approve(a), "B")).toThrow();
});
test("7-day steps and one quarter reconcile to identical seed-one actuals", () => {
  const a = approve(selectPlan(draft(), "B"));
  const b = advance(a, 90);
  let c = a;
  for (let i = 0; i < 13; i++) c = advance(c, 7);
  expect(c.world?.day).toBe(90);
  expect(c.events).toEqual(b.events);
  const r = report(b);
  expect(r.selected.cashFlow).toBe(78765035);
  expect(r.gap).toBe(r.selected.cashFlow - r.projected.mean);
});
test("reset with same seed is repeatable; same forecast seed is independent of actual seed", () => {
  const a = advance(approve(draft()), 90);
  const b = advance(approve(draft()), 90);
  expect(a.world).toEqual(b.world);
  expect(newDesk("standard", outlook, 2).outlook).toEqual(draft().outlook);
  expect(() => newDesk("leisure", outlook)).toThrow();
});

test("确认后保留当时的预测快照", () => {
  const draftB = selectPlan(draft(), "B");
  const locked = approve(draftB);
  draftB.outlook.options[1]!.cashFlow.mean = 0;
  expect(report(advance(locked, 90)).projected.mean).toBe(78603569);
});
test("即使现金未变，错记营收也不能出具季报", () => {
  const done = advance(approve(draft()), 90);
  done.events[0]!.ledger.revenue += 1;
  expect(() => report(done)).toThrow("重放与逐日总账不一致");
});

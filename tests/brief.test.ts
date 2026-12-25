import { expect, test } from "vitest";
import {
  advance,
  approve,
  newDesk,
  reconsider,
  report,
  selectPlan,
  scenarios,
} from "../src/desk.ts";
import { forecast } from "../src/experiment.ts";
import {
  marketNote,
  advice,
  progressNote,
  replayResult,
  reviewNote,
} from "../web/brief.ts";

const o = forecast(scenarios.standard);
const draft = newDesk("standard", o);
const b = approve(selectPlan(draft, "B"));
test("仅在未结算时允许改选，开工不能撤销既有账目", () => {
  const again = reconsider(b);
  expect(again.world).toBeNull();
  expect(again.events).toHaveLength(0);
  expect(again.outlook).toEqual(o);
  expect(approve(selectPlan(again, "A")).world!.rooms).toBe(0);
  expect(() => reconsider(advance(b, 1))).toThrow();
  expect(() => reconsider(draft)).toThrow();
});
test("经理表述取自预测，不随正式种子或未来结果改变", () => {
  const another = newDesk("standard", o, 99);
  expect(advice(another.outlook)).toEqual(advice(b.outlook));
  expect(marketNote(another.outlook)).toEqual(marketNote(b.outlook));
  expect(progressNote(approve(selectPlan(another, "B")))).toEqual(
    progressNote(b),
  );
});
test("区分等待、施工、完工和首次开放，停房期间仍接客", () => {
  expect(progressNote(b).next).toContain("暂停");
  const first = advance(b, 1);
  expect(progressNote(first).next).toContain("4 天完工");
  expect(first.events[0]!.offers[0].sold).toBeGreaterThan(0);
  expect(progressNote(advance(b, 5)).title).toContain("明天开放");
  expect(progressNote(advance(b, 6)).title).toContain("已开放");
});
test("心愿比较两轮实际结果，客群与现金的取舍都要说明", () => {
  const last = report(advance(approve(selectPlan(draft, "C")), 90)).selected;
  const now = report(advance(b, 90)).selected;
  const before = structuredClone(now);
  const r = replayResult({ last, goal: "leisure" }, now);
  expect(r).toMatchObject({
    diff: 289,
    business: -240,
    cashFlow: -6502379,
    result: "这次做到了",
  });
  expect(replayResult({ last, goal: "cashFlow" }, now).result).toContain(
    "还没",
  );
  expect(replayResult({ last, goal: "business" }, last).diff).toBe(0);
  expect(now).toEqual(before);
});
test("经营结果反转，经理如实报告改造未回本", () => {
  const leisure = newDesk("leisure", forecast(scenarios.leisure));
  const { selected, baseline } = report(
    advance(approve(selectPlan(leisure, "C")), 90),
  );
  expect(selected.incremental).toBeLessThan(0);
  expect(reviewNote(selected, baseline).title).toContain("还没赚回");
  expect(advice(leisure.outlook)).toContain("先留着");
});

import {
  chengdu,
  leisureSeason,
  mixedSeason,
  plans,
  type Plan,
} from "./config.ts";
import { compare, decide, type forecast } from "./experiment.ts";
import { createWorld, step, type Event, type World } from "./world.ts";

export const scenarios = {
  standard: chengdu,
  leisure: leisureSeason,
  mixed: mixedSeason,
};
export type Scenario = keyof typeof scenarios;
export type Outlook = ReturnType<typeof forecast>;
export type Position = "城市商旅" | "在地休闲" | "综合接待";
export type Brand = { name: string; tint: string; position: Position };
export type Session = {
  scenario: Scenario;
  selected: Plan;
  action: "draft" | "deferred" | "chosen" | "delegated";
  brand: Brand;
  seed: number;
  outlook: Outlook;
  world: World | null;
  events: Event[];
};

export function newDesk(
  scenario: Scenario,
  outlook: Outlook,
  seed = 1,
  brand: Brand = { name: "锦江书舍", tint: "#007458", position: "综合接待" },
): Session {
  if (!Object.hasOwn(scenarios, scenario) || !Number.isSafeInteger(seed))
    throw new Error("无效市场或种子");
  if (
    outlook.days !== 90 ||
    JSON.stringify(outlook.rules) !== JSON.stringify(scenarios[scenario])
  )
    throw new Error("预测与当前规则不匹配，请重建");
  return {
    scenario,
    selected: outlook.recommended,
    action: "draft",
    seed,
    outlook: structuredClone(outlook),
    world: null,
    events: [],
    brand: { ...brand },
  };
}
export function selectPlan(s: Session, p: Plan): Session {
  if (s.world || !plans.includes(p)) throw new Error("不能修改已确认的方案");
  return { ...s, selected: p, action: "draft" };
}
export function defer(s: Session): Session {
  if (s.world) throw new Error("方案已锁定");
  return { ...s, action: "deferred" };
}
export function approve(s: Session, delegated = false): Session {
  if (s.world) throw new Error("已确认");
  const decision = decide(
    s.outlook,
    delegated ? s.outlook.recommended : s.selected,
  );
  return {
    ...s,
    selected: decision.selected,
    outlook: decision.snapshot,
    action: delegated ? "delegated" : "chosen",
    world: createWorld(
      decision.selected,
      s.seed,
      decision.snapshot.rules,
      "actual",
    ),
  };
}
export function reconsider(s: Session): Session {
  if (!s.world || s.world.day !== 0 || s.events.length)
    throw new Error("仅可在首次结算前改选");
  return { ...s, world: null, action: "draft" };
}

export function advance(s: Session, days: number): Session {
  if (!s.world || !Number.isInteger(days) || days < 1)
    throw new Error("先确认方案，再按日推进");
  let world = s.world;
  const events = [...s.events];
  for (let n = 0; n < days && world.day < s.outlook.days; n++) {
    const r = step(world);
    events.push(r.event);
    world = r.world;
  }
  return { ...s, world, events };
}
export function report(s: Session) {
  if (!s.world || s.world.day !== s.outlook.days)
    throw new Error("本期尚未结束");
  const counterfactual = compare(s.seed, s.outlook.rules, s.outlook.days);
  const baseline = counterfactual[0]!;
  const selected = counterfactual.find((x) => x.plan === s.selected)!;
  // 季报的实际值直接来自当局账本，模拟重放只用于核对和对照。
  const sum = (value: (e: Event) => number) =>
    s.events.reduce((a, e) => a + value(e), 0);
  const ledger = {
    revenue: sum((e) => e.ledger.revenue),
    variable: sum((e) => e.ledger.variable),
    fixed: sum((e) => e.ledger.fixed),
    profit: sum((e) => e.ledger.profit),
    investment: sum((e) => e.ledger.investment),
    cashFlow: sum((e) => e.ledger.cashFlow),
  };
  const actual = ledger.cashFlow;
  if (
    s.events.length !== s.world.day ||
    Object.entries(ledger).some(
      ([k, v]) => selected[k as keyof typeof ledger] !== v,
    ) ||
    s.world.cash - s.outlook.rules.openingCash !== actual
  )
    throw new Error("重放与逐日总账不一致");
  const projected = s.outlook.options.find(
    (x) => x.plan === s.selected,
  )!.cashFlow;
  return {
    selected: { ...selected, ...ledger },
    baseline,
    projected,
    gap: actual - projected.mean,
    inside: actual >= projected.p10 && actual <= projected.p90,
  };
}

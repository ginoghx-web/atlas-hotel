import {
  chengdu,
  leisureSeason,
  mixedSeason,
  type Rules,
} from "../src/config.ts";
import {
  report100,
  fixed350Markets,
  compare,
  forecast,
  decide,
  evaluate,
} from "../src/experiment.ts";

const days = Number(process.argv[2] ?? chengdu.horizon);
const seeds = Array.from({ length: 100 }, (_, i) => i + 1);
const snapshot = forecast(chengdu, days);
const review = evaluate(decide(snapshot), seeds[0]!);
const base = report100(seeds, chengdu, days);
const leisure = report100(seeds, leisureSeason, days);
const mixed = report100(seeds, mixedSeason, days);
const controls = fixed350Markets();
function controlled(r: Rules) {
  const baseDemand = {
    weekday: {
      business: r.demand.business.weekday,
      leisure: r.demand.leisure.weekday,
    },
    weekend: {
      business: r.demand.business.weekend,
      leisure: r.demand.leisure.weekend,
    },
  };
  return { baseDemand, ...report100(seeds, r, days) };
}
console.log(
  JSON.stringify(
    {
      days,
      seeds,
      unit: "CNY fen",
      methodology: {
        contrast: "to minus from, same-seed cumulative net cash flow",
        ci95: "pointwise Student t(99) interval for the paired mean, not a prediction interval",
        fixed350:
          "weekday and weekend base totals, before segment-specific demand shocks",
      },
      paired: base.plans,
      leisure: leisure.plans,
      mixed: mixed.plans,
      pairedDifferences: {
        baseline: base.differences,
        leisure: leisure.differences,
        mixed: mixed.differences,
      },
      controlled350: {
        leisure: controlled(controls.leisure),
        mixed: controlled(controls.mixed),
        business: controlled(controls.business),
      },
      example: compare(1, chengdu, days),
      review,
    },
    null,
    2,
  ),
);

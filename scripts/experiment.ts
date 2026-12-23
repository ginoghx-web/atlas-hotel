import { chengdu, leisureSeason, mixedSeason } from "../src/config.ts";
import {
  batch,
  compare,
  forecast,
  decide,
  evaluate,
} from "../src/experiment.ts";

const days = Number(process.argv[2] ?? chengdu.horizon);
const seeds = Array.from({ length: 100 }, (_, i) => i + 1);
const snapshot = forecast(chengdu, days);
const review = evaluate(decide(snapshot), seeds[0]!);
const paired = batch(seeds, chengdu, days);
console.log(
  JSON.stringify(
    {
      days,
      seeds,
      unit: "CNY fen",
      paired,
      leisure: batch(seeds, leisureSeason, days),
      mixed: batch(seeds, mixedSeason, days),
      example: compare(1, chengdu, days),
      review,
    },
    null,
    2,
  ),
);

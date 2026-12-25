import { writeFileSync } from "node:fs";
import { forecast } from "../src/experiment.ts";
import { scenarios } from "../src/desk.ts";
// No actual market seed or future result is an input to this build step.
const data = Object.fromEntries(
  Object.entries(scenarios).map(([key, r]) => [key, forecast(r, 90)]),
);
writeFileSync(
  new URL("../web/outlooks.json", import.meta.url),
  JSON.stringify(data) + "\n",
);

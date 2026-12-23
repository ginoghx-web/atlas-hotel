import { segments, type Rules, type Counts } from "./config.ts";
export type Stream = "forecast" | "actual";

// 按键采样，调用次序、酒店数量和策略都不改变其他抽样。
export function draw(
  stream: Stream,
  seed: number,
  date: string,
  segment: string,
) {
  let x = 2166136261;
  for (const c of [stream, seed, date, segment].join("|")) {
    x = Math.imul(x ^ c.charCodeAt(0), 16777619);
  }
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32;
}

export function calendar(start: string, day: number) {
  const date = new Date(start + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + day);
  const weekday = date.getUTCDay();
  return {
    date: date.toISOString().slice(0, 10),
    weekend: weekday === 0 || weekday === 6,
    month: date.getUTCMonth(),
  };
}

export function demandFor(r: Rules, stream: Stream, seed: number, day: number) {
  const { date, weekend, month } = calendar(r.start, day);
  const demand: Counts = { business: 0, leisure: 0 };
  const season = 1 + r.demand.season * Math.sin((2 * Math.PI * month) / 12);
  for (const s of segments) {
    const base = r.demand[s][weekend ? "weekend" : "weekday"];
    const shock = 1 + r.demand.noise * (2 * draw(stream, seed, date, s) - 1);
    demand[s] = Math.max(0, Math.round(base * season * shock));
  }
  return { date, demand };
}

import { districtMap } from "./map.ts";
import "./style.css";
import data from "./outlooks.json" with { type: "json" };
import {
  advance,
  approve,
  defer,
  newDesk,
  report,
  selectPlan,
  type Brand,
  type Outlook,
  type Scenario,
  type Position,
} from "../src/desk.ts";
import { type Plan } from "../src/config.ts";
const collections = data as unknown as Record<Scenario, Outlook>;
const app = document.querySelector<HTMLElement>("#app")!;
const marketName = {
  standard: "成都基准",
  leisure: "商务淡季",
  mixed: "混合客群",
};
const title = { A: "维持原状", B: "局部改造", C: "扩大改造" };
const tint = ["#007458", "#934121", "#33519a"];
let s = newDesk("standard", collections.standard),
  msg = "";
let busy = false;
const fmt = (n: number) =>
  new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 0 }).format(n);
const money = new Intl.NumberFormat("zh-CN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const cash = (fen: number) => "¥" + money.format(fen / 100);
const delta = (fen: number) =>
  (fen > 0 ? "+" : fen < 0 ? "−" : "") + cash(Math.abs(fen));
const safe = (str: string) =>
  str.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const option = (p: Plan) => s.outlook.options.find((x) => x.plan === p)!;
function facts(rows: [string, string][]) {
  return `<dl>${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl>`;
}
function panel() {
  const a = option(s.selected);
  const risk = s.outlook.rules.forecast.riskWeight;
  return `<div class="heading"><h2>下一笔钱，投在哪里？</h2>
 <label class="market-label"><select aria-label="市场情景" id="market">${Object.entries(
   marketName,
 )
   .map(
     ([k, v]) =>
       `<option value="${k}" ${k === s.scenario ? "selected" : ""}>${v}</option>`,
   )
   .join("")}</select></label></div>
 <p class="lede">比较未来 90 天的预计净现金流（约数）。</p>
 <div class="cards" role="group" aria-label="选择草案">${s.outlook.options
   .map(
     (
       o,
     ) => `<button class="card" data-plan="${o.plan}" aria-pressed="${o.plan === s.selected}">
 <span class="card-id"><b>${o.plan}</b>${o.plan === s.outlook.recommended ? "<em>经理推荐</em>" : ""}</span>
 <strong>${title[o.plan]}</strong><span>${s.outlook.rules.construction.rooms[o.plan]} 间商务房</span><span class="estimate">¥${fmt(o.cashFlow.mean / 100)}</span></button>`,
   )
   .join("")}</div>
 <div class="hero-number"><small>${a.plan} · 预计净现金流</small><b>${cash(a.cashFlow.mean)}</b>
 <span>预测区间 P10–P90 ${cash(a.cashFlow.p10)} – ${cash(a.cashFlow.p90)}</span></div>
  ${facts([
    ["预计经营利润", cash(a.profit.mean)],
    ["一次性改造投资", cash(a.investment)],
    ["预计净增量（相对 A）", delta(a.incremental.mean)],
    ["施工期间停房", fmt(a.closed) + " 间夜"],
    [
      "市场需求 · 商务 / 休闲",
      fmt(a.businessDemand.mean) + " / " + fmt(a.leisureDemand.mean) + " 间夜",
    ],
  ])}
 <details class="reason"><summary>经理为什么推荐 ${s.outlook.recommended}？</summary><p class="explain">每案模拟 ${s.outlook.rules.forecast.samples} 次。相对 A，按预计净增量的 ${Math.round((1 - risk) * 100)}% 加上下行情景（P10）的 ${Math.round(risk * 100)}% 排序。方案 ${s.outlook.recommended} 得分最高，预计净增量 ${delta(option(s.outlook.recommended).incremental.mean)}，下行情景 ${delta(option(s.outlook.recommended).incremental.p10)}。90 天不足以判断长期回报。</p></details>
 <div class="buttons"><button class="go" data-action="approve">确认方案 ${s.selected}</button><button data-action="delegate">采纳经理推荐 ${s.outlook.recommended}</button><button data-action="defer">暂缓决策</button></div>`;
}
function operating() {
  const w = s.world!,
    e = s.events.at(-1);
  return `<h2>经理已接手日常经营</h2><p class="lede">${s.action === "delegated" ? "采纳经理推荐" : "自主选择"} · 方案 ${s.selected} ${title[s.selected]}</p><div class="hero-number"><small>当前现金余额</small><b>${cash(w.cash)}</b><span>期初现金 ${cash(s.outlook.rules.openingCash)}，与本期净现金流分列。</span></div><progress value="${w.day}" max="90"></progress>${facts(
    [
      ["已结算", w.day + " / 90 天"],
      ["累计净现金流", delta(w.cash - s.outlook.rules.openingCash)],
      [
        "改造进度",
        !w.rooms
          ? "未改造"
          : w.day < w.duration
            ? `施工 ${w.day} / ${w.duration} 天`
            : `已完工 · ${w.rooms} 间商务房`,
      ],
      ["最近交易日", e ? e.date : "尚未结算"],
      [
        "最近一日可售",
        e ? s.outlook.rules.player.rooms - e.closed + " 间" : "—",
      ],
      ["当日实际营收", e ? cash(e.ledger.revenue) : "—"],
    ],
  )}<div class="buttons"><button class="go" data-action="end">推进到季末</button><button data-action="week">推进 7 天</button><button data-action="day">推进 1 天</button></div>`;
}
function quarter() {
  const { selected: a, baseline: b, projected, gap, inside } = report(s),
    competitor = s.outlook.rules.rivals[0]!.id,
    rival = a.rates.find((o) => o.hotel === competitor),
    prior = b.rates.find((o) => o.hotel === competitor);
  return `<h2>季报 · ${s.selected} ${title[s.selected]}</h2><div class="hero-number"><small>90 天实际净现金流</small><b>${cash(a.cashFlow)}</b><span>原预测均值 ${cash(projected.mean)} · 偏差 ${delta(gap)}</span></div>
 <p class="explain">本季结果${inside ? "落入" : "超出"}预测区间 ${cash(projected.p10)} – ${cash(projected.p90)}。单季结果不能验证预测准确率。</p>
 <h3>已结算的账目</h3>${facts([
   ["营业收入", cash(a.revenue)],
   ["变动成本", cash(a.variable)],
   ["固定成本", cash(a.fixed)],
   ["经营利润", cash(a.profit)],
   ["一次性改造投资", cash(a.investment)],
   ["期末现金余额", cash(s.world!.cash)],
   ["商务 / 休闲成交", fmt(a.business) + " / " + fmt(a.leisure) + " 间夜"],
   [
     "ADR / 入住率",
     (a.adr === null ? "—" : cash(a.adr)) +
       " / " +
       (a.occupancy * 100).toFixed(1) +
       "%",
   ],
 ])}
 ${
   s.selected === "A"
     ? ""
     : `<h3>同一市场，不改造会怎样？</h3><p class="explain">以下为同种子 A 方案的模拟对照，不是额外成本，也不追踪单个客人的去向。</p>
 ${facts([
   ["A 的模拟净现金流", cash(b.cashFlow)],
   ["本案相对 A 的净增量", delta(a.incremental)],
   [
     "商务 / 休闲间夜变化",
     a.business - b.business + " / " + (a.leisure - b.leisure),
   ],
   [
     "估算停房损失",
     fmt(a.estimatedLostSales) + " 间夜 / " + cash(a.estimatedLostRevenue),
   ],
   [
     "全季均价（A → 本案）",
     prior?.average != null && rival?.average != null
       ? cash(prior.average) + " → " + cash(rival.average)
       : "—",
   ],
 ])}
 `
 }<div class="buttons"><button class="go" data-action="retry">同一市场重新试验</button><button data-action="switch">${s.scenario === "leisure" ? "换到成都基准" : "换到商务淡季"}</button></div>`;
}
function left() {
  return `<aside><div class="map-wrap">${districtMap()}<p>成都商圈示意 · 真实品牌，虚构门店及参数</p></div><section class="profile"><div class="kicker">CHENGDU / 01</div><h2>${safe(s.brand.name)}</h2><p>${s.brand.position} · 成都 · 80 间客房</p>
<details><summary>品牌设置</summary><label>酒店名称<input id="brandName" maxlength="24" value="${safe(s.brand.name)}"></label><label>主题色<select id="tint">${tint.map((c, i) => `<option value="${c}" ${s.brand.tint === c ? "selected" : ""}>${["松绿", "陶红", "靛蓝"][i]}</option>`).join("")}</select></label><label>定位<select id="position">${(["城市商旅", "在地休闲", "综合接待"] as Position[]).map((p) => `<option ${s.brand.position === p ? "selected" : ""}>${p}</option>`).join("")}</select></label><button data-action="brand">应用品牌</button><p class="explain">本版品牌是外观与经营意图标签，不修改隐藏需求。</p></details></section></aside>`;
}
function render() {
  const done = s.world?.day === 90;
  const phase = done ? "季度复盘" : s.world ? "受托经营" : "投资草案";
  document.documentElement.style.setProperty("--accent", s.brand.tint);
  app.innerHTML = `<header><svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true"><path d="M3 33V18a15 15 0 0 1 30 0v15M8 33V18a10 10 0 0 1 20 0v15M13 33V18a5 5 0 0 1 10 0v15M1 33h34" fill="none" stroke="currentColor" stroke-width="2"/></svg><b>ATLAS</b><span>酒店经营实验室</span><em>成都 / 002</em></header><div class="layout">${left()}<article><div class="breadcrumb"><span>${s.world ? marketName[s.scenario] : "成都"}  /  ${phase}</span><span>${s.outlook.date.replaceAll("-", ".")} 起 · 90 天</span></div>${done ? quarter() : s.world ? operating() : panel()}<p class="status" role="status">${safe(msg)}</p></article></div><footer>ATLAS HOTEL GROUP · 90 日实验｜本地演算，刷新或关闭页面会结束本轮。</footer>`;
}
function reset(k: Scenario = s.scenario) {
  s = newDesk(k, collections[k], s.seed, s.brand);
}
app.addEventListener("change", (e) => {
  const el = e.target;
  if (el instanceof HTMLSelectElement && el.id === "market") {
    reset(el.value as Scenario);
    msg = "已切换市场；正式世界尚未开始。";
    render();
  }
});
app.addEventListener("click", (e) => {
  const t = e.target;
  if (!(t instanceof Element)) return;
  const b = t.closest<HTMLButtonElement>("button");
  if (!b || busy) return;
  busy = true;
  msg = "";
  try {
    if (b.dataset.plan) {
      s = selectPlan(s, b.dataset.plan as Plan);
    } else
      switch (b.dataset.action) {
        case "approve":
        case "delegate":
          s = approve(s, b.dataset.action === "delegate");
          msg = "方案已确认，当前尚未结算第 1 天。";
          break;
        case "defer":
          s = defer(s);
          msg = "已暂缓，日期不推进，也不会默认执行推荐。";
          break;
        case "end":
        case "week":
        case "day":
          s = advance(
            s,
            b.dataset.action === "end"
              ? 90
              : b.dataset.action === "week"
                ? 7
                : 1,
          );
          break;
        case "retry":
          reset();
          msg = "仍使用上次的市场与正式种子。";
          break;
        case "switch":
          reset(s.scenario === "leisure" ? "standard" : "leisure");
          msg = "已切换情景，正式种子不变。";
          break;
        case "brand": {
          const name = document
            .querySelector<HTMLInputElement>("#brandName")!
            .value.trim();
          if (!name) {
            const input =
              document.querySelector<HTMLInputElement>("#brandName")!;
            input.setCustomValidity("请输入酒店名称。");
            input.reportValidity();
            input.addEventListener("input", () => input.setCustomValidity(""), {
              once: true,
            });
            return;
          }
          const brand: Brand = {
            name,
            tint: document.querySelector<HTMLSelectElement>("#tint")!.value,
            position: document.querySelector<HTMLSelectElement>("#position")!
              .value as Position,
          };
          s = { ...s, brand };
          msg = "已更新品牌，不改变本轮经济规则。";
          break;
        }
      }
    render();
    if (
      (s.world && s.world.day === s.outlook.days) ||
      b.dataset.action === "approve" ||
      b.dataset.action === "delegate" ||
      b.dataset.action === "retry" ||
      b.dataset.action === "switch"
    )
      document.querySelector("article")?.scrollIntoView({ block: "start" });
  } catch (err) {
    msg = err instanceof Error ? err.message : "操作无法完成";
    render();
  } finally {
    busy = false;
  }
});
render();

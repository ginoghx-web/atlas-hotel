import {
  marketNote,
  advice,
  progressNote,
  reviewNote,
  goals,
  replayResult,
  type Replay,
  type Goal,
} from "./brief.ts";
let replay: Replay | undefined;
import { districtMap } from "./map.ts";
import "./style.css";
import data from "./outlooks.json" with { type: "json" };
import {
  advance,
  reconsider,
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
function note(label: string, body: string) {
  return `<div class="note"><strong>${label}</strong><p>${body}</p></div>`;
}
function forecastDetails() {
  const risk = s.outlook.rules.forecast.riskWeight;
  return `<details id="forecast"><summary>查看三案预测与计算依据</summary>
 <p class="explain">同一批市场情景，每案推演 ${s.outlook.rules.forecast.samples} 次。预计净现金流 = 经营利润 − 改造投资。区间取从低到高的第 10 和第 90 百分位，无法保证实际结果。</p>
 ${s.outlook.options
   .map(
     (o) =>
       `<h3>${o.plan} · ${title[o.plan]}</h3>${facts([
         ["预计净现金流", cash(o.cashFlow.mean)],
         ["预测区间", cash(o.cashFlow.p10) + " – " + cash(o.cashFlow.p90)],
         ["预计经营利润", cash(o.profit.mean)],
         ["一次性投资", cash(o.investment)],
         ["施工停房", o.closed + " 间夜"],
         ["相对 A 的平均增量", delta(o.incremental.mean)],
         ["增量下行情景 P10", delta(o.incremental.p10)],
         ["经理评分（元）", delta(o.score)],
       ])}`,
   )
   .join("")}
 <p class="explain">经理只按现金流评估。评分取平均增量的 ${Math.round((1 - risk) * 100)}% 加上下行情景增量的 ${Math.round(risk * 100)}%。同分时按 A、B、C 顺序选取。90 天不足以判断长期回报。</p>
 ${facts([["市场需求均值 · 商务 / 休闲", fmt(option("A").businessDemand.mean) + " / " + fmt(option("A").leisureDemand.mean) + " 间夜"]])}</details>`;
}
function goalBanner() {
  return replay
    ? `<p class="goal">这一季的心愿 · 比上次的 ${replay.last.plan} 方案${goals[replay.goal]}</p>`
    : "";
}
function panel() {
  const a = option(s.selected);
  const rooms = s.outlook.rules.construction.rooms[s.selected];
  const duration = rooms ? a.closed / rooms : 0;
  const recommended = option(s.outlook.recommended);
  const count = s.outlook.rules.construction.rooms[recommended.plan];
  const cost =
    s.selected === recommended.plan
      ? ""
      : count
        ? `采纳建议会改造 ${count} 间，支付 ${fmt(recommended.investment / 100)} 元，施工 ${recommended.closed / count} 天。`
        : "采纳建议会保留原房型，不花改造费。";

  return `<div class="heading"><h2>这季，为谁留房？</h2>
 <label class="market-label"><select aria-label="市场情景" id="market">${Object.entries(
   marketName,
 )
   .map(
     ([k, v]) =>
       `<option value="${k}" ${k === s.scenario ? "selected" : ""}>${v}</option>`,
   )
   .join("")}</select></label></div>
 ${goalBanner()}<p class="lede">${marketNote(s.outlook)}</p>
 <div class="cards" role="group" aria-label="选择草案">${s.outlook.options
   .map(
     (
       o,
     ) => `<button class="card" data-plan="${o.plan}" aria-pressed="${o.plan === s.selected}">
 <span class="card-id"><b>${o.plan}</b>${o.plan === s.outlook.recommended ? "<em>经理推荐</em>" : ""}</span>
 <strong>${title[o.plan]}</strong><span>${s.outlook.rules.construction.rooms[o.plan]} 间商务房</span></button>`,
   )
   .join("")}</div>
 ${note(
   rooms ? `留出 ${rooms} 间房，迎接出差的客人` : "保留所有标准房",
   rooms
     ? `需要投入 ${fmt(a.investment / 100)} 元，施工 ${duration} 天。这段时间，还有 ${s.outlook.rules.player.rooms - rooms} 间标准房照常接客。完工后，想住标准房的客人选择会少一些。`
     : "不用花改造费，也不用停房。实惠的标准房都保留下来，愿意加价住商务房的客人可能会去别家。",
 )}
 <p class="advice"><strong>经理建议 · ${s.outlook.recommended}</strong> ${advice(s.outlook)}${cost}</p>
 ${forecastDetails()}
 <p class="hint">${s.action === "deferred" ? "草案在本页保留。没有花钱，时间也没有推进。" : "第一天结算后锁定方案。日常经营交给经理。"}</p>
 <div class="buttons"><button class="go" data-action="approve">确认方案 ${s.selected}</button><button data-action="delegate">采纳经理推荐 ${s.outlook.recommended}</button><button data-action="defer">暂缓决策</button></div>`;
}
function operating() {
  const w = s.world!,
    e = s.events.at(-1);
  const n = progressNote(s);
  return `<h2>${n.title}</h2>${goalBanner()}<p class="lede">${s.action === "delegated" ? "采纳经理推荐" : "自主选择"} · 方案 ${s.selected} ${title[s.selected]}</p><progress aria-label="本季已结算天数" value="${w.day}" max="90"></progress>
  ${note(`第 ${w.day} 天 · 共 90 天`, n.body)}<p class="advice">${n.next}</p>
  <details id="operations"><summary>查看经营进度和账目</summary><div class="hero-number"><small>当前现金余额</small><b>${cash(w.cash)}</b><span>期初现金 ${cash(s.outlook.rules.openingCash)}，与本期净现金流分列。</span></div>${facts(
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
      ["当日变动成本", e ? cash(e.ledger.variable) : "—"],
      ["当日固定成本", e ? cash(e.ledger.fixed) : "—"],
      ["当日改造支出", e ? cash(e.ledger.investment) : "—"],
      ["当日净现金流", e ? delta(e.ledger.cashFlow) : "—"],
    ],
  )}<p class="explain">现金余额 = 期初现金 + 累计净现金流。改造支出在开工日扣除。</p></details>
  ${forecastDetails()}<div class="buttons"><button class="go" data-action="end">推进到季末</button><button data-action="week">推进 7 天</button><button data-action="day">推进 1 天</button>${w.day === 0 ? '<button data-action="back">返回改选</button>' : ""}</div>`;
}
function replayNote(a: Replay["last"]) {
  if (!replay) return "";
  const r = replayResult(replay, a);
  const guests =
    r.leisure > 0
      ? "度假的客人住得更多了"
      : r.leisure < 0
        ? "度假的客人住得少了"
        : "度假客订下的房晚没变";
  const visitors =
    r.business > 0
      ? "出差的客人住得更多了"
      : r.business < 0
        ? "出差的客人住得少了"
        : "出差客订下的房晚没变";
  const money =
    r.cashFlow > 0
      ? "留下的现金多了"
      : r.cashFlow < 0
        ? "留下的现金少了"
        : "留下的现金没变";
  const tradeoff =
    replay.last.plan === a.plan
      ? "两次做法相同，市场也完全相同。"
      : `${guests}，${visitors}，${money}。`;
  return `${note(r.result + " · " + goals[replay.goal], `和你上次选的 ${replay.last.plan} 方案相比，${tradeoff}`)}
 <details id="comparison"><summary>比较两次经营结果</summary>${facts([
   ["出差客住宿变化", signed(r.business) + " 间夜"],
   ["度假客住宿变化", signed(r.leisure) + " 间夜"],
   ["净现金流变化", delta(r.cashFlow)],
 ])}</details>`;
}
function signed(n: number) {
  return (n > 0 ? "+" : "") + fmt(n);
}
function quarter() {
  const { selected: a, baseline: b, projected, gap, inside } = report(s),
    competitor = s.outlook.rules.rivals[0]!.id,
    rival = a.rates.find((o) => o.hotel === competitor),
    prior = b.rates.find((o) => o.hotel === competitor);
  const n = reviewNote(a, b);
  return `<h2>季报 · ${s.selected} ${title[s.selected]}</h2>
 ${replayNote(a)}
 ${note(n.title, n.body)}
 <p class="advice">本季账目已核对，${gap > 0 ? "留下的现金比原先预计的多" : gap < 0 ? "留下的现金比原先预计的少" : "留下的现金与预计相同"}。你可以在相同的客源下，再做一次选择。</p>
 <details id="accounts"><summary>核对本季账目与当时的预测</summary><div class="hero-number"><small>90 天实际净现金流</small><b>${cash(a.cashFlow)}</b><span>原预测均值 ${cash(projected.mean)} · 偏差 ${delta(gap)}</span></div>
 <p class="explain">本季结果${inside ? "落入" : "超出"}预测区间 ${cash(projected.p10)} – ${cash(projected.p90)}。单季结果不能验证预测准确率。</p>
 <h3>已结算的账目</h3><p class="explain">营业收入扣除变动成本和固定成本，得到经营利润。再减去一次性投资，就是本季净现金流。</p>${facts(
   [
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
   ],
 )}</details>
 ${
   s.selected === "A"
     ? ""
     : `<details id="alternative"><summary>看看不改造的模拟对照</summary><p class="explain">以下为同种子 A 方案的模拟对照，不是额外成本，也不追踪单个客人的去向。</p>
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
 ])}</details>
 `
 }${forecastDetails()}
 <h3>再过一次这个春天</h3>
 <p class="explain">给自己选个心愿，试试另一种做法。季末我们会把两次结果放在一起。</p>
 <div class="buttons goals">${Object.entries(goals)
   .map(([k, v]) => `<button data-action="goal" data-goal="${k}">${v}</button>`)
   .join("")}</div>
 <div class="buttons"><button class="go" data-action="retry">同一市场重新试验</button><button data-action="switch">${s.scenario === "leisure" ? "换到成都基准" : "换到商务淡季"}</button></div>`;
}
function left() {
  return `<aside><div class="map-wrap">${districtMap()}<p>成都商圈示意 · 真实品牌，虚构门店及参数</p></div><section class="profile"><div class="kicker">CHENGDU / 01</div><h2>${safe(s.brand.name)}</h2><p>${s.brand.position} · 成都 · 80 间客房</p>
<details><summary>品牌设置</summary><label>酒店名称<input id="brandName" maxlength="24" value="${safe(s.brand.name)}"></label><label>主题色<select id="tint">${tint.map((c, i) => `<option value="${c}" ${s.brand.tint === c ? "selected" : ""}>${["松绿", "陶红", "靛蓝"][i]}</option>`).join("")}</select></label><label>定位<select id="position">${(["城市商旅", "在地休闲", "综合接待"] as Position[]).map((p) => `<option ${s.brand.position === p ? "selected" : ""}>${p}</option>`).join("")}</select></label><button data-action="brand">应用品牌</button><p class="explain">这些设置只影响展示，客人选房的偏好不会改变。</p></details></section></aside>`;
}
function render() {
  const done = s.world?.day === 90;
  const phase = done ? "季度复盘" : s.world ? "受托经营" : "投资草案";
  document.documentElement.style.setProperty("--accent", s.brand.tint);
  app.innerHTML = `<header><svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true"><path d="M3 33V18a15 15 0 0 1 30 0v15M8 33V18a10 10 0 0 1 20 0v15M13 33V18a5 5 0 0 1 10 0v15M1 33h34" fill="none" stroke="currentColor" stroke-width="2"/></svg><b>ATLAS</b><span>锦江之畔</span><em>成都 / 002</em></header><div class="layout">${left()}<article><div class="breadcrumb"><span>${s.world ? marketName[s.scenario] : "成都"}  /  ${phase}</span><span>${s.outlook.date.replaceAll("-", ".")} 起 · 90 天</span></div>${done ? quarter() : s.world ? operating() : panel()}<p class="status" role="status">${safe(msg)}</p></article></div><footer>ATLAS HOTEL GROUP · 90 日实验｜本地演算，刷新或关闭页面会结束本轮。</footer>`;
}
function reset(k: Scenario = s.scenario) {
  replay = undefined;
  s = newDesk(k, collections[k], s.seed, s.brand);
}
app.addEventListener("change", (e) => {
  const el = e.target;
  if (el instanceof HTMLSelectElement && el.id === "market") {
    reset(el.value as Scenario);
    msg = "已切换市场，尚未开始经营。";
    render();
  }
});
app.addEventListener("click", (e) => {
  const t = e.target;
  if (!(t instanceof Element)) return;
  const b = t.closest<HTMLButtonElement>("button");
  if (!b || busy) return;
  const before = s,
    lastReplay = replay;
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
          msg = "";
          break;
        case "back":
          s = reconsider(s);
          msg = "还没有花钱。你可以重新选择。";
          break;
        case "defer":
          s = defer(s);
          msg = "";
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
        case "goal": {
          const last = report(s).selected;
          reset();
          replay = { goal: b.dataset.goal as Goal, last };
          s = selectPlan(s, last.plan);
          break;
        }
        case "retry":
          reset();
          msg = "客源和上次一样，换个做法试试吧。";
          break;
        case "switch":
          reset(s.scenario === "leisure" ? "standard" : "leisure");
          msg = "已切换市场，现在可以重新选方案。";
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
      b.dataset.action === "back" ||
      b.dataset.action === "goal" ||
      b.dataset.action === "retry" ||
      b.dataset.action === "switch"
    )
      document.querySelector("article")?.scrollIntoView({ block: "start" });
  } catch (err) {
    s = before;
    replay = lastReplay;
    msg =
      "这一步没有完成。已保留上一步的进度，请重试。" +
      (err instanceof Error ? err.message : "");
    const status = app.querySelector<HTMLElement>(".status")!;
    status.textContent = msg;
    status.setAttribute("role", "alert");
    status.scrollIntoView({ block: "nearest" });
  } finally {
    busy = false;
  }
});
render();

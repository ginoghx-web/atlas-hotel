import type { Outlook, Session, report } from "../src/desk.ts";

type Quarter = ReturnType<typeof report>["selected"];
export const goals = {
  business: "多接待出差客",
  leisure: "多接待度假客",
  cashFlow: "多留一笔现金",
};
export type Goal = keyof typeof goals;
export type Replay = { goal: Goal; last: Quarter };

export function marketNote({ rules }: Outlook) {
  const { business, leisure } = rules.demand;
  if (business.weekday > leisure.weekday && leisure.weekend > business.weekend)
    return "工作日，来成都出差的人多。到了周末，沿着锦江逛一逛的游客更需要价格合适的房间。";
  return leisure.weekday > business.weekday &&
    leisure.weekend > business.weekend
    ? "这季，平日和周末都是度假需求更旺。房价稍高一些，来玩的客人就可能换一家住。"
    : "这季有两种需求。出差的人更愿意为商务房多付一些，度假的人更在意房价。";
}

export function advice(o: Outlook) {
  const best = o.options.find((x) => x.plan === o.recommended)!;
  if (!best.investment)
    return "我建议把钱先留着。按这一季的预估，改造后的收入未必补得上施工和投入。";
  const other = o.options.find((x) => x.investment > best.investment);
  if (other && other.cashFlow.mean <= best.cashFlow.mean)
    return "我建议先改一部分。再多改一些要花更多钱，预计这一季能留下的现金却没有更多。";
  return best.incremental.p10 > 0
    ? "我建议多留些商务房。按偏保守的估计，收回改造费后，还能比维持原状多留些钱。"
    : "我倾向于改造，但客源一旦不如预期，这笔投入可能要更久才能收回来。";
}

export function progressNote(s: Session) {
  const w = s.world!;
  const e = s.events.at(-1);
  if (!e)
    return {
      title: "安排好了，等你开始",
      body: w.rooms
        ? `开工当天会支付改造费。施工期间，经理会用其余 ${w.rules.player.rooms - w.rooms} 间房接待客人。`
        : "每间房都可以照常接客。经理会根据前一天的入住和同行报价调整房价。",
      next: "时间已暂停。你可以直接去季末，也可以先看看第一周。",
    };
  const business = e.offers[0].guests.business + e.offers[1].guests.business;
  const sales = e.offers[0].sold + e.offers[1].sold;
  const guests = !sales
    ? "这一天没有客人入住。"
    : business * 2 === sales
      ? "出差和度假的客人订下了同样多的房间。"
      : business * 2 > sales
        ? "这一天，出差的客人订下了更多房间。"
        : "这一天，来度假的客人订下了更多房间。";
  if (w.day < w.duration)
    return {
      title: "改造中，其余客房照常营业",
      body: `施工的房间已暂停出售。${guests}`,
      next: `时间已暂停。继续经营后，再过 ${w.duration - w.day} 天完工，经理会在次日开放新房，无需你审批。`,
    };
  return {
    title: w.rooms
      ? w.day === w.duration
        ? "施工结束，明天开放新房"
        : "商务房已开放预订"
      : "标准房照常营业",
    body: guests,
    next: "当日账目已结算，时间已暂停。继续后经理会自动调价和接待，季末一起回顾。",
  };
}

function change(value: number) {
  return value > 0 ? "增加" : value < 0 ? "减少" : "持平";
}
export function reviewNote(a: Quarter, b: Quarter) {
  if (a.plan === "A")
    return {
      title: "这一季，所有房间都照常接客",
      body:
        a.sold === 0
          ? "没有售出客房。"
          : a.business === a.leisure
            ? "两类客人订下了同样多的房间。"
            : a.business > a.leisure
              ? "出差的客人订下了大半房间。下次要给他们留一些商务房吗？"
              : "度假客订下了大半房间。下次愿意腾出一些，试试接待更多出差的人吗？",
    };
  return {
    title:
      a.incremental > 0
        ? "扣掉改造费，还多留了一笔钱"
        : a.incremental < 0
          ? "这一季，改造还没赚回投入"
          : "这一季，两种做法留下的钱一样多",
    body: `和模拟中维持原状相比，出差客订的房晚${change(a.business - b.business)}，度假客订的房晚${change(a.leisure - b.leisure)}。${a.incremental < 0 ? "你可以试试少改几间，看看能否留住更多客源。" : "下次想为哪一边多留几间房？"}`,
  };
}

export function replayResult({ goal, last }: Replay, now: Quarter) {
  const diff = now[goal] - last[goal];
  const result =
    diff > 0
      ? "这次做到了"
      : diff === 0
        ? "这次和上次一样"
        : "这次还没达到心愿";
  return {
    result,
    diff,
    business: now.business - last.business,
    leisure: now.leisure - last.leisure,
    cashFlow: now.cashFlow - last.cashFlow,
  };
}

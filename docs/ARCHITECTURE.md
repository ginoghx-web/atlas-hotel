# 工程结构与边界

```text
src/
  config.ts       市场参数、酒店、方案与情景
  calendar.ts     UTC 游戏日、按键采样、客群需求
  market.ts       昨日报价反馈、房型选择与容量分配
  world.ts        世界、日结、事件与存档
  experiment.ts   汇总、配对统计、预测、决策与复盘
scripts/
  experiment.ts   Node 命令行入口与 JSON 输出
tests/
  world.test.ts   日历、世界与逐日守恒
  experiment.test.ts   情景、策略与预测
docs/
  ATLAS.md  ARCHITECTURE.md  SIMULATION.md  CHANGELOG.md
```

## 数据流

核心只依赖标准 ECMAScript 和 structuredClone，不接触设备、渲染、文件系统或网络。命令行负责参数与输出。规则在创建世界时深拷贝，推进时只读共享。每次 step 都新建当日库存、事件和下一状态。市场分配只修改当日临时报价。返回的报价顺序为玩家标准、玩家商务、按配置排列的对手。

```ts
import { createWorld, run, restore, save } from "./src/world.ts";
import { forecast, decide, evaluate } from "./src/experiment.ts";

const initial = createWorld("B", 42);
const first = run(initial, 4);
const rest = run(restore(save(first.world)), 86);
const history = [...first.events, ...rest.events];

const proposal = forecast();
const decision = decide(proposal); // 第二参数可传 "A"、"B" 或 "C" 改选
const report = evaluate(decision, 42);
```

世界状态保存版本号、规则、方案、施工参数、种子、随机流、已结算天数、现金及昨日公开信号。日序号从 0 开始。save 只保存续算所需状态，历史事件与决策由调用方另行持有，可一起 JSON 序列化。restore 仅支持当前版本的可信内部快照，未做外部文件完整校验或迁移。重放需保持代码版本一致。

## 决策信息边界

1. forecast 只使用开局公开规则、天数和预测编号，调用 forecast 随机流。不同方案共用同一批冲击。暂缓时保留提案，无需启动正式模拟。
2. decide 复制预测数据和选择。evaluate 才接收正式种子，用 actual 流重跑相同规则与期限。这里只评估开局一次性决定，不处理期中改案。
3. compare 对同一个种子独立跑三个世界，使用 A 估计反事实损失。batch 逐种子配对并统计。日事件保留所有报价、分客群成交、外部选择、停房、账目和余额，便于独立复算。

当前按天同步执行，单次 run 事件内存随天数线性增长。批量实验按种子归约为摘要。未来接入触控端前应测量主线程开销。

## 002 浏览器层

- scripts/write-forecasts.ts 在构建时从三套公开规则生成 web/outlooks.json。src/desk.ts 检查规则匹配，确认时复制预测并创建正式世界。advance 逐日结算，到 90 日停止。
- web/main.ts 处理触控和展示，web/map.ts 提供内嵌的虚构商圈示意，web/style.css 支持单栏、分栏和深色模式。页面状态只驻留内存。季报按发生的事件累加收支，使用同种子重放对账并生成 A 对照。
- scripts/standalone.ts 把静态资源内嵌到 dist/ATLAS-002.html。scripts/touch.ts 使用开发依赖 playwright-core 与已安装的 Chromium 测试两个构建入口，无需线上服务。

## 安心感与可核验性

web/brief.ts 是只读的体验层。事前提示仅依赖公开规则和冻结预测，经营提示读取已发生的事件与施工阶段，季末提示只接受通过核账的结果。web/main.ts 切换明细不推进世界。每次点击先保留原会话，若推进或季报核对失败，退回上一步并报告原因。日常报价、接待、库存和财务仍由仿真核心处理，未引入实时时钟。

心愿比较仅在同一市场、同一正式种子重玩时保留上一轮已结算摘要。选择的目标决定比较哪项结果，不参与经理评分、收益计算或未来抽样。普通重试、换市场或刷新丢弃该临时记录。此功能不提供跨会话存档。

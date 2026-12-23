# Project ATLAS · v0.0.1

面向浏览器的酒店集团经营模拟。工单 001 只交付无界面仿真核心。在成都一家 80 间房酒店，用相同市场抽样比较不改造、改造 12 间和 24 间商务房的现金结果。所有门店、需求和经营数据均为实验假设。

## 运行

使用 Node.js 24 和 npm。Node 直接执行可擦除类型的 TypeScript，无需编译产物或运行时依赖。

```sh
npm ci
npm run check
npm test
npm run --silent experiment > /tmp/atlas-90.json
npm run --silent experiment -- 30 > /tmp/atlas-30.json
```

默认 90 天。末尾可传正整数天数。结果使用人民币分、间夜及 0 到 1 的比例。原三种市场以及新增三组工作日/周末基础总需求固定为 350 的配比市场，各取正式种子 1 至 100，每个种子各跑 A、B、C。基准市场另取 40 个独立预测样本。输出中的 paired、leisure、mixed 分别是基准、休闲、混合市场统计。pairedDifferences 包含原三组同种子差值与标准误、95% 均值置信区间；controlled350 包含商务占比 20%、50%、80% 的同类报告。example 是种子 1 的三案明细。review 含经理决策快照、所选方案实际结果和预测偏差。示例输出包含事后数据，不能整体用作决策输入。

## 导航

- [原始需求](docs/ATLAS.md) 与 [协作规范](AGENTS.md)
- [工程结构、接口与存档边界](docs/ARCHITECTURE.md)
- [模型、单位、手算样例与实验结果](docs/SIMULATION.md)
- [版本记录](docs/CHANGELOG.md)

# Project ATLAS · v0.0.2 本地试玩

成都一间 80 间客房的酒店，你会先改造 12 间、24 间，还是一间不动？本目录是基于 001-R1 引擎独立制作的 **002 触控网页候选版**。没有部署，没有合并 001 分支。酒店位置、需求、经营数据均为模拟，不是真实门店经营信息。

## 试玩与构建

已构建单文件 `dist/ATLAS-002.html` 包含页面、脚本、样式和预测输入，不依赖 CDN；可用执行 JavaScript 的现代浏览器打开。如果文件预览器只显示静态页面，请使用下面的本地 HTTP 方式。在电脑上从项目目录运行：

```sh
npm ci
npm run check
npm test
npm run build
npm run preview
```

打开终端打印的本机地址。或者仅拿到 dist 时在该目录使用 `python3 -m http.server 4173 --bind 127.0.0.1`，用浏览器打开 `http://127.0.0.1:4173/`。源代码需 Node.js 24；部署不是试玩的必要条件。不要将本项目或其源码直接发布到互联网。

[第一次试玩与验收记录](docs/PLAYTEST-002.md) · [设计决策记录](docs/DESIGN.md)

自动触控检查使用本机已安装的 Chromium。执行 `CHROMIUM_PATH=/usr/bin/chromium npm run test:touch`，按实际安装路径调整。该命令会重建页面并启动临时本地服务。

## 001-R1 的批量研究工具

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

- [产品基线 v1.1 · 为安心而设计](docs/ATLAS.md) 与 [协作规范](AGENTS.md)
- [工程结构、接口与存档边界](docs/ARCHITECTURE.md)
- [模型、单位、手算样例与实验结果](docs/SIMULATION.md)
- [版本记录](docs/CHANGELOG.md)

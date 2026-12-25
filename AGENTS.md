# 工程协作

- 先读 docs/ATLAS.md，再按当前工单确定范围。原始附件逐字保留，模型变动记录在 docs/SIMULATION.md 和 docs/CHANGELOG.md。
- 每张工单独立分支，提交审查，保留历史。未经授权不部署、不合并 main、不开始下一阶段。
- 使用 Node 24、npm 和严格模式 TypeScript。核心标识符用英文，开发文档用中文。核心不得读取系统时钟、Math.random、DOM、文件或网络。
- 经济参数放在 src/config.ts，金额统一使用整数分，市场数据明确区分事实与假设。预测不接收正式种子、世界或未来结果。各方案按种子、日期和客群配对。
- 变更后运行 npm run check 和 npm test。模型变动另跑 npm run --silent experiment，说明统计变化与原因。不得按方案名称加分或为通过测试篡改结果。
- Codex 负责产品与模型复核、工程实现、测试验收和变更记录。每轮更新 docs/DESIGN.md 中相关的已确认决定、证据和开放问题，保留来源。体验取舍交给玩家，不依赖其他会话。
- 触控页面变更后使用 CHROMIUM_PATH 指向本机 Chromium，运行 npm run test:touch。分开记录模拟视口和真机验证。
- 产品基线 v1.1 的 Design for Peace of Mind（为安心而设计）适用于架构、自动经营、经理、交互、状态和文案。按 docs/ATLAS.md 第五节与 docs/DESIGN.md 验收。默认呈现影响、下一步与是否需要介入，保留可复核的明细和有意义的选择，不用虚构保证、简化模型或强制接管换取简洁。

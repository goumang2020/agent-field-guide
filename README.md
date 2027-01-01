# Agent 工程导读（交互式站点 + 前沿论文解读 + 每日一题）

基于本地研究笔记 [`Agent工程导读-22题.md`](./Agent工程导读-22题.md) 构建的交互式精品学习站点，涵盖一面 13 题、二面 9 题、动态扩展的论文拓展题、7 个系统架构层级、21 篇原始文献、8 个前端确定性仿真实验室，以及每日自动同步的 **Agent 前沿论文解读** 与 **每日一题**。

## 核心能力

- **每日一题（`#/daily`）**：每天自动评估最新 Agent 论文，若具备高工程价值且不与存量题库重复，则提炼新题入库（`P01`、`P02`…）；若无可提炼新题或未配置 `LLM_API_KEY`，则按去重与章节轮换规则从存量题库抽取每日一题，并完整展示出题决策理由与候选论文清单。
- **前沿论文解读（`#/papers`）**：自动抓取并融合三大开源论文解读站点的 GitHub Pages / 公开数据，按 7 层架构自动归档，支持按深度（深度长文 / 结构化速览 / 已提炼题目）、层级、来源与关键词筛选；站内以纯 React 安全 AST 排版呈现，保留原文外链、代码仓库、热度分与上游开源归因。
  - [木兰论文解读 (`shibing624/ai-paper-analysis`)](https://shibing624.github.io/ai-paper-analysis/)：中文博客级长文深度解读
  - [Daily arXiv AI Enhanced (`dw-dengwei/daily-arXiv-ai-enhanced`)](https://dw-dengwei.github.io/daily-arXiv-ai-enhanced/)：14 天社区热度分、GitHub/HF 资产与结构化中文摘要
  - [AI Paper Daily (`alloevil/AI-Paper-Daily`)](https://alloevil.github.io/AI-Paper-Daily/)：Hugging Face Daily Papers 与开源代码精选
- **七层全景架构图（`ArchitectureAtlas`）**：点击任意系统层级即可查看核心工程约束、对应题目（含论文拓展题）与配套实验室。
- **八个交互式工程实验室**：
  1. `CoT / ReAct / 自我反思` 步进器（含无证据空反思反例对比）
  2. `Function Calling` 四层故障拦截与四维交集工具候选集过滤器
  3. 动作指纹判重、循环预算与 `Q12` 超时退款 `UNKNOWN` 核验器
  4. 上下文窗口分段预算条与 `Q8` 多轮语义跳跃守卫
  5. 混合架构路线与编排层选型诊断器（`Q3` / `Q10`）
  6. 多 Agent 协作拓扑、最小化任务契约 JSON 与故障降级仿真
  7. 大促优先级削峰调度与商品实时变动 `CAS` 仿真
  8. 售后闭环状态机与高风险人工交接台
- **面试演练与 Q11 指标合规生成器**：支持按轮次 / 论文新题 / 未掌握筛选、倒计时自测、核对参考表达与避坑要点，并内置 `localStorage` 掌握度与个人项目笔记持久化（支持 JSON 导出导入）。
- **全局检索（`⌘K` / `/`）与键盘导航**：实时检索全部题目（含论文拓展题）、前沿论文解读、追问、实验室与参考资料，阅读页支持 `←` / `→` 翻页。
- **浅色精印纸 / 深色工程蓝图双主题**。

## 事实边界与归因说明

- 文中的电商导购、售后退款及故障案例均为说明机制的假设场景，不代表任何真实平台的内部架构或线上指标。
- 动态论文解读模块整理自上述公开开源项目的 GitHub Pages 与公开数据分支，所有内容均保留原始 arXiv 链接与上游仓库归因，版权归原论文作者及各上游社区维护者所有。

## 本地开发、同步与校验

```bash
pnpm install
pnpm sync:papers    # 抓取并合并三大上游开源站点的 Agent 论文解读 -> public/data/papers/
pnpm sync:daily     # 执行今日一题评估（有 LLM_API_KEY 尝试提炼新题，否则存量轮换）
pnpm sync           # 一键依次执行 sync:papers + sync:daily
pnpm test:pipeline  # 运行 Node 22 内置单元测试（AST 解析、过滤、去重、提炼与回退）
pnpm verify         # 校验 22 核心题、论文索引、拓展题、每日一题、7 章节、21 文献、8 实验室与域名泄漏检查
pnpm typecheck      # TypeScript 严格类型检查
pnpm build          # 输出静态站点至 dist/
pnpm preview        # 本地预览 http://127.0.0.1:4173
```

## GitHub Actions 自动更新配置

仓库内置两个工作流：

- [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml)：启用 GitHub Pages（Source 选择 GitHub Actions）后，推送到 `main` 或被 `daily-sync.yml` 调用时自动构建部署。
- [`.github/workflows/daily-sync.yml`](./.github/workflows/daily-sync.yml)：每日 UTC 00:30（北京时间 08:30）定时执行论文抓取与每日一题更新，验证通过后自动提交 `public/data/` 并重新部署 Pages（也支持手动 `workflow_dispatch` 选择 `direct` 直推或 `pr` 提审模式）。

如需启用每日自动从论文中**由 LLM 提炼新题**，请在仓库 `Settings → Secrets and variables → Actions` 中按需配置：

- `LLM_API_KEY`（或 `OPENAI_API_KEY` / `DEEPSEEK_API_KEY`）
- `LLM_BASE_URL`（可选，默认 `https://api.openai.com/v1`）
- `LLM_MODEL`（可选，默认 `gpt-4o-mini` 或 DeepSeek 场景下 `deepseek-chat`）

未配置任何密钥时，工作流仍会每日正常抓取论文解读，并自动按确定性轮换规则从存量题库生成每日一题。

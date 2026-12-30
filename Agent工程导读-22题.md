# Agent 工程导读：22 题研究与面试参考

导出日期：2026-09-20

在线导读：[Agent 工程导读 · 22 题](https://agent-engineering-guide-22.wxmp-4105.chatgpt.site/)

本文是导读站内容的本地 Markdown 副本，覆盖一面 13 题、二面 9 题，保留逐题结论、实现思路、面试表达、常见误区和参考资料。

**使用说明：** 文中的电商场景和“面试表达”用于说明设计取舍，是示例和回答模板，不代表你的真实项目经历。项目指标应使用实际采集数据；没有实测数据时，不应将示例口径包装成线上成果。

## 建议阅读路径

| 主题 | 对应题号 | 阅读重点 |
| --- | --- | --- |
| 推理与工具 | 1、2、4、5 | 先理解模型怎么想，再约束它怎样行动。 |
| 编排与记忆 | 3、6、7、8 | 把一次对话变成可恢复、可解释的任务。 |
| 业务价值与评测 | 9、10、11、12、13 | 清楚回答为什么使用 Agent，以及怎样证明有效。 |
| 多 Agent 协作 | 14、15、16、17 | 让专长可以并行，但关键状态仍然可控。 |
| 电商服务闭环 | 18、19 | 从用户的模糊表达，走到可核验的业务结果。 |
| 峰值与时效 | 20、21 | 在流量和信息不断变化时保持稳定。 |
| 人工兜底 | 22 | 在计划失真前停下来，并把控制权交回系统与人。 |

## 题目目录

- [一面 · 01：CoT、ReAct 与自我反思](#q1)
- [一面 · 02：Function Calling 完整执行链路](#q2)
- [一面 · 03：自研编排、Agents SDK 与 LangGraph](#q3)
- [一面 · 04：十多个工具如何避免误选](#q4)
- [一面 · 05：重复执行、死循环与熔断](#q5)
- [一面 · 06：短期记忆与长期记忆](#q6)
- [一面 · 07：窗口打满后的上下文策略](#q7)
- [一面 · 08：多轮记忆一致性](#q8)
- [一面 · 09：Agent 解决的业务痛点](#q9)
- [一面 · 10：为什么用 Agent，而非批处理或规则脚本](#q10)
- [一面 · 11：上线后指标怎么回答](#q11)
- [一面 · 12：最棘手 Bad Case 的定位与迭代](#q12)
- [一面 · 13：模糊需求的拆解与补全](#q13)
- [二面 · 01：多 Agent 的协作模式](#q14)
- [二面 · 02：子 Agent 的上下文与状态同步](#q15)
- [二面 · 03：子 Agent 失败后的整体策略](#q16)
- [二面 · 04：海量批量任务的分片与调度](#q17)
- [二面 · 05：导购 Agent 的模糊与口语表达](#q18)
- [二面 · 06：售后多工具任务如何闭环](#q19)
- [二面 · 07：大促峰值时的堆积与调度](#q20)
- [二面 · 08：实时商品变化与过期信息](#q21)
- [二面 · 09：计划失误时的人和规则兜底](#q22)

<a id="q1"></a>

## 一面 · 01：CoT、ReAct 与自我反思

**原题：** 详细讲一下 ReAct、CoT、Self-reflection 三种 Agent 范式的区别、适用场景和优缺点？

**核心结论：** 三者可以组合：CoT 展开推理，ReAct 将推理和行动交替组织，Self-reflection 评价并修正已有结果。

### 三层能力，不是三个孤岛

| 范式 | 解决什么 | 风险 |
| --- | --- | --- |
| CoT | 把复杂问题拆成中间推理 | 错误前提被连贯放大 |
| ReAct | 推理→行动→观察→更新 | 误选工具、循环和成本增长 |
| Self-reflection | 评价答案或轨迹后修正 | 无新证据时自我强化 |

售后助手可以先找缺失信息，查询订单和物流，再检查结论是否有证据支持。三者对应不同层次的机制。

### 反思必须接评价信号

Self-Refine 偏向“初稿→反馈→修改”；Reflexion 将任务反馈写成可复用经验。它们不等于可靠验证。测试失败、规则拒绝、工具回执和人工评分比“再想想”更有价值；金额、权限、库存和订单状态仍由程序校验。

### 面试表达

> 我按任务需要的反馈选择机制：信息充分时分步推理，下一步依赖外部事实时用有预算的 ReAct，有明确检查器时才加反思。

**常见误区：** 把三者讲成互斥框架，或把自我反思当作正确性保证。

### 参考资料

- [Chain-of-Thought Prompting Elicits Reasoning in Large Language Models](https://arxiv.org/abs/2201.11903)（原始论文）— 中间推理步骤改善复杂推理。
- [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629)（原始论文）— 推理轨迹和环境行动交替。
- [Self-Refine: Iterative Refinement with Self-Feedback](https://arxiv.org/abs/2303.17651)（原始论文）— 同一任务内的生成、反馈与修改。
- [Reflexion: Language Agents with Verbal Reinforcement Learning](https://arxiv.org/abs/2303.11366)（原始论文）— 把文本反馈写入情景记忆。

<a id="q2"></a>

## 一面 · 02：Function Calling 完整执行链路

**原题：** Function Calling 完整执行链路是什么？大模型输出 JSON 参数不规范、解析失败怎么处理？

**核心结论：** 模型只提出调用意图；应用负责解析、校验、执行、核验和回传真实结果。

### 从请求到闭环

用户与任务状态 → 按阶段给工具 → 模型调用 → 解析与校验 → 受控执行 → 回传结果 → 完成或继续

记录调用 ID、参数、权限上下文、幂等键、状态版本和工具回执。模型不直接执行写操作。

### 错误按层处理

| 层 | 例子 | 处理 |
| --- | --- | --- |
| 完整性 | 流中断、截断 | 不执行；从同一任务恢复 |
| Schema | 缺字段、类型错 | 回传字段约束，有限修正 |
| 业务 | 退款超额 | 权威服务拒绝，补查事实 |
| 授权 | 越权写入 | 停止或请求授权 |

严格 Schema 仅保证结构；仍要处理拒绝、截断和业务语义错误。

### 面试表达

> 我把 Function Calling 当成受控协议：模型提议、服务端校验和执行、再把真实回执按调用 ID 返回。

**常见误区：** JSON 能解析后直接执行，或用模型补齐订单号、金额等关键事实。

### 参考资料

- [OpenAI Function Calling guide](https://developers.openai.com/api/docs/guides/function-calling)（官方文档）— 工具调用、严格 Schema 和结果回传。
- [OpenAI Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs)（官方文档）— 结构化输出、拒绝与不完整响应。
- [Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)（工程资料）— 重试、结果未知与幂等键。

<a id="q3"></a>

## 一面 · 03：自研编排、Agents SDK 与 LangGraph

**原题：** 项目中为什么选择自研 Agent 编排，而非 OpenAI SDK、LangGraph 框架？讲清选型 Trade-off。

**核心结论：** “自研”与基础 SDK 不冲突。应比较谁负责运行循环、状态恢复、可观测性与业务控制。

### 先纠正比较对象

基础模型 SDK 是 API 客户端；OpenAI Agents SDK 和 LangGraph 才接近编排层。前者提供标准运行、会话与暂停续跑；后者强调显式状态图、检查点和恢复。

| 选择 | 适用 | 代价 |
| --- | --- | --- |
| 薄自研 | 已有鉴权、审计、调度且流程稳定 | 自己维护恢复、预算与追踪 |
| Agents SDK | 需快速获得标准运行能力 | 适配其运行语义 |
| LangGraph | 分支多、长任务、常人工中断 | 图与状态合并成本 |

### 用实验而不是偏好

固定模型、工具和任务集，对比正确终态成功率、P95、成本、恢复时间、调试时间和长期维护责任。若自研重新写了检查点、重试、流协议和 tracing，就要把成本算回去。

### 面试表达

> 我们选择业务范围内的薄层，是因为已有任务、权限和审计能力；代价是状态恢复与可观测性自己承担。

**常见误区：** 只说框架太重却没有数据，或误称 SDK 不能维护状态。

### 参考资料

- [OpenAI Agents SDK](https://developers.openai.com/api/docs/guides/agents/sdk)（官方文档）— Agent 运行、编排与状态能力。
- [OpenAI Agents SDK: Results and state](https://developers.openai.com/api/docs/guides/agents/results)（官方文档）— 续跑、暂停、审批和状态延续。
- [LangGraph Persistence](https://docs.langchain.com/oss/python/langgraph/persistence)（官方文档）— 线程检查点与跨线程 Store。
- [Building effective AI agents](https://www.anthropic.com/engineering/building-effective-agents)（工程资料）— 从简单、可组合的工作流开始。

<a id="q4"></a>

## 一面 · 04：十多个工具如何避免误选

**原题：** 配置十多个业务工具时，如何避免模型选错工具、误调用无关工具？

**核心结论：** 关键是缩小当前候选集合、消除职责重叠，并在执行前做确定性拦截。

### 工具边界要可读

工具表达自然业务动作，而不是镜像底层 API。描述要包含使用时机、输入输出、前置条件、是否改变状态和相邻工具边界。采用一致命名空间，如 `orders.get`、`logistics.track`、`refunds.create`。

### 候选治理与执行拦截

可用工具应是 **业务相关 ∩ 身份可用 ∩ 当前阶段允许 ∩ 服务健康**。身份和已确定订单号由服务端注入。执行器再检查对象归属、授权、业务状态和幂等性，并以相似工具、缺参数、应澄清、无关调用样本评测。

### 面试表达

> 我从工具设计、候选集和执行校验三层控制；模型的选择只是提议，服务端决定是否可执行。

**常见误区：** 永久暴露全部工具，或只看调用成功率。

### 参考资料

- [Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)（工程资料）— 工具职责、命名空间和评测。
- [τ-bench](https://arxiv.org/abs/2406.12045)（研究论文）— 以工具、规则和最终状态评测 Agent。

<a id="q5"></a>

## 一面 · 05：重复执行、死循环与熔断

**原题：** Agent 频繁重复执行、陷入死循环、无效调用怎么拦截熔断？

**核心结论：** 循环治理依赖统一预算、重复检测、进展判断和幂等执行。

### 四组运行护栏

1. **预算：**模型轮数、工具调用、耗时、Token/费用和错误重试。
2. **重复：**记录“工具名+规范化参数+业务状态版本”的动作指纹，检测同状态重放和 A→B→A。
3. **进展：**只有新事实、关键字段或子目标完成才算推进。
4. **熔断：**持续失败依赖暂停；规则/权限拒绝停止分支。

### 重试不应制造副作用

写操作用稳定业务操作 ID。超时代表结果未知，先查询或 reconciliation，不能让模型换一个调用 ID 再发。网络重试做退避与随机抖动，所有层共享预算。

### 面试表达

> 我不只设 max_turns，而是限制调用、时间、费用和重试；每一步要有可观察进展，未知结果先核验。

**常见误区：** 按文本相似度简单判重，或把超时当失败重复写入。

### 参考资料

- [Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)（工程资料）— 重试、结果未知与幂等键。
- [AWS: Throttle requests](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_throttle_requests.html)（工程资料）— 令牌桶、队列缓冲和最大并发。
- [OpenAI Agents SDK: Results and state](https://developers.openai.com/api/docs/guides/agents/results)（官方文档）— 续跑、暂停、审批和状态延续。

<a id="q6"></a>

## 一面 · 06：短期记忆与长期记忆

**原题：** Agent 短期记忆、长期记忆如何划分？分别有哪些落地实现方案？

**核心结论：** 按作用范围和真相来源划分：当前任务状态需强一致，跨会话偏好与经验可检索，动态事实回到权威系统。

### 两条划分维度

| 类别 | 保存 | 实现 |
| --- | --- | --- |
| 短期任务 | 目标、约束、工具结果、待办 | 结构化状态+检查点 |
| 长期事实 | 确认偏好、实体属性 | 带来源/时间/版本的数据库 |
| 长期经验 | 成功案例、失败模式 | 案例库+检索 |
| 程序性 | 审核过的流程与规则 | 版本化规则库 |

### 写入要有证据链

长期记忆带主体、来源、适用范围、记录/生效时间、版本、权限和有效状态。“这单先不要退款”是当前约束，不能升级为偏好；订单、库存、金额是动态事实，记忆只能提供线索。

### 面试表达

> 短期不等于只在内存；我把关键状态做持久检查点，长期记忆只存带来源和时效的信息。

**常见误区：** 把整段聊天塞进向量库，或把模型推测写成长期事实。

### 参考资料

- [LangGraph Persistence](https://docs.langchain.com/oss/python/langgraph/persistence)（官方文档）— 线程检查点与跨线程 Store。
- [LangChain Memory overview](https://docs.langchain.com/oss/python/concepts/memory)（官方文档）— 语义、情景、程序性记忆。
- [LongMemEval](https://arxiv.org/abs/2410.10813)（研究论文）— 长期记忆的提取、更新、时间推理与弃答。

<a id="q7"></a>

## 一面 · 07：窗口打满后的上下文策略

**原题：** 对话上下文溢出、窗口打满时，你是截断、摘要压缩还是持久化存储？场景取舍逻辑是什么？

**核心结论：** 三者不是替代关系：原始事实持久化，关键状态结构化保留，历史压缩或移出，再按需检索。

### 按内容选择机制

| 内容 | 策略 |
| --- | --- |
| 重复闲聊、已处理大结果 | 移出窗口 |
| 任务演进、未决问题 | 高召回摘要 |
| ID、金额、授权、写结果 | 结构化状态 |
| 原始证据与轨迹 | 持久化+按需检索 |

### 预算与恢复

请求前保证“输入+预计输出/推理+余量”在窗口内。摘要保留目标、确认事实、决策、待办和失败原因，并标记覆盖事件。先清理不相关工具原始返回；工具调用和结果不能拆散。大窗口也不等于能稳定利用全部信息。

### 面试表达

> 我不在三者中二选一：系统事实结构化保存，原始证据可追溯，模型窗口只装当前高信号上下文。

**常见误区：** 以为持久化自动省 Token，或把金额和授权只写进文本摘要。

### 参考资料

- [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)（工程资料）— 压缩、结构化笔记与按需加载。
- [Lost in the Middle](https://arxiv.org/abs/2307.03172)（研究论文）— 长上下文中间位置的关键信息可能被忽略。
- [OpenAI Agents SDK: Results and state](https://developers.openai.com/api/docs/guides/agents/results)（官方文档）— 续跑、暂停、审批和状态延续。

<a id="q8"></a>

## 一面 · 08：多轮记忆一致性

**原题：** 多轮对话中如何保证记忆一致性，避免前后回答矛盾、信息丢失？

**核心结论：** 将事件、意图、计划和执行结果分开，建立权威来源与版本控制；模型表述不能成为系统事实。

### 事实有来源，状态有版本

订单状态以订单服务为准；用户偏好以明确表述为准；操作结果以回执或核验为准；模型推断单独标记。采用“事件记录→确定性状态更新→当前状态”，摘要和向量索引只是派生层。

### 防止语义跳跃

```text
用户提出退款
≠ 用户授权具体退款
≠ 系统提交退款申请
≠ 退款处理成功
```

关键更正以版本写入，回答基于最新权威状态、当前约束和检索证据；冲突信息按来源与时间并列。

### 面试表达

> 我把模型说过的话和系统事实分开。关键状态有来源、版本和时间，新的回答读权威状态而不是复述旧文本。

**常见误区：** 把所有矛盾都当错误；它们可能来自不同时间、来源或作用域。

### 参考资料

- [LongMemEval](https://arxiv.org/abs/2410.10813)（研究论文）— 长期记忆的提取、更新、时间推理与弃答。
- [LangGraph Persistence](https://docs.langchain.com/oss/python/langgraph/persistence)（官方文档）— 线程检查点与跨线程 Store。
- [LangChain Memory overview](https://docs.langchain.com/oss/python/concepts/memory)（官方文档）— 语义、情景、程序性记忆。

<a id="q9"></a>

## 一面 · 09：Agent 解决的业务痛点

**原题：** 你的 Agent 项目核心解决淘宝什么业务痛点？人工流程和 Agent 自动化流程差异是什么？

**核心结论：** 先说具体角色、任务和原流程瓶颈，再界定 Agent 接管与规则保留的部分，最后用终态和对照指标证明价值。

### 假设案例：商家售后助手

**以下为机制说明，不代表淘宝实际系统。**客服面对“没收到货”需理解口语、定位订单、切换订单/物流/售后系统、查规则并给出下一步。Agent 适合理解、消歧、动态查询和解释；资格、金额、权限与状态变更由确定性服务控制。

### 把自动化落到终态

流程是“请求→事实收集→规则判断→有授权的执行→终态核验→异常转人工”。指标包括正确完成率、一次解决率、人工工时、转人工原因、P95、违规率和错误补救成本；不能只统计“系统回复了”。

### 面试表达

> 我会把问题定义为某角色在某任务上的跨系统处理成本和一致性。模型只在理解和动态取数环节决策。

**常见误区：** 编造上线数据，或把回复发送成功当成任务完成。

### 参考资料

- [τ-bench](https://arxiv.org/abs/2406.12045)（研究论文）— 以工具、规则和最终状态评测 Agent。
- [Building effective AI agents](https://www.anthropic.com/engineering/building-effective-agents)（工程资料）— 从简单、可组合的工作流开始。

<a id="q10"></a>

## 一面 · 10：为什么用 Agent，而非批处理或规则脚本

**原题：** 为什么用 Agent 自动化方案，而非传统接口批量处理、固定规则脚本？

**核心结论：** Agent 适合开放表达、信息不全、路径依赖工具反馈的长尾任务；高确定性环节应继续使用规则、批处理和工作流。

### 按不确定性选择方案

| 任务特征 | 优先方案 |
| --- | --- |
| 输入结构化、步骤稳定、规模大 | 批处理/规则脚本 |
| 路径固定、状态可枚举 | 工作流/状态机 |
| 表达多样、需补问与动态取数 | 受约束 Agent |
| 高风险操作 | Agent 辅助+审批 |

### 推荐混合架构

规则负责资格、权限和写操作；批处理负责对账、报表和批量通知；Agent 将自然语言转结构化意图，选择下一步查询并组织解释。把不确定性留给模型，把确定性留给程序。

### 面试表达

> 不是为了更智能而上 Agent。只有自然语言、缺失信息和动态路径是主要成本时才需要它。

**常见误区：** 把规则脚本当成落后方案，或让 Agent 重做一个稳定批处理。

### 参考资料

- [Building effective AI agents](https://www.anthropic.com/engineering/building-effective-agents)（工程资料）— 从简单、可组合的工作流开始。
- [τ-bench](https://arxiv.org/abs/2406.12045)（研究论文）— 以工具、规则和最终状态评测 Agent。

<a id="q11"></a>

## 一面 · 11：上线后指标怎么回答

**原题：** 项目上线后，任务完成率、工具调用准确率、人工替代率、响应耗时优化具体数据？

**核心结论：** 没有真实数据时不要报数字。先定义严格口径、基线和分层样本，再用离线、影子、灰度得出可审计结论。

### 先把指标口径写清

| 指标 | 口径 |
| --- | --- |
| 完成率 | 正确业务终态/有效任务，计入失败与转人工 |
| 工具准确率 | 工具与参数均正确，另报无关/漏调用 |
| 人工替代率 | 无人工且正确完成/可自动化任务 |
| 耗时 | 首响应和终态的 P50/P95，拆排队/模型/工具 |

### 可信取数路径

先标注集验证意图、工具和终态，再影子对照人工结果，最后灰度 A/B。按复杂度、风险、渠道和失败原因切片；总成本含 Token、工具、人工审核和异常补救。

**可填写模板**

在【时间窗】内，对【范围】的【N】个有效任务，与【基线】相比，正确终态完成率从【A】到【B】；P95 从【A】到【B】；人工介入从【A】到【B】。

### 面试表达

> 我先说明口径、基线、样本和终态校验。数据不全时明确是离线、影子还是灰度阶段。

**常见误区：** 用调用成功代替任务成功，或只展示最容易自动化的样本。

### 参考资料

- [τ-bench](https://arxiv.org/abs/2406.12045)（研究论文）— 以工具、规则和最终状态评测 Agent。
- [Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)（工程资料）— 工具职责、命名空间和评测。

<a id="q12"></a>

## 一面 · 12：最棘手 Bad Case 的定位与迭代

**原题：** 线上遇到最棘手的 Agent BadCase 是什么？如何定位根因、迭代优化？

**核心结论：** 将“模型答错”拆成输入、检索、工具、状态、策略、执行与评测的可修复环节。

### 假设案例：超时退款重复发起

**假设场景：**创建退款超时，模型理解为失败而重发，造成重复申请风险。根因不是笼统幻觉，而是结果处于未知状态，执行器缺少稳定操作 ID、查询核验与幂等保护。

修复：超时进入 `UNKNOWN`，先查结果；同一意图复用幂等键；trace 显示状态机转移。

### 建立可定位复盘链

记录输入/模型/提示版本、候选工具、参数校验、权限决策、工具回执、状态版本、重试、终态和人工标签。按意图、检索、工具、参数、规则、依赖、恢复或澄清问题聚合。修复轨迹进入回归集与保留集。

### 面试表达

> 我讲一个有用户影响、根因证据、修复控制点和回归验证的 Bad Case，而不只说改了 Prompt。

**常见误区：** 只优化提示词，没有定位工具契约或状态机问题。

### 参考资料

- [Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)（工程资料）— 重试、结果未知与幂等键。
- [Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)（工程资料）— 工具职责、命名空间和评测。
- [OpenAI Agents SDK: Results and state](https://developers.openai.com/api/docs/guides/agents/results)（官方文档）— 续跑、暂停、审批和状态延续。

<a id="q13"></a>

## 一面 · 13：模糊需求的拆解与补全

**原题：** 如果用户需求模糊、指令不明确，你的 Agent 如何自主拆解任务、补全信息？

**核心结论：** 先判断缺失信息是否会改变动作或风险；能从权威上下文推得就查，不能安全推断的最小歧义才澄清。

### 从目标到计划

把请求解析为目标、对象、约束、时间范围、成功标准和风险等级。会话、身份、当前订单和只读查询能补齐的先获取；会改变写操作、金额、归属或不可逆结果的未知信息必须提问。

抽取槽位 → 判断缺失影响 → 低风险查询 → 带前置条件的计划 → 澄清或执行

### 只问最小必要问题

若已有一个选中订单，先查事实；若有多个候选，给出可区分选项。退款在确认对象、资格、金额/原因和授权前不做写操作。计划需包含输入、前置条件、工具和成功判据。

### 面试表达

> 自主是主动收集可验证信息，不是擅自假设；只在会改变结果的最小歧义处打断用户。

**常见误区：** 一开始追问一长串信息，或把模糊需求猜成高风险动作。

### 参考资料

- [Ask-before-Plan](https://arxiv.org/abs/2406.12639)（研究论文）— 预测澄清需求、收集信息并规划。
- [OpenAI Function Calling guide](https://developers.openai.com/api/docs/guides/function-calling)（官方文档）— 工具调用、严格 Schema 和结果回传。
- [τ-bench](https://arxiv.org/abs/2406.12045)（研究论文）— 以工具、规则和最终状态评测 Agent。

<a id="q14"></a>

## 二面 · 01：多 Agent 的协作模式

**原题：** 多 Agent 常见协作模式有哪些？分工模式、监督模式、协商模式分别适配什么电商场景？

**核心结论：** 多 Agent 适合可独立、可验收的子任务；短而强依赖的步骤应由单一主控按状态机推进。

### 三种模式

| 模式 | 结构 | 假设电商场景 |
| --- | --- | --- |
| 分工/路由 | 主控委派专长 Agent，再汇总 | 商品、订单、物流、售后各自检索 |
| 监督/编排 | 主管检查里程碑、决定下一步 | 复杂售后：查单→判责→审批→执行 |
| 协商/评审 | 候选方案互评，外部规则裁决 | 营销文案、搭配方案比较 |

### 选择原则

每个子任务有明确输入、输出、时限和验收条件。并行适合独立读操作；退款、库存等共享资源由数据库锁、版本号或事务协调，不能依赖 Agent 用语言“商量好”。

### 面试表达

> 只有独立性高、专业上下文不同、并行缩短关键路径且结果可验收时才拆分。

**常见误区：** 让多个 Agent 对同一订单同时做写决策。

### 参考资料

- [OpenAI Managed Agents: Multi-agent](https://developers.openai.com/api/docs/guides/agents-api/multi-agent)（官方文档）— 子 Agent 的独立上下文、并发与委派边界。
- [MultiAgentBench](https://arxiv.org/abs/2503.01935)（研究论文）— 多 Agent 拓扑、协作质量与里程碑评测。
- [Building effective AI agents](https://www.anthropic.com/engineering/building-effective-agents)（工程资料）— 从简单、可组合的工作流开始。

<a id="q15"></a>

## 二面 · 02：子 Agent 的上下文与状态同步

**原题：** 子 Agent 之间如何做上下文传递、状态同步？如何避免信息错乱、任务冲突？

**核心结论：** 上下文传递应是显式、最小、版本化的任务契约；共享状态由权威存储协调。

### 任务契约

```text
{ task_id, parent_task_id, objective, input_refs,
  allowed_tools, read_scope, write_scope, deadline,
  expected_output_schema, state_version }
```

子 Agent 接收最小事实和引用，返回结构化结论、证据、置信度、未决问题和建议状态变更。不要广播全部历史。

### 同步与冲突

状态机事件记录开始、租约、进度、完成、失败和取消。读可并行；写通过资源锁、乐观版本或单写者队列。合并器只接受 Schema 正确且状态版本仍有效的结果；迟到结果不能覆盖新状态。

### 面试表达

> 每个子 Agent 是有任务契约的 worker，不是共享聊天群。上下文最小化、状态版本化、写入由协调器统一提交。

**常见误区：** 把完整历史复制给所有子 Agent，或让它们直接修改同一可变状态。

### 参考资料

- [OpenAI Managed Agents: Multi-agent](https://developers.openai.com/api/docs/guides/agents-api/multi-agent)（官方文档）— 子 Agent 的独立上下文、并发与委派边界。
- [LangGraph Persistence](https://docs.langchain.com/oss/python/langgraph/persistence)（官方文档）— 线程检查点与跨线程 Store。
- [OpenAI Agents SDK: Results and state](https://developers.openai.com/api/docs/guides/agents/results)（官方文档）— 续跑、暂停、审批和状态延续。

<a id="q16"></a>

## 二面 · 03：子 Agent 失败后的整体策略

**原题：** 多 Agent 协同任务中，某一个子 Agent 执行失败，整体任务如何兜底、重试、降级？

**核心结论：** 先判断失败节点是关键、可选还是可替代，再按错误类型做有限重试、替代和降级。

### 错误分类决定策略

| 失败 | 策略 |
| --- | --- |
| 暂态依赖/限流 | 幂等、退避、有限重试 |
| 参数/工具契约 | 精确错误，主控修正或改路由 |
| 关键证据缺失 | 替代数据源或转人工 |
| 可选推荐失败 | 跳过增强，完成核心闭环 |
| 写结果未知 | 先核验，禁止重发 |

### 主控只接收可验证结果

协调器维护依赖图：关键节点失败暂停下游，独立节点可继续。补偿应是业务定义动作。最终说明已完成、已降级、证据和需用户决定的部分。

### 面试表达

> 失败策略由任务重要性和错误类别驱动；关键写操作未知先核验，可选能力失败则优雅降级。

**常见误区：** 一个子 Agent 出错就让所有 Agent 全量重跑。

### 参考资料

- [Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)（工程资料）— 重试、结果未知与幂等键。
- [OpenAI Agents SDK: Results and state](https://developers.openai.com/api/docs/guides/agents/results)（官方文档）— 续跑、暂停、审批和状态延续。
- [OpenAI Managed Agents: Multi-agent](https://developers.openai.com/api/docs/guides/agents-api/multi-agent)（官方文档）— 子 Agent 的独立上下文、并发与委派边界。

<a id="q17"></a>

## 二面 · 04：海量批量任务的分片与调度

**原题：** 海量批量任务下，多 Agent 如何做任务分片、并发调度、避免资源抢占？

**核心结论：** 分片按业务隔离、数据局部性和幂等边界设计；队列、配额和反馈控制才是并发治理主体。

### 分片与调度模型

以租户/商家、订单范围、时间窗或哈希键分片，保证同一实体落在稳定分区。任务带任务 ID、分片键、优先级、截止时间、尝试次数、幂等键和状态版本。读可扇出；同一订单写入按键串行。

### 保护全局资源

为每租户、每工具、每模型和全局设置并发配额；worker 用租约、可见性超时和死信队列处理宕机与毒任务。限制队列长度、过期与取消策略，防止已放弃的旧任务占资源。按队列年龄、错误、延迟和成本反馈调节。

### 面试表达

> 调度是分布式系统问题：分片确定顺序与幂等边界，队列与配额控制并发，指标驱动限流和扩容。

**常见误区：** 只增加 worker，忽略模型、工具配额和热点租户。

### 参考资料

- [AWS: Throttle requests](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_throttle_requests.html)（工程资料）— 令牌桶、队列缓冲和最大并发。
- [Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)（工程资料）— 重试、结果未知与幂等键。
- [OpenAI Managed Agents: Multi-agent](https://developers.openai.com/api/docs/guides/agents-api/multi-agent)（官方文档）— 子 Agent 的独立上下文、并发与委派边界。

<a id="q18"></a>

## 二面 · 05：导购 Agent 的模糊与口语表达

**原题：** 智能导购 Agent 如何处理用户模糊提问、缺主语、口语化歧义问题？

**核心结论：** 把话语理解成候选意图和槽位，而不是立刻猜答案；利用上下文消歧，对会影响交易的歧义做低打扰澄清。

### 解析、消歧、再推荐

“这个有小一点的吗？”依赖当前商品、尺寸体系和用户是在问库存还是版型。先从商品卡、最近浏览、购物车、已选规格和会话解析指代；仍有多个候选时给出可辨识项或最小问题。检索先召回，后用类目、价格、尺码、库存和配送地硬过滤。

### 何时不能猜

“便宜点”“适合我”可主动问预算、用途或偏好，并说明默认假设。地址、订单、支付、优惠资格等信息不能推测为事实；要查询权威系统或明确询问。推荐解释不能覆盖库存和价格等实时限制。

### 面试表达

> 我先利用可验证上下文解决指代，再对会改变商品、价格或交易结果的歧义做最小澄清。

**常见误区：** 把歧义强行归到一个商品，或为少提问忽略关键槽位。

### 参考资料

- [Ask-before-Plan](https://arxiv.org/abs/2406.12639)（研究论文）— 预测澄清需求、收集信息并规划。
- [Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)（工程资料）— 工具职责、命名空间和评测。

<a id="q19"></a>

## 二面 · 06：售后多工具任务如何闭环

**原题：** 售后 Agent 对接订单、物流、退款多工具，如何保证多步骤任务闭环、不遗漏流程？

**核心结论：** 用显式业务状态机和验收清单驱动执行；每阶段有前置条件、权威数据源、可观察终态和失败分支。

### 用状态机代替自由叙事

```text
识别诉求→定位订单→查询订单/物流事实
→判断资格与方案→确认授权→创建售后
→核验终态→通知/转人工
```

每步记录状态、输入证据和输出。物流查询不能替代资格判断；创建退款后仍要以回执或查询确认申请存在。缺订单、物流异常、资格不符、撤回和依赖超时都有分支。

### 事务与人工接管

跨服务不假设全局事务。写操作使用幂等键、操作日志和 reconciliation；补偿只能是业务定义动作。转人工时交接用户诉求、已查事实、规则结论、已执行操作、状态与失败原因。

### 面试表达

> 闭环不是 Agent 说“处理好了”，而是关键业务终态由权威服务确认。

**常见误区：** 工具顺序写死却不检查前置条件，或创建售后后不核验终态。

### 参考资料

- [Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)（工程资料）— 重试、结果未知与幂等键。
- [τ-bench](https://arxiv.org/abs/2406.12045)（研究论文）— 以工具、规则和最终状态评测 Agent。
- [OpenAI Function Calling guide](https://developers.openai.com/api/docs/guides/function-calling)（官方文档）— 工具调用、严格 Schema 和结果回传。

<a id="q20"></a>

## 二面 · 07：大促峰值时的堆积与调度

**原题：** 大促高峰期用户咨询量暴增，Agent 批量任务堆积、卡顿如何优化调度？

**核心结论：** 先保护核心交互，再用优先级队列、限流、最大并发、缓存和降级管理需求；无限排队只会制造过期服务。

### 分级处理

| 优先级 | 例子 | 策略 |
| --- | --- | --- |
| P0 | 支付/订单风险、等待中的用户 | 保留并发与低延迟路径 |
| P1 | 普通实时咨询 | 短队列、超时、缓存、快模型 |
| P2 | 报表、摘要、回访 | 异步、错峰、可暂停 |

按租户与用户设置公平配额，入口、模型和下游工具分别限流。

### 降级要可解释

缓存不常变化的规则与静态商品资料；订单、库存仍查权威源。拥塞时减少候选工具、缩短检索、使用快模型或规则回答；无法在 SLA 内完成的任务返回明确状态。监控队列年龄、P95、依赖错误、放弃率、成本和降级比例，预先准备紧急开关。

### 面试表达

> 第一原则是保护正确且时效敏感的闭环，不是尽量接住所有请求。

**常见误区：** 无限队列、无限重试，或用缓存回答应实时核验的库存。

### 参考资料

- [AWS: Throttle requests](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_throttle_requests.html)（工程资料）— 令牌桶、队列缓冲和最大并发。
- [Building effective AI agents](https://www.anthropic.com/engineering/building-effective-agents)（工程资料）— 从简单、可组合的工作流开始。

<a id="q21"></a>

## 二面 · 08：实时商品变化与过期信息

**原题：** 商品信息实时更新，如何避免 Agent 调用过期工具、输出过时业务信息？

**核心结论：** 工具和知识都需要版本、TTL、权威来源和状态校验；旧上下文只可作线索，实时决策前应读取最新事实。

### 区分静态知识和动态事实

商品介绍与尺码说明可以走版本化知识库；价格、库存、促销、配送承诺、售后资格必须走实时或明确 TTL 的权威服务。工具注册表也带版本、能力、环境、权限、健康与弃用时间；服务端按运行状态筛选工具。

### 让输出带时间语义

工具返回 `as_of`、版本/ETag、来源和 TTL。写操作携带读取状态版本，服务端 compare-and-set；版本变化就重新评估。缓存按类型失效，事件可主动刷新索引。无法刷新时明确降级，不称“实时”。

### 面试表达

> 我把工具可用性和业务事实时效都看成状态问题：动态决策前读取权威源，回答和写操作都带时间或版本。

**常见误区：** 把 RAG 命中当作实时库存和价格，或永久加载旧工具描述。

### 参考资料

- [Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)（工程资料）— 工具职责、命名空间和评测。
- [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)（工程资料）— 压缩、结构化笔记与按需加载。
- [OpenAI Function Calling guide](https://developers.openai.com/api/docs/guides/function-calling)（官方文档）— 工具调用、严格 Schema 和结果回传。

<a id="q22"></a>

## 二面 · 09：计划失误时的人和规则兜底

**原题：** Agent 自主规划出错、任务拆解不合理，如何做人工兜底和规则干预？

**核心结论：** 计划是可审查提议，不是授权。风险策略决定自动执行、强制审批、立即中止和人工接管的边界。

### 分层控制

| 风险 | 控制 | 例子 |
| --- | --- | --- |
| 低 | 自动执行+抽检 | 只读查询、解释 |
| 中 | 计划/参数校验+用户确认 | 生成售后草稿 |
| 高 | 规则或人工批准 | 退款、改价、改地址 |
| 禁止 | 策略引擎拒绝 | 越权、敏感数据导出 |

### 让人工接得住

当计划违反依赖、预算、权限或风险规则，或连续无进展时，停止执行并生成交接包：目标、确认事实、计划与轨迹、已执行副作用、失败原因、备选方案和最小待决问题。人工批准/修改写回任务事件。计划质量以预置条件覆盖、无效步骤、风险匹配、终态成功与人工否决率评估。

### 面试表达

> 我不让模型决定自己的权限。计划必须穿过执行器、策略引擎和必要的人审；异常时保留可恢复状态和最小可验证交接。

**常见误区：** 失败时转人工却不暂停副作用、不保留上下文，也没有可审计审批。

### 参考资料

- [OpenAI Agents SDK: Results and state](https://developers.openai.com/api/docs/guides/agents/results)（官方文档）— 续跑、暂停、审批和状态延续。
- [OpenAI Managed Agents: Multi-agent](https://developers.openai.com/api/docs/guides/agents-api/multi-agent)（官方文档）— 子 Agent 的独立上下文、并发与委派边界。
- [τ-bench](https://arxiv.org/abs/2406.12045)（研究论文）— 以工具、规则和最终状态评测 Agent。

## 完整参考资料

1. [ReAct: Synergizing Reasoning and Acting in Language Models](https://arxiv.org/abs/2210.03629)（原始论文）— 推理轨迹和环境行动交替。
2. [Chain-of-Thought Prompting Elicits Reasoning in Large Language Models](https://arxiv.org/abs/2201.11903)（原始论文）— 中间推理步骤改善复杂推理。
3. [Reflexion: Language Agents with Verbal Reinforcement Learning](https://arxiv.org/abs/2303.11366)（原始论文）— 把文本反馈写入情景记忆。
4. [Self-Refine: Iterative Refinement with Self-Feedback](https://arxiv.org/abs/2303.17651)（原始论文）— 同一任务内的生成、反馈与修改。
5. [OpenAI Function Calling guide](https://developers.openai.com/api/docs/guides/function-calling)（官方文档）— 工具调用、严格 Schema 和结果回传。
6. [OpenAI Structured Outputs guide](https://developers.openai.com/api/docs/guides/structured-outputs)（官方文档）— 结构化输出、拒绝与不完整响应。
7. [OpenAI Agents SDK](https://developers.openai.com/api/docs/guides/agents/sdk)（官方文档）— Agent 运行、编排与状态能力。
8. [OpenAI Agents SDK: Results and state](https://developers.openai.com/api/docs/guides/agents/results)（官方文档）— 续跑、暂停、审批和状态延续。
9. [OpenAI Managed Agents: Multi-agent](https://developers.openai.com/api/docs/guides/agents-api/multi-agent)（官方文档）— 子 Agent 的独立上下文、并发与委派边界。
10. [LangGraph Persistence](https://docs.langchain.com/oss/python/langgraph/persistence)（官方文档）— 线程检查点与跨线程 Store。
11. [LangChain Memory overview](https://docs.langchain.com/oss/python/concepts/memory)（官方文档）— 语义、情景、程序性记忆。
12. [Effective context engineering for AI agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents)（工程资料）— 压缩、结构化笔记与按需加载。
13. [Writing effective tools for AI agents](https://www.anthropic.com/engineering/writing-tools-for-agents)（工程资料）— 工具职责、命名空间和评测。
14. [Building effective AI agents](https://www.anthropic.com/engineering/building-effective-agents)（工程资料）— 从简单、可组合的工作流开始。
15. [Making retries safe with idempotent APIs](https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/)（工程资料）— 重试、结果未知与幂等键。
16. [AWS: Throttle requests](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_throttle_requests.html)（工程资料）— 令牌桶、队列缓冲和最大并发。
17. [LongMemEval](https://arxiv.org/abs/2410.10813)（研究论文）— 长期记忆的提取、更新、时间推理与弃答。
18. [Lost in the Middle](https://arxiv.org/abs/2307.03172)（研究论文）— 长上下文中间位置的关键信息可能被忽略。
19. [τ-bench](https://arxiv.org/abs/2406.12045)（研究论文）— 以工具、规则和最终状态评测 Agent。
20. [Ask-before-Plan](https://arxiv.org/abs/2406.12639)（研究论文）— 预测澄清需求、收集信息并规划。
21. [MultiAgentBench](https://arxiv.org/abs/2503.01935)（研究论文）— 多 Agent 拓扑、协作质量与里程碑评测。

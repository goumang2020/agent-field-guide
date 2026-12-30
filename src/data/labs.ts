import type { LabId, LabMeta } from '../types/guide';

export const LABS: LabMeta[] = [
  {
    id: 'reasoning',
    shortTitle: '推理范式步进器',
    title: 'CoT、ReAct 与自我反思步进器',
    summary: '逐步回放纯推理、工具交替、外部检查器反思与无证据空反思的差异。',
    questionIds: ['q1'],
  },
  {
    id: 'function-calling',
    shortTitle: 'FC 护栏与工具筛选',
    title: 'Function Calling 四层拦截与工具候选集过滤器',
    summary: '注入截断、Schema、业务超额和越权写入故障，实时观察四维交集工具收敛。',
    questionIds: ['q2', 'q4'],
  },
  {
    id: 'circuit-breaker',
    shortTitle: '循环熔断与幂等',
    title: '动作指纹判重、循环预算与超时 UNKNOWN 核验器',
    summary: '对比 A→B→A 死循环拦截，以及创建退款超时后先核验与直接重发的后果。',
    questionIds: ['q5', 'q12'],
  },
  {
    id: 'context-memory',
    shortTitle: '上下文与记忆守卫',
    title: '上下文窗口预算条与多轮语义跳跃守卫',
    summary: '实时计算分段 Token 占用与中间丢失风险，逐阶段隔离模型表述与权威状态。',
    questionIds: ['q6', 'q7', 'q8'],
  },
  {
    id: 'architecture-decision',
    shortTitle: '架构与选型诊断',
    title: '混合架构路线与编排层选型诊断器',
    summary: '调节输入开放性、路径动态性、风险等级与基建成熟度，生成可辩护的选型结论。',
    questionIds: ['q3', 'q10'],
  },
  {
    id: 'multi-agent',
    shortTitle: '多 Agent 拓扑仿真',
    title: '多 Agent 协作拓扑、任务契约与故障降级',
    summary: '切换分工、监督与协商拓扑，审查最小化契约 JSON 并注入限流、契约错和迟到写入。',
    questionIds: ['q14', 'q15', 'q16'],
  },
  {
    id: 'peak-schedule-cas',
    shortTitle: '削峰调度与 CAS',
    title: '大促优先级削峰调度与商品时效 CAS 仿真',
    summary: '模拟 1x 至 10x 流量冲击下的 SLA 与降级比例，对比旧缓存脏写与版本冲突重读。',
    questionIds: ['q17', 'q20', 'q21'],
  },
  {
    id: 'state-machine-handoff',
    shortTitle: '状态机与人工交接',
    title: '售后闭环状态机与人工交接台',
    summary: '从模糊口语推演槽位澄清、风险分级、副作用冻结与可审计的人工批准写回。',
    questionIds: ['q13', 'q18', 'q19', 'q22'],
  },
];

export const LAB_BY_ID: Record<LabId, LabMeta> = LABS.reduce(
  (acc, lab) => {
    acc[lab.id] = lab;
    return acc;
  },
  {} as Record<LabId, LabMeta>,
);

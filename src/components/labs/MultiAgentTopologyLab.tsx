import { useState } from 'react';
import { LabFrame } from '../LabFrame';
import type { RouteView } from '../../types/guide';

type Topology = 'routing' | 'supervisor' | 'debate';
type FaultType = 'none' | 'throttle' | 'schema' | 'optional_rec' | 'write_unknown' | 'stale_version';
type NodeId = 'orders' | 'logistics' | 'recommend' | 'refund';

const CONTRACTS: Record<NodeId, { label: string; json: string }> = {
  orders: {
    label: '订单子 Agent',
    json: `{
  "task_id": "t_ord_101",
  "parent_task_id": "t_root_88",
  "objective": "定位订单 #8841 当前状态与实付金额",
  "input_refs": ["order_id:8841"],
  "allowed_tools": ["orders.get"],
  "read_scope": ["order_summary"],
  "write_scope": [],
  "deadline": "2026-12-30T13:00:05Z",
  "expected_output_schema": "OrderFactV1",
  "state_version": 3
}`,
  },
  logistics: {
    label: '物流子 Agent',
    json: `{
  "task_id": "t_log_102",
  "parent_task_id": "t_root_88",
  "objective": "核验最新干线节点与超时时长",
  "input_refs": ["tracking_id:SF901"],
  "allowed_tools": ["logistics.track"],
  "read_scope": ["tracking_events"],
  "write_scope": [],
  "deadline": "2026-12-30T13:00:06Z",
  "expected_output_schema": "LogisticsFactV1",
  "state_version": 3
}`,
  },
  recommend: {
    label: '推荐增强 Agent（可选）',
    json: `{
  "task_id": "t_rec_103",
  "parent_task_id": "t_root_88",
  "objective": "补充同价位可立即发货替代款",
  "input_refs": ["sku:S_402"],
  "allowed_tools": ["catalog.search"],
  "read_scope": ["public_catalog"],
  "write_scope": [],
  "deadline": "2026-12-30T13:00:04Z",
  "expected_output_schema": "CandidateListV1",
  "state_version": 3
}`,
  },
  refund: {
    label: '退款执行 Agent（关键写入）',
    json: `{
  "task_id": "t_ref_104",
  "parent_task_id": "t_root_88",
  "objective": "凭审批凭据执行单次退款并回查终态",
  "input_refs": ["order_id:8841", "approval:AP_19"],
  "allowed_tools": ["refunds.create", "refunds.get"],
  "read_scope": ["order_summary", "refund_ledger"],
  "write_scope": ["refunds:8841"],
  "deadline": "2026-12-30T13:00:10Z",
  "expected_output_schema": "RefundReceiptV1",
  "state_version": 4
}`,
  },
};

const FAULT_POLICIES: Record<
  FaultType,
  { label: string; affected: NodeId | null; tone: 'ok' | 'warn' | 'err'; action: string }
> = {
  none: {
    label: '无故障',
    affected: null,
    tone: 'ok',
    action: '各子 Agent 按最小任务契约运行，协调器校验 Schema 与 state_version 后合并结果。',
  },
  throttle: {
    label: '暂态限流',
    affected: 'logistics',
    tone: 'warn',
    action: 'logistics 命中 429：执行指数退避 + 随机抖动有限重试（共享全局预算），其余独立节点继续执行。',
  },
  schema: {
    label: '参数契约错',
    affected: 'orders',
    tone: 'warn',
    action: 'orders 输出缺字段：主控拒绝合并并回传精确字段错误，要求单次修正；仍失败则改路由或转人工。',
  },
  optional_rec: {
    label: '可选推荐失败',
    affected: 'recommend',
    tone: 'ok',
    action: 'recommend 属于可选增强节点：直接跳过替代款推荐，保留核心售后核查闭环并向用户标注已降级。',
  },
  write_unknown: {
    label: '关键写超时 UNKNOWN',
    affected: 'refund',
    tone: 'err',
    action: 'refunds.create 超时：暂停下游通知，严禁重发；立即调用 refunds.get 核验权威状态，必要时转人工。',
  },
  stale_version: {
    label: '迟到旧版本返回',
    affected: 'orders',
    tone: 'err',
    action: '子任务携带 state_version=2 迟到返回，而当前权威版本已推进至 v4：合并器直接拒收（staleness reject），防止旧结果覆盖新状态。',
  },
};

export function MultiAgentTopologyLab({
  embedded,
  onNavigate,
}: {
  embedded?: boolean;
  onNavigate?: (route: RouteView) => void;
}) {
  const [topology, setTopology] = useState<Topology>('supervisor');
  const [selectedNode, setSelectedNode] = useState<NodeId>('refund');
  const [fault, setFault] = useState<FaultType>('stale_version');

  const policy = FAULT_POLICIES[fault];

  const coordLabel =
    topology === 'routing'
      ? '主控路由器'
      : topology === 'supervisor'
        ? '主管协调器（单写者）'
        : '外部规则裁决器';

  const nodeColor = (id: NodeId) => {
    if (policy.affected === id) return 'var(--state-err)';
    if (selectedNode === id) return 'var(--accent)';
    return 'var(--border-strong)';
  };

  return (
    <LabFrame
      labId="multi-agent"
      title="多 Agent 协作拓扑、任务契约与故障降级"
      description="切换协作模式（Q14），点击节点查看最小化任务契约 JSON（Q15），注入故障观察差异化兜底（Q16）。"
      embedded={embedded}
      onNavigate={onNavigate}
    >
      <div className="segmented" role="group" aria-label="选择协作拓扑">
        <button type="button" aria-pressed={topology === 'routing'} onClick={() => setTopology('routing')}>
          分工 / 路由
        </button>
        <button type="button" aria-pressed={topology === 'supervisor'} onClick={() => setTopology('supervisor')}>
          监督 / 编排
        </button>
        <button type="button" aria-pressed={topology === 'debate'} onClick={() => setTopology('debate')}>
          协商 / 评审
        </button>
      </div>

      <div className="topo-wrap">
        <svg className="topo-svg" viewBox="0 0 680 210" role="img" aria-label="多 Agent 协作拓扑图">
          <defs>
            <marker id="topoArrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="var(--ink-muted)" />
            </marker>
          </defs>

          {topology === 'routing' && (
            <>
              <line x1="340" y1="54" x2="95" y2="128" stroke="var(--border-strong)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
              <line x1="340" y1="54" x2="260" y2="128" stroke="var(--border-strong)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
              <line x1="340" y1="54" x2="425" y2="128" stroke="var(--border-strong)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
              <line x1="340" y1="54" x2="585" y2="128" stroke="var(--border-strong)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
            </>
          )}

          {topology === 'supervisor' && (
            <>
              <line x1="340" y1="54" x2="95" y2="128" stroke="var(--accent)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
              <line x1="165" y1="158" x2="195" y2="158" stroke="var(--ink-muted)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
              <line x1="330" y1="158" x2="360" y2="158" stroke="var(--ink-muted)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
              <line x1="490" y1="158" x2="520" y2="158" stroke="var(--ink-muted)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
              <line x1="585" y1="128" x2="370" y2="54" stroke="var(--border-strong)" strokeDasharray="4 4" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
            </>
          )}

          {topology === 'debate' && (
            <>
              <line x1="165" y1="148" x2="355" y2="148" stroke="var(--accent)" strokeWidth="1.5" strokeDasharray="3 3" />
              <line x1="260" y1="128" x2="320" y2="56" stroke="var(--ink-muted)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
              <line x1="425" y1="128" x2="360" y2="56" stroke="var(--ink-muted)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
              <line x1="395" y1="36" x2="585" y2="128" stroke="var(--state-warn)" strokeWidth="1.5" markerEnd="url(#topoArrow)" />
            </>
          )}

          <g>
            <rect
              x="245"
              y="14"
              width="190"
              height="40"
              rx="6"
              fill="var(--accent-soft)"
              stroke="var(--accent)"
              strokeWidth="1.5"
            />
            <text x="340" y="39" textAnchor="middle" fill="var(--ink-primary)" fontSize="13" fontWeight="650">
              {coordLabel}
            </text>
          </g>

          {(
            [
              { id: 'orders', x: 25, label: '订单查询' },
              { id: 'logistics', x: 195, label: '物流核验' },
              { id: 'recommend', x: 360, label: '推荐增强' },
              { id: 'refund', x: 520, label: '退款执行' },
            ] as const
          ).map((node) => (
            <g
              key={node.id}
              className="topo-node"
              onClick={() => setSelectedNode(node.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedNode(node.id);
                }
              }}
            >
              <rect
                x={node.x}
                y="130"
                width="135"
                height="56"
                rx="6"
                fill="var(--bg-surface)"
                stroke={nodeColor(node.id)}
                strokeWidth={selectedNode === node.id || policy.affected === node.id ? '2.2' : '1.4'}
              />
              <text
                x={node.x + 67}
                y="155"
                textAnchor="middle"
                fill="var(--ink-primary)"
                fontSize="13"
                fontWeight="600"
              >
                {node.label}
              </text>
              <text
                x={node.x + 67}
                y="174"
                textAnchor="middle"
                fill={policy.affected === node.id ? 'var(--state-err)' : 'var(--ink-muted)'}
                fontSize="11"
              >
                {policy.affected === node.id ? '故障注入中' : node.id === 'refund' ? '写入需锁定' : '只读可并行'}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="topo-mobile" aria-label="多 Agent 协作节点选择">
        <div className="topo-mobile-coord">{coordLabel}</div>
        <div className="topo-mobile-grid">
          {(
            [
              { id: 'orders', label: '订单查询' },
              { id: 'logistics', label: '物流核验' },
              { id: 'recommend', label: '推荐增强' },
              { id: 'refund', label: '退款执行' },
            ] as const
          ).map((node) => {
            const isFault = policy.affected === node.id;
            const isSelected = selectedNode === node.id;
            return (
              <button
                key={node.id}
                type="button"
                className={`topo-mobile-node ${isFault ? 'fault' : isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedNode(node.id)}
              >
                <strong>{node.label}</strong>
                <span style={{ color: isFault ? 'var(--state-err)' : 'var(--ink-muted)' }}>
                  {isFault ? '故障注入中' : node.id === 'refund' ? '写入需锁定' : '只读可并行'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="lab-controls">
        <span className="lab-panel-title">注入子 Agent 故障</span>
        <select
          className="lab-select"
          aria-label="选择注入故障"
          value={fault}
          onChange={(e) => setFault(e.target.value as FaultType)}
        >
          {(Object.keys(FAULT_POLICIES) as FaultType[]).map((key) => (
            <option key={key} value={key}>
              {FAULT_POLICIES[key].label}
            </option>
          ))}
        </select>
      </div>

      <div className={`status-band ${policy.tone}`} role="status">
        <strong>协调器策略：</strong>
        {policy.action}
      </div>

      <div className="lab-panel">
        <div className="lab-panel-title">
          当前选中：{CONTRACTS[selectedNode].label} 任务契约（最小上下文，不广播全历史）
        </div>
        <pre className="code-block" style={{ fontSize: '0.8125rem' }}>
          <code>{CONTRACTS[selectedNode].json}</code>
        </pre>
      </div>
    </LabFrame>
  );
}

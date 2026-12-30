import { useEffect, useState } from 'react';
import { LabFrame } from '../LabFrame';
import type { RouteView } from '../../types/guide';

type FaultMode = 'ok' | 'truncated' | 'schema' | 'business' | 'auth';
type UserRole = 'buyer' | 'seller_cs' | 'risk_ops';
type StageMode = 'inspect' | 'confirm' | 'execute';

interface GateScenario {
  label: string;
  stopAt: number;
  sideEffectBlocked: boolean;
  tone: 'ok' | 'warn' | 'err';
  payload: string;
  feedback: string;
}

const CHAIN_STEPS = ['完整性解析', 'Schema 校验', '权限与归属', '业务规则', '幂等执行与回执'];

const FAULTS: Record<FaultMode, GateScenario> = {
  ok: {
    label: '正常闭环',
    stopAt: 5,
    sideEffectBlocked: false,
    tone: 'ok',
    payload: `{
  "call_id": "call_901",
  "tool": "refunds.create",
  "args": { "order_id": "8841", "amount_cents": 12800 },
  "injected": { "actor_id": "u_409", "idempotency_key": "idem_8841_r1" }
}`,
    feedback: '五层校验全部通过，写入服务返回回执 refund_id=RF-7712，并按 call_901 回传模型。',
  },
  truncated: {
    label: '流中断/截断',
    stopAt: 0,
    sideEffectBlocked: true,
    tone: 'warn',
    payload: `{"tool":"refunds.create","args":{"order_id":"8841","amount_cen`,
    feedback: '拦截在完整性层：finish_reason=length，JSON 未闭合。绝不执行写操作，也不要猜测补全金额，应从同一任务检查点恢复请求。',
  },
  schema: {
    label: 'Schema 缺字段',
    stopAt: 1,
    sideEffectBlocked: true,
    tone: 'warn',
    payload: `{
  "tool": "refunds.create",
  "args": { "order_id": "8841" }
}`,
    feedback: '拦截在 Schema 层：缺少必填字段 amount_cents（integer > 0）。回传精确字段约束，允许模型有限修正（最多 1 至 2 次）。',
  },
  business: {
    label: '退款超额拒绝',
    stopAt: 3,
    sideEffectBlocked: true,
    tone: 'err',
    payload: `{
  "tool": "refunds.create",
  "args": { "order_id": "8841", "amount_cents": 20000 }
}`,
    feedback: '拦截在业务规则层：JSON 合法但实付仅 12800 分，权威服务拒绝超额退款。返回剩余可退余额，要求补查事实并重新确认方案。',
  },
  auth: {
    label: '越权写入拦截',
    stopAt: 2,
    sideEffectBlocked: true,
    tone: 'err',
    payload: `{
  "tool": "refunds.create",
  "args": { "order_id": "9999_other_user", "amount_cents": 5000 }
}`,
    feedback: '拦截在权限与归属层：order_id 归属校验失败，当前用户无权操作他人订单。立即停止该分支并记录审计事件。',
  },
};

interface ToolSpec {
  name: string;
  desc: string;
  domain: string;
  roles: UserRole[];
  stages: StageMode[];
  degradedKey?: 'logistics' | 'refund';
}

const TOOL_SPECS: ToolSpec[] = [
  { name: 'orders.get', desc: '按订单号查详情与状态', domain: '售后相关', roles: ['buyer', 'seller_cs', 'risk_ops'], stages: ['inspect', 'confirm', 'execute'] },
  { name: 'orders.list_recent', desc: '查用户近期候选订单', domain: '售后相关', roles: ['buyer', 'seller_cs', 'risk_ops'], stages: ['inspect'] },
  { name: 'logistics.track', desc: '查询实时物流节点', domain: '售后相关', roles: ['buyer', 'seller_cs', 'risk_ops'], stages: ['inspect', 'confirm'], degradedKey: 'logistics' },
  { name: 'policy.check_refund', desc: '试算退款资格与上限', domain: '售后相关', roles: ['buyer', 'seller_cs', 'risk_ops'], stages: ['inspect', 'confirm'] },
  { name: 'refunds.create', desc: '发起退款写操作', domain: '售后相关', roles: ['seller_cs', 'risk_ops'], stages: ['execute'], degradedKey: 'refund' },
  { name: 'refunds.get', desc: '回查退款受理终态', domain: '售后相关', roles: ['buyer', 'seller_cs', 'risk_ops'], stages: ['inspect', 'execute'] },
  { name: 'handoff.create', desc: '冻结副作用并转人工', domain: '售后相关', roles: ['buyer', 'seller_cs', 'risk_ops'], stages: ['confirm', 'execute'] },
  { name: 'risk.freeze_order', desc: '风控冻结高危订单', domain: '售后相关', roles: ['risk_ops'], stages: ['confirm', 'execute'] },
  { name: 'address.update', desc: '修改收货地址（高风险）', domain: '非本流程', roles: ['seller_cs'], stages: ['execute'] },
  { name: 'coupons.issue', desc: '补偿发券', domain: '售后相关', roles: ['seller_cs', 'risk_ops'], stages: ['execute'] },
  { name: 'catalog.search', desc: '导购商品检索', domain: '非本流程', roles: ['buyer'], stages: ['inspect'] },
  { name: 'reports.export_csv', desc: '批量导出敏感报表', domain: '非本流程', roles: ['risk_ops'], stages: ['execute'] },
];

interface FunctionCallingGateLabProps {
  embedded?: boolean;
  defaultTab?: string;
  onNavigate?: (route: RouteView) => void;
}

export function FunctionCallingGateLab({
  embedded,
  defaultTab,
  onNavigate,
}: FunctionCallingGateLabProps) {
  const [tab, setTab] = useState<'gate' | 'tools'>(defaultTab === 'tools' ? 'tools' : 'gate');
  const [fault, setFault] = useState<FaultMode>('business');
  const [role, setRole] = useState<UserRole>('buyer');
  const [stage, setStage] = useState<StageMode>('inspect');
  const [logisticsDown, setLogisticsDown] = useState(false);
  const [refundDown, setRefundDown] = useState(false);

  useEffect(() => {
    if (defaultTab === 'tools' || defaultTab === 'gate') {
      setTab(defaultTab);
    }
  }, [defaultTab]);

  const gate = FAULTS[fault];

  const evaluatedTools = TOOL_SPECS.map((tool) => {
    const reasons: string[] = [];
    if (tool.domain !== '售后相关') reasons.push('非本任务域');
    if (!tool.roles.includes(role)) reasons.push('角色无权');
    if (!tool.stages.includes(stage)) reasons.push('当前阶段禁用');
    if (tool.degradedKey === 'logistics' && logisticsDown) reasons.push('依赖熔断');
    if (tool.degradedKey === 'refund' && refundDown) reasons.push('依赖熔断');
    return { tool, allowed: reasons.length === 0, reason: reasons.join(' · ') || '允许暴露' };
  });

  const allowedCount = evaluatedTools.filter((t) => t.allowed).length;
  const reductionPct = Math.round(((TOOL_SPECS.length - allowedCount) / TOOL_SPECS.length) * 100);

  return (
    <LabFrame
      labId="function-calling"
      title="Function Calling 四层拦截与工具候选集过滤器"
      description="模拟模型提议经过服务端四层校验（Q2），以及按四维交集动态收敛暴露给模型的工具列表（Q4）。"
      embedded={embedded}
      onNavigate={onNavigate}
    >
      <div className="segmented compact" role="group" aria-label="选择实验子模块">
        <button type="button" aria-pressed={tab === 'gate'} onClick={() => setTab('gate')}>
          Q2 四层故障拦截
        </button>
        <button type="button" aria-pressed={tab === 'tools'} onClick={() => setTab('tools')}>
          Q4 候选集交集过滤
        </button>
      </div>

      {tab === 'gate' ? (
        <>
          <div className="segmented" role="group" aria-label="注入故障场景">
            {(Object.keys(FAULTS) as FaultMode[]).map((key) => (
              <button
                key={key}
                type="button"
                aria-pressed={fault === key}
                onClick={() => setFault(key)}
              >
                {FAULTS[key].label}
              </button>
            ))}
          </div>

          <div className="flow-strip" aria-label="校验链路">
            {CHAIN_STEPS.map((name, idx) => {
              const isStopped = gate.stopAt === idx;
              const isPassed = idx < gate.stopAt;
              const bg = isStopped
                ? 'var(--state-err-bg)'
                : isPassed
                  ? 'var(--state-ok-bg)'
                  : 'var(--bg-subtle)';
              const color = isStopped
                ? 'var(--state-err)'
                : isPassed
                  ? 'var(--state-ok)'
                  : 'var(--ink-muted)';
              return (
                <span key={name} className="flow-node" style={{ backgroundColor: bg, color }}>
                  {name}
                </span>
              );
            })}
          </div>

          <div className="lab-grid-2">
            <div className="lab-panel">
              <div className="lab-panel-title">模型提议与服务端注入参数</div>
              <pre className="code-block" style={{ fontSize: '0.8125rem' }}>
                <code>{gate.payload}</code>
              </pre>
            </div>
            <div className="lab-panel">
              <div className="lab-panel-title">执行结论与副作用状态</div>
              <div className={`status-band ${gate.tone}`}>{gate.feedback}</div>
              <div className="lab-kv-row">
                <span className="lab-kv-key">写操作副作用</span>
                <span className="lab-kv-val">
                  {gate.sideEffectBlocked ? '已阻断（未落库）' : '已安全执行（含幂等键）'}
                </span>
              </div>
              <div className="lab-kv-row">
                <span className="lab-kv-key">身份与单号来源</span>
                <span className="lab-kv-val">服务端鉴权上下文注入</span>
              </div>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="lab-grid-3">
            <label className="metrics-field">
              当前身份角色
              <select
                className="lab-select"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
              >
                <option value="buyer">普通买家</option>
                <option value="seller_cs">商家客服</option>
                <option value="risk_ops">风控专员</option>
              </select>
            </label>
            <label className="metrics-field">
              任务当前阶段
              <select
                className="lab-select"
                value={stage}
                onChange={(e) => setStage(e.target.value as StageMode)}
              >
                <option value="inspect">事实核查（只读）</option>
                <option value="confirm">方案确认（试算/转人工）</option>
                <option value="execute">授权执行（允许写入）</option>
              </select>
            </label>
            <div className="lab-panel" style={{ padding: '10px 14px', gap: 2 }}>
              <label className="lab-toggle-row" style={{ padding: '4px 0' }}>
                <span>模拟物流接口熔断</span>
                <input
                  type="checkbox"
                  checked={logisticsDown}
                  onChange={(e) => setLogisticsDown(e.target.checked)}
                />
              </label>
              <label className="lab-toggle-row" style={{ padding: '4px 0' }}>
                <span>模拟退款接口熔断</span>
                <input
                  type="checkbox"
                  checked={refundDown}
                  onChange={(e) => setRefundDown(e.target.checked)}
                />
              </label>
            </div>
          </div>

          <div className="status-band info tabular">
            公式：<strong>业务相关 ∩ 身份可用 ∩ 当前阶段允许 ∩ 服务健康</strong>。当前暴露{' '}
            <strong>
              {allowedCount}/{TOOL_SPECS.length}
            </strong>{' '}
            个工具，候选面缩减 <strong>{reductionPct}%</strong>。
          </div>

          <div className="tool-grid">
            {evaluatedTools.map(({ tool, allowed, reason }) => (
              <div key={tool.name} className={`tool-item ${allowed ? 'allowed' : 'blocked'}`}>
                <span className="tool-name">{tool.name}</span>
                <span style={{ color: 'var(--ink-secondary)' }}>{tool.desc}</span>
                <span className="tool-reason">{reason}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </LabFrame>
  );
}

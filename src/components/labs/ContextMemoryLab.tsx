import { useState } from 'react';
import { LabFrame } from '../LabFrame';
import type { RouteView } from '../../types/guide';

const LADDER_STAGES = [
  {
    title: '用户提出退款',
    authState: 'ORDER_DELIVERED (v1)',
    modelClaim: '“收到，您需要申请退款。”',
    rule: '仅是用户诉求，不能视为已授权或已创建申请。',
  },
  {
    title: '明确授权具体方案',
    authState: 'CONSENT_CONFIRMED (v2)',
    modelClaim: '“已确认退款 128 元，准备提交。”',
    rule: '授权事件单独落库并绑定金额与订单号，模型表述不是授权凭据。',
  },
  {
    title: '系统提交退款申请',
    authState: 'REFUND_SUBMITTED (v3)',
    modelClaim: '“申请单 RF-7712 已受理，等待审核。”',
    rule: '仅代表写接口受理成功，不可提前表述为“款项已退回”。',
  },
  {
    title: '回执确认处理成功',
    authState: 'REFUND_SUCCEEDED (v4)',
    modelClaim: '“权威回执确认 128 元退款成功。”',
    rule: '终态由支付/退款回执确认，后续回答统一读取 v4 状态。',
  },
];

export function ContextMemoryLab({
  embedded,
  onNavigate,
}: {
  embedded?: boolean;
  onNavigate?: (route: RouteView) => void;
}) {
  const [windowK, setWindowK] = useState<32 | 64 | 128>(64);
  const [turns, setTurns] = useState(24);
  const [rawToolKb, setRawToolKb] = useState(28);
  const [pinState, setPinState] = useState(true);
  const [useSummary, setUseSummary] = useState(true);
  const [offloadRaw, setOffloadRaw] = useState(true);
  const [naiveTruncate, setNaiveTruncate] = useState(false);
  const [ladderIdx, setLadderIdx] = useState(1);

  const systemTokens = 3200;
  const stateTokens = pinState ? 1800 : 0;
  const summaryTokens = useSummary ? 2600 : 0;
  const reserveTokens = 8000;
  const recentRawTokens = naiveTruncate ? Math.min(turns * 450, 9000) : useSummary ? Math.min(turns * 420, 12000) : turns * 950;
  const toolTokens = offloadRaw ? 2200 : rawToolKb * 1000;

  const totalUsed = systemTokens + stateTokens + summaryTokens + recentRawTokens + toolTokens + reserveTokens;
  const capacity = windowK * 1000;
  const overflow = totalUsed > capacity;
  const midRisk = toolTokens > capacity * 0.35 || (!offloadRaw && rawToolKb >= 24);
  const denom = Math.max(totalUsed, capacity);

  const pct = (val: number) => `${Math.max(0, (val / denom) * 100).toFixed(1)}%`;

  const activeStage = LADDER_STAGES[ladderIdx];

  return (
    <LabFrame
      labId="context-memory"
      title="上下文窗口预算条与多轮语义跳跃守卫"
      description="模拟窗口容量与压缩策略的权衡（Q6/Q7），并逐阶段演示权威状态如何防止语义跳跃（Q8）。"
      embedded={embedded}
      onNavigate={onNavigate}
    >
      <div className="lab-grid-2">
        <div className="lab-panel">
          <div className="lab-controls">
            <span className="lab-panel-title">窗口容量</span>
            <div className="segmented compact" role="group" aria-label="选择窗口容量">
              {([32, 64, 128] as const).map((k) => (
                <button key={k} type="button" aria-pressed={windowK === k} onClick={() => setWindowK(k)}>
                  {k}K
                </button>
              ))}
            </div>
          </div>

          <label className="lab-slider-field">
            <span className="lab-slider-label tabular">
              <span>历史对话轮数</span>
              <strong>{turns} 轮</strong>
            </span>
            <input type="range" min={6} max={60} value={turns} onChange={(e) => setTurns(Number(e.target.value))} />
          </label>
          <label className="lab-slider-field">
            <span className="lab-slider-label tabular">
              <span>未清理工具原始返回体积</span>
              <strong>{rawToolKb}K tok</strong>
            </span>
            <input
              type="range"
              min={4}
              max={64}
              value={rawToolKb}
              onChange={(e) => setRawToolKb(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="lab-panel">
          <div className="lab-panel-title">上下文治理策略</div>
          <label className="lab-toggle-row">
            <span>结构化关键状态置顶（ID/金额/授权）</span>
            <input type="checkbox" checked={pinState} onChange={(e) => setPinState(e.target.checked)} />
          </label>
          <label className="lab-toggle-row">
            <span>启用高召回历史摘要</span>
            <input type="checkbox" checked={useSummary} onChange={(e) => setUseSummary(e.target.checked)} />
          </label>
          <label className="lab-toggle-row">
            <span>大工具返回外置持久化 + 按需检索</span>
            <input type="checkbox" checked={offloadRaw} onChange={(e) => setOffloadRaw(e.target.checked)} />
          </label>
          <label className="lab-toggle-row">
            <span>粗暴尾部截断（反例：易拆散 tool_call）</span>
            <input type="checkbox" checked={naiveTruncate} onChange={(e) => setNaiveTruncate(e.target.checked)} />
          </label>
        </div>
      </div>

      <div className="lab-panel">
        <div className="lab-kv-row" style={{ paddingTop: 0, borderBottom: 0 }}>
          <span className="lab-panel-title">窗口预算占用</span>
          <span className={`tabular ${overflow ? 'status-text-err' : 'status-text-ok'}`}>
            {(totalUsed / 1000).toFixed(1)}K / {windowK}K Tokens
          </span>
        </div>
        <div className="meter-bar" role="img" aria-label="上下文分段占用条">
          <div className="meter-seg system" style={{ width: pct(systemTokens) }} title="System" />
          <div className="meter-seg state" style={{ width: pct(stateTokens) }} title="结构化状态" />
          <div className="meter-seg summary" style={{ width: pct(summaryTokens) }} title="高召回摘要" />
          <div className="meter-seg recent" style={{ width: pct(recentRawTokens) }} title="最近对话" />
          <div className="meter-seg raw" style={{ width: pct(toolTokens) }} title="工具返回" />
          <div className="meter-seg reserve" style={{ width: pct(reserveTokens) }} title="预留输出" />
        </div>
        <div className="meter-legend tabular">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#334155' }} />
            System {(systemTokens / 1000).toFixed(1)}K
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#1d4ed8' }} />
            结构化状态 {(stateTokens / 1000).toFixed(1)}K
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#0284c7' }} />
            摘要 {(summaryTokens / 1000).toFixed(1)}K
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#047857' }} />
            近期对话 {(recentRawTokens / 1000).toFixed(1)}K
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#d97706' }} />
            工具返回 {(toolTokens / 1000).toFixed(1)}K
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: '#94a3b8' }} />
            输出余量 {(reserveTokens / 1000).toFixed(1)}K
          </span>
        </div>
      </div>

      <div className={`status-band ${overflow || naiveTruncate ? 'err' : midRisk ? 'warn' : 'ok'}`}>
        {overflow
          ? '窗口溢出：请求前已超出模型容量上限，请外置大工具结果或开启高召回摘要。'
          : naiveTruncate
            ? '高风险：粗暴尾部截断可能拆散成对的 tool_call 与 tool_result，并丢弃早期授权约束。'
            : midRisk
              ? '注意力衰减提醒：原始工具大结果占比过高，容易触发 Lost in the Middle，忽略中间关键约束。'
              : pinState
                ? '健康状态：关键事实结构化置顶，原始证据可追溯，模型窗口仅装高信号上下文。'
                : '提醒：未将金额与授权等关键字段结构化置顶，存在摘要失真风险。'}
      </div>

      <div className="lab-panel">
        <div className="lab-panel-title">Q8 语义跳跃守卫：点击切换事件阶段</div>
        <div className="ladder-grid">
          {LADDER_STAGES.map((stage, idx) => (
            <button
              key={stage.title}
              type="button"
              className={`ladder-step ${ladderIdx === idx ? 'active' : ''}`}
              onClick={() => setLadderIdx(idx)}
            >
              {idx + 1}. {stage.title}
            </button>
          ))}
        </div>
        <div className="lab-grid-2" style={{ marginTop: 6 }}>
          <div className="lab-kv-row" style={{ flexDirection: 'column', gap: 4, borderBottom: 0 }}>
            <span className="lab-kv-key">权威系统状态（真相源）</span>
            <code className="inline-code">{activeStage.authState}</code>
          </div>
          <div className="lab-kv-row" style={{ flexDirection: 'column', gap: 4, borderBottom: 0 }}>
            <span className="lab-kv-key">允许模型表述</span>
            <span style={{ color: 'var(--ink-primary)' }}>{activeStage.modelClaim}</span>
          </div>
        </div>
        <div className="status-band info">{activeStage.rule}</div>
      </div>
    </LabFrame>
  );
}

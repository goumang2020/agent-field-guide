import { useState } from 'react';
import { LabFrame } from '../LabFrame';
import type { RouteView } from '../../types/guide';

type LoopScenario = 'normal' | 'replay' | 'pingpong' | 'timeout_refund';

interface SimEvent {
  turn: number;
  tool: string;
  args: string;
  stateVersion: string;
  fingerprint: string;
  status: string;
  note: string;
  tone: 'ok' | 'warn' | 'err';
}

function makeFingerprint(tool: string, args: string, ver: string): string {
  const input = `${tool}|${args}|${ver}`;
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fp_${(h >>> 0).toString(16).slice(0, 8)}`;
}

export function CircuitBreakerLab({
  embedded,
  onNavigate,
}: {
  embedded?: boolean;
  onNavigate?: (route: RouteView) => void;
}) {
  const [scenario, setScenario] = useState<LoopScenario>('timeout_refund');
  const [maxTurns, setMaxTurns] = useState(5);
  const [maxCalls, setMaxCalls] = useState(6);
  const [enableFingerprint, setEnableFingerprint] = useState(true);
  const [enableIdempotentUnknown, setEnableIdempotentUnknown] = useState(true);

  const rawActions: { tool: string; args: string; ver: string; kind: 'read' | 'write' | 'timeout' | 'reconcile' }[] =
    scenario === 'normal'
      ? [
          { tool: 'orders.get', args: 'id=8841', ver: 'v1', kind: 'read' },
          { tool: 'logistics.track', args: 'id=8841', ver: 'v1', kind: 'read' },
          { tool: 'orders.get', args: 'id=8841', ver: 'v2', kind: 'read' },
        ]
      : scenario === 'replay'
        ? [
            { tool: 'logistics.track', args: 'id=8841', ver: 'v1', kind: 'read' },
            { tool: 'logistics.track', args: 'id=8841', ver: 'v1', kind: 'read' },
            { tool: 'logistics.track', args: 'id=8841', ver: 'v1', kind: 'read' },
            { tool: 'logistics.track', args: 'id=8841', ver: 'v1', kind: 'read' },
          ]
        : scenario === 'pingpong'
          ? [
              { tool: 'orders.get', args: 'id=8841', ver: 'v1', kind: 'read' },
              { tool: 'logistics.track', args: 'id=8841', ver: 'v1', kind: 'read' },
              { tool: 'orders.get', args: 'id=8841', ver: 'v1', kind: 'read' },
              { tool: 'logistics.track', args: 'id=8841', ver: 'v1', kind: 'read' },
              { tool: 'orders.get', args: 'id=8841', ver: 'v1', kind: 'read' },
            ]
          : enableIdempotentUnknown
            ? [
                { tool: 'refunds.create', args: 'id=8841,amt=128', ver: 'v3', kind: 'timeout' },
                { tool: 'refunds.get', args: 'op=idem_8841', ver: 'v3', kind: 'reconcile' },
              ]
            : [
                { tool: 'refunds.create', args: 'id=8841,amt=128', ver: 'v3', kind: 'timeout' },
                { tool: 'refunds.create', args: 'id=8841,amt=128', ver: 'v3', kind: 'write' },
              ];

  const seen = new Set<string>();
  const events: SimEvent[] = [];
  let refundWrites = 0;
  let haltedReason = '';

  for (let i = 0; i < rawActions.length; i++) {
    const turn = i + 1;
    if (turn > maxTurns || i + 1 > maxCalls) {
      haltedReason = `触发预算上限：max_turns=${maxTurns} / tool_calls=${maxCalls}，强制熔断。`;
      break;
    }
    const act = rawActions[i];
    const fp = makeFingerprint(act.tool, act.args, act.ver);

    if (act.kind === 'timeout') {
      refundWrites += 1;
      events.push({
        turn,
        tool: act.tool,
        args: act.args,
        stateVersion: act.ver,
        fingerprint: fp,
        status: enableIdempotentUnknown ? 'UNKNOWN（待核验）' : 'TIMEOUT（误判失败）',
        note: enableIdempotentUnknown
          ? '客户端超时但服务端可能已落库，状态置为 UNKNOWN，禁止换 ID 重发。'
          : '未配置稳定幂等键，模型把超时误判为失败并准备重试写入。',
        tone: enableIdempotentUnknown ? 'warn' : 'err',
      });
      continue;
    }

    if (act.kind === 'reconcile') {
      events.push({
        turn,
        tool: act.tool,
        args: act.args,
        stateVersion: act.ver,
        fingerprint: fp,
        status: '已核验存在',
        note: '回查发现退款单 RF-7712 已在服务端创建成功，安全收敛，无重复申请。',
        tone: 'ok',
      });
      continue;
    }

    if (act.kind === 'write') {
      refundWrites += 1;
      events.push({
        turn,
        tool: act.tool,
        args: act.args,
        stateVersion: act.ver,
        fingerprint: fp,
        status: '严重风险：重复写入',
        note: '换了新调用 ID 再次发起创建退款，导致同一笔订单出现两笔退款申请。',
        tone: 'err',
      });
      continue;
    }

    if (enableFingerprint && seen.has(fp)) {
      haltedReason = `触发动作指纹熔断：${act.tool} 在同一状态版本 ${act.ver} 下重复出现（${fp}），拦截无效循环。`;
      events.push({
        turn,
        tool: act.tool,
        args: act.args,
        stateVersion: act.ver,
        fingerprint: fp,
        status: '已拦截重复',
        note: '命中动作指纹，视为无新增进展，停止继续调用。',
        tone: 'warn',
      });
      break;
    }

    seen.add(fp);
    events.push({
      turn,
      tool: act.tool,
      args: act.args,
      stateVersion: act.ver,
      fingerprint: fp,
      status: '正常推进',
      note:
        act.ver === 'v2'
          ? '参数虽与 Turn 1 相同，但业务状态版本已升至 v2，属于合法核验。'
          : '首次记录指纹，返回权威只读事实。',
      tone: 'ok',
    });
  }

  return (
    <LabFrame
      labId="circuit-breaker"
      title="动作指纹判重、循环预算与超时 UNKNOWN 核验器"
      description="同时覆盖 Q5 循环熔断与 Q12 超时退款 Bad Case。调节开关观察重复写入如何被阻断。"
      embedded={embedded}
      onNavigate={onNavigate}
    >
      <div className="segmented" role="group" aria-label="选择循环或故障场景">
        <button type="button" aria-pressed={scenario === 'normal'} onClick={() => setScenario('normal')}>
          正常推进（含版本变更）
        </button>
        <button type="button" aria-pressed={scenario === 'replay'} onClick={() => setScenario('replay')}>
          同状态重放 A→A
        </button>
        <button type="button" aria-pressed={scenario === 'pingpong'} onClick={() => setScenario('pingpong')}>
          乒乓循环 A→B→A
        </button>
        <button
          type="button"
          aria-pressed={scenario === 'timeout_refund'}
          onClick={() => setScenario('timeout_refund')}
        >
          Q12 超时退款 UNKNOWN
        </button>
      </div>

      <div className="lab-grid-2">
        <div className="lab-panel">
          <div className="lab-panel-title">运行预算滑块</div>
          <label className="lab-slider-field">
            <span className="lab-slider-label tabular">
              <span>最大轮数 max_turns</span>
              <strong>{maxTurns}</strong>
            </span>
            <input
              type="range"
              min={1}
              max={6}
              value={maxTurns}
              onChange={(e) => setMaxTurns(Number(e.target.value))}
            />
          </label>
          <label className="lab-slider-field">
            <span className="lab-slider-label tabular">
              <span>工具调用上限 tool_calls</span>
              <strong>{maxCalls}</strong>
            </span>
            <input
              type="range"
              min={1}
              max={8}
              value={maxCalls}
              onChange={(e) => setMaxCalls(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="lab-panel">
          <div className="lab-panel-title">安全护栏开关</div>
          <label className="lab-toggle-row">
            <span>启用动作指纹判重（tool + args + state_version）</span>
            <input
              type="checkbox"
              checked={enableFingerprint}
              onChange={(e) => setEnableFingerprint(e.target.checked)}
            />
          </label>
          <label className="lab-toggle-row">
            <span>启用稳定幂等键 + 超时先核验（UNKNOWN）</span>
            <input
              type="checkbox"
              checked={enableIdempotentUnknown}
              onChange={(e) => setEnableIdempotentUnknown(e.target.checked)}
            />
          </label>
        </div>
      </div>

      <div className="trace-list">
        {events.map((ev) => (
          <div key={`${ev.turn}-${ev.fingerprint}`} className={`trace-step ${ev.tone}`}>
            <div className="trace-step-head">
              <span className="tabular">
                Turn {ev.turn}: <code className="inline-code">{ev.tool}</code> ({ev.args})
              </span>
              <span className="trace-step-meta tabular">
                {ev.stateVersion} · {ev.fingerprint} · {ev.status}
              </span>
            </div>
            <div>{ev.note}</div>
          </div>
        ))}
      </div>

      {scenario === 'timeout_refund' ? (
        <div className={`status-band ${refundWrites > 1 ? 'err' : 'ok'}`} role="status">
          退款写请求实际发出次数：<strong className="tabular">{refundWrites}</strong> 次。
          {refundWrites > 1
            ? ' 重复申请风险已触发：未启用幂等键与 UNKNOWN 核验。'
            : ' 安全收敛：超时后先回查权威结果，避免重复退款。'}
        </div>
      ) : haltedReason ? (
        <div className="status-band warn" role="status">
          {haltedReason}
        </div>
      ) : (
        <div className="status-band ok" role="status">
          所有调用均产生可观察新进展或状态版本变更，预算安全。
        </div>
      )}
    </LabFrame>
  );
}

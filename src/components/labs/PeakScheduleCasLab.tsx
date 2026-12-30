import { useEffect, useState } from 'react';
import { LabFrame } from '../LabFrame';
import type { RouteView } from '../../types/guide';

export function PeakScheduleCasLab({
  embedded,
  defaultTab,
  onNavigate,
}: {
  embedded?: boolean;
  defaultTab?: string;
  onNavigate?: (route: RouteView) => void;
}) {
  const [tab, setTab] = useState<'schedule' | 'cas'>(defaultTab === 'cas' ? 'cas' : 'schedule');
  const [qpsMult, setQpsMult] = useState(6);
  const [quotaPct, setQuotaPct] = useState(100);
  const [priorityQueue, setPriorityQueue] = useState(true);
  const [fairTenant, setFairTenant] = useState(true);
  const [degradeOn, setDegradeOn] = useState(true);

  const [useCas, setUseCas] = useState(true);
  const [casStep, setCasStep] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    if (defaultTab === 'cas' || defaultTab === 'schedule') {
      setTab(defaultTab);
    }
  }, [defaultTab]);

  const effectiveCap = (quotaPct / 100) * (degradeOn ? 1.55 : 1.0) * 3.2;
  const loadRatio = qpsMult / effectiveCap;

  const p0Age = priorityQueue ? Math.min(8, Math.round(loadRatio * 1.4)) : Math.round(loadRatio * 22);
  const p1Age = priorityQueue ? Math.round(loadRatio * 6.5) : Math.round(loadRatio * 22);
  const p2Age = priorityQueue ? Math.round(loadRatio * 28) : Math.round(loadRatio * 22);

  const p0Sla = Math.max(40, Math.min(99.8, Number((100 - Math.max(0, p0Age - 4) * 3.8).toFixed(1))));
  const shedPct = Math.max(0, Math.min(68, Math.round((loadRatio - 0.85) * 32)));
  const degradePct = degradeOn && loadRatio > 0.75 ? Math.min(85, Math.round((loadRatio - 0.5) * 65)) : 0;

  return (
    <LabFrame
      labId="peak-schedule-cas"
      title="大促优先级削峰调度与商品时效 CAS 仿真"
      description="模拟 1x 至 10x 大促流量下的队列年龄与降级保护（Q17/Q20），以及商品变动时的 CAS 冲突重读（Q21）。"
      embedded={embedded}
      onNavigate={onNavigate}
    >
      <div className="segmented compact" role="group" aria-label="选择子实验">
        <button type="button" aria-pressed={tab === 'schedule'} onClick={() => setTab('schedule')}>
          Q17 / Q20 大促削峰调度
        </button>
        <button type="button" aria-pressed={tab === 'cas'} onClick={() => setTab('cas')}>
          Q21 商品实时变动 CAS
        </button>
      </div>

      {tab === 'schedule' ? (
        <>
          <div className="lab-grid-2">
            <div className="lab-panel">
              <label className="lab-slider-field">
                <span className="lab-slider-label tabular">
                  <span>峰值流量倍率</span>
                  <strong>{qpsMult}x</strong>
                </span>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={qpsMult}
                  onChange={(e) => setQpsMult(Number(e.target.value))}
                />
              </label>
              <label className="lab-slider-field">
                <span className="lab-slider-label tabular">
                  <span>下游模型与工具配额</span>
                  <strong>{quotaPct}%</strong>
                </span>
                <input
                  type="range"
                  min={40}
                  max={160}
                  step={10}
                  value={quotaPct}
                  onChange={(e) => setQuotaPct(Number(e.target.value))}
                />
              </label>
            </div>

            <div className="lab-panel">
              <label className="lab-toggle-row">
                <span>启用 P0/P1/P2 优先级队列</span>
                <input
                  type="checkbox"
                  checked={priorityQueue}
                  onChange={(e) => setPriorityQueue(e.target.checked)}
                />
              </label>
              <label className="lab-toggle-row">
                <span>启用租户公平配额与分片串行锁</span>
                <input
                  type="checkbox"
                  checked={fairTenant}
                  onChange={(e) => setFairTenant(e.target.checked)}
                />
              </label>
              <label className="lab-toggle-row">
                <span>拥塞自动降级（缩工具 + 快模型）</span>
                <input
                  type="checkbox"
                  checked={degradeOn}
                  onChange={(e) => setDegradeOn(e.target.checked)}
                />
              </label>
            </div>
          </div>

          <div className="lab-panel">
            <div className="lab-panel-title">分层队列等待年龄（秒，越低越健康）</div>
            <div className="queue-bar-row tabular">
              <strong>P0</strong>
              <div className="queue-track">
                <div
                  className={`queue-fill ${p0Age > 10 ? 'over' : 'p0'}`}
                  style={{ width: `${Math.min(100, p0Age * 2.5)}%` }}
                />
              </div>
              <span>{p0Age}s</span>
            </div>
            <div className="queue-bar-row tabular">
              <strong>P1</strong>
              <div className="queue-track">
                <div
                  className={`queue-fill ${p1Age > 15 ? 'over' : 'p1'}`}
                  style={{ width: `${Math.min(100, p1Age * 2.5)}%` }}
                />
              </div>
              <span>{p1Age}s</span>
            </div>
            <div className="queue-bar-row tabular">
              <strong>P2</strong>
              <div className="queue-track">
                <div
                  className={`queue-fill ${p2Age > 30 ? 'over' : 'p2'}`}
                  style={{ width: `${Math.min(100, p2Age * 2.5)}%` }}
                />
              </div>
              <span>{p2Age}s（错峰）</span>
            </div>
          </div>

          <div className="lab-grid-3">
            <div className="lab-panel">
              <span className="lab-kv-key">P0 核心 SLA 达标率</span>
              <strong className={`tabular ${p0Sla >= 95 ? 'status-text-ok' : 'status-text-err'}`}>
                {p0Sla}%
              </strong>
            </div>
            <div className="lab-panel">
              <span className="lab-kv-key">拥塞降级流量比例</span>
              <strong className="tabular">{degradePct}%</strong>
            </div>
            <div className="lab-panel">
              <span className="lab-kv-key">显式限流/排队退回</span>
              <strong className="tabular">{shedPct}%</strong>
            </div>
          </div>

          <div className={`status-band ${p0Sla >= 95 && fairTenant ? 'ok' : p0Sla < 85 ? 'err' : 'warn'}`}>
            {!priorityQueue
              ? '警告：关闭优先级队列后，离线报表（P2）会挤占实时支付与售后（P0），导致核心交互一起卡顿。'
              : !fairTenant
                ? '提醒：未开启租户公平配额时，单一热点大商家可能抢光共享配额（噪声邻居效应）。'
                : `第一原则生效：通过保护 P0、错峰 P2 与 ${degradeOn ? '拥塞降级' : '有限队列'} 避免制造过期服务。`}
          </div>
        </>
      ) : (
        <>
          <div className="lab-controls">
            <label className="lab-toggle-row" style={{ borderBottom: 0, padding: 0 }}>
              <input type="checkbox" checked={useCas} onChange={(e) => setUseCas(e.target.checked)} />
              <span>写操作携带 as_of 与 state_version 执行 CAS</span>
            </label>
            <div className="segmented compact" role="group" aria-label="时间轴推演">
              <button type="button" aria-pressed={casStep === 0} onClick={() => setCasStep(0)}>
                T1 读取 v1
              </button>
              <button type="button" aria-pressed={casStep === 1} onClick={() => setCasStep(1)}>
                T2 后台变价 v2
              </button>
              <button type="button" aria-pressed={casStep === 2} onClick={() => setCasStep(2)}>
                T3 提交下单
              </button>
            </div>
          </div>

          <div className="trace-list">
            <div className="trace-step ok">
              <div className="trace-step-head">
                <span>T1 · Agent 读取商品事实</span>
                <span className="trace-step-meta tabular">version=v1 · as_of=13:00:01 · TTL=5s</span>
              </div>
              <div>SKU #S402 当前报价 ¥128，剩余库存 3 件。</div>
            </div>

            {casStep >= 1 && (
              <div className="trace-step warn">
                <div className="trace-step-head">
                  <span>T2 · 权威商品服务发生实时更新</span>
                  <span className="trace-step-meta tabular">version=v2 · as_of=13:00:04</span>
                </div>
                <div>大促结束价格调整为 ¥168，剩余库存降至 0 件（已售罄）。旧 RAG 与旧上下文已过期。</div>
              </div>
            )}

            {casStep >= 2 && (
              <div className={`trace-step ${useCas ? 'ok' : 'err'}`}>
                <div className="trace-step-head">
                  <span>T3 · {useCas ? 'CAS 拦截并返回 409 Conflict' : '无版本校验直接写入（脏写）'}</span>
                  <span className="trace-step-meta tabular">
                    {useCas ? 'expected=v1 ≠ actual=v2' : '盲信缓存报价 ¥128'}
                  </span>
                </div>
                <div>
                  {useCas
                    ? '拒绝用过期价格创建订单；自动回读权威源 v2 后得知涨价且售罄，向用户如实说明并中止写入。'
                    : '严重事故：以过期报价 ¥128 对库存 0 件的商品提交了下单请求，引发超卖与价格投诉。'}
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </LabFrame>
  );
}

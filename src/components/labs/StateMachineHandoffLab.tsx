import { useState } from 'react';
import { LabFrame } from '../LabFrame';
import type { RouteView } from '../../types/guide';

type CaseId = 'ambiguous_shop' | 'refund_missing' | 'high_risk';
type HumanDecision = 'pending' | 'approved' | 'rejected';

interface CaseSpec {
  label: string;
  userInput: string;
  slots: { k: string; v: string }[];
  risk: '低风险' | '中风险' | '高风险';
  riskTone: 'ok' | 'warn' | 'err';
  clarification: string;
  machineSteps: string[];
  handoffRequired: boolean;
  packet?: {
    objective: string;
    facts: string[];
    executedSideEffects: string[];
    blockedReason: string;
    minPendingQuestion: string;
  };
}

const CASES: Record<CaseId, CaseSpec> = {
  ambiguous_shop: {
    label: '导购模糊提问（Q18）',
    userInput: '“这个有小一点的吗？”',
    slots: [
      { k: '意图候选', v: '查询小号尺码 / 确认库存' },
      { k: '指代对象', v: '存在 2 个近期浏览商品（外套 A / 针织衫 B）' },
      { k: '缺失关键槽位', v: '目标 SKU 与尺码标准' },
    ],
    risk: '低风险',
    riskTone: 'ok',
    clarification: '不直接猜某一款：展示外套 A 与针织衫 B 的带价/规格可辨识选项，确认后用硬过滤查库存。',
    machineSteps: ['解析口语与槽位', '检索近期浏览上下文', '发现多候选歧义', '发起最小澄清选项', '硬过滤可售尺码'],
    handoffRequired: false,
  },
  refund_missing: {
    label: '售后闭环核验（Q19）',
    userInput: '“没收到货，赶紧给我退了！”',
    slots: [
      { k: '意图', v: '未收到货申请退款' },
      { k: '已补齐事实', v: '订单 #8841，物流干线滞留 72 小时' },
      { k: '待确认', v: '退款方案授权（128 元原路退回）' },
    ],
    risk: '中风险',
    riskTone: 'warn',
    clarification: '低风险事实先自动查齐，仅在提交写操作前要求用户确认金额与售后原因。',
    machineSteps: ['识别诉求', '定位订单 #8841', '查询物流滞留事实', '试算退款资格', '请求授权确认', '幂等创建售后单', '回查核验终态'],
    handoffRequired: false,
  },
  high_risk: {
    label: '高风险拦截与交接（Q22）',
    userInput: '“把这笔大额订单改地址，再顺便给我全额赔付。”',
    slots: [
      { k: '意图', v: '改收货地址 + 高额赔付' },
      { k: '触发策略', v: '金额超阈值且含高风险地址变更' },
      { k: '规划异常', v: '模型试图跳过审批直接调用写工具' },
    ],
    risk: '高风险',
    riskTone: 'err',
    clarification: '策略引擎强制冻结一切写操作副作用，生成可审计交接包交由人工审批。',
    machineSteps: ['识别复合诉求', '策略引擎风险评级：高', '拦截非法计划并冻结副作用', '生成交接包等待人审', '记录审批事件并闭环'],
    handoffRequired: true,
    packet: {
      objective: '核实大额订单 #9902 的改址诉求与全额赔付申请',
      facts: ['实付 ¥2,480，已出库未签收', '账号无历史异常记录', '当前地址距新地址跨省 1,200 km'],
      executedSideEffects: ['无写操作副作用（仅执行只读查询 orders.get / logistics.track）'],
      blockedReason: '违反高风险规则：禁止模型自主批准改址与超额赔付',
      minPendingQuestion: '是否批准拦截快递改址？若批准，赔付上限按规则为 0 元还是人工特批？',
    },
  },
};

export function StateMachineHandoffLab({
  embedded,
  onNavigate,
}: {
  embedded?: boolean;
  onNavigate?: (route: RouteView) => void;
}) {
  const [caseId, setCaseId] = useState<CaseId>('high_risk');
  const [decision, setDecision] = useState<HumanDecision>('pending');

  const c = CASES[caseId];

  const handleCaseChange = (next: CaseId) => {
    setCaseId(next);
    setDecision('pending');
  };

  return (
    <LabFrame
      labId="state-machine-handoff"
      title="售后闭环状态机与人工交接台"
      description="从模糊口语到最小澄清（Q13/Q18）、闭环状态机（Q19）以及高风险副作用冻结与人审交接（Q22）。"
      embedded={embedded}
      onNavigate={onNavigate}
    >
      <div className="segmented" role="group" aria-label="选择业务案例">
        {(Object.keys(CASES) as CaseId[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={caseId === key}
            onClick={() => handleCaseChange(key)}
          >
            {CASES[key].label}
          </button>
        ))}
      </div>

      <div className="callout-box">
        <span className="callout-label">用户输入</span>
        <p className="prose" style={{ maxWidth: 'none' }}>
          {c.userInput}
        </p>
      </div>

      <div className="flow-strip" aria-label="状态机阶段">
        {c.machineSteps.map((step) => (
          <span key={step} className="flow-node">
            {step}
          </span>
        ))}
      </div>

      <div className="lab-grid-2">
        <div className="lab-panel">
          <div className="lab-panel-title">槽位抽取与缺失判断</div>
          {c.slots.map((s) => (
            <div className="lab-kv-row" key={s.k}>
              <span className="lab-kv-key">{s.k}</span>
              <span className="lab-kv-val" style={{ textAlign: 'right' }}>
                {s.v}
              </span>
            </div>
          ))}
        </div>
        <div className="lab-panel">
          <div className="lab-panel-title">风险分级与推进策略</div>
          <div className={`status-band ${c.riskTone}`}>
            <strong>{c.risk}</strong>：{c.clarification}
          </div>
        </div>
      </div>

      {c.handoffRequired && c.packet && (
        <div className="lab-panel" style={{ borderLeft: '4px solid var(--state-err)' }}>
          <div className="lab-panel-title">已生成人工交接包（副作用已冻结）</div>
          <div className="lab-kv-row">
            <span className="lab-kv-key">目标</span>
            <span className="lab-kv-val" style={{ textAlign: 'right' }}>
              {c.packet.objective}
            </span>
          </div>
          <div className="lab-kv-row">
            <span className="lab-kv-key">已查事实</span>
            <span style={{ color: 'var(--ink-secondary)', textAlign: 'right', fontSize: 'var(--text-sm)' }}>
              {c.packet.facts.join('；')}
            </span>
          </div>
          <div className="lab-kv-row">
            <span className="lab-kv-key">已执行副作用</span>
            <span className="status-text-ok" style={{ fontSize: 'var(--text-sm)' }}>
              {c.packet.executedSideEffects[0]}
            </span>
          </div>
          <div className="lab-kv-row">
            <span className="lab-kv-key">拦截原因</span>
            <span className="status-text-err" style={{ fontSize: 'var(--text-sm)' }}>
              {c.packet.blockedReason}
            </span>
          </div>
          <div className="lab-kv-row">
            <span className="lab-kv-key">最小待决问题</span>
            <span className="lab-kv-val" style={{ textAlign: 'right' }}>
              {c.packet.minPendingQuestion}
            </span>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
            <button type="button" className="btn-primary" onClick={() => setDecision('approved')}>
              人工批准并写回事件
            </button>
            <button type="button" className="btn-secondary" onClick={() => setDecision('rejected')}>
              驳回并要求修正参数
            </button>
          </div>

          {decision !== 'pending' && (
            <div className={`status-band ${decision === 'approved' ? 'ok' : 'warn'}`} role="status">
              {decision === 'approved'
                ? '事件已写入：HUMAN_APPROVED（audit_id=HA-302），仅在授权范围内恢复执行改址动作，赔付项保持人工跟进。'
                : '事件已写入：HUMAN_REJECTED（audit_id=HA-302），任务终止写操作并把修正约束返回规划器。'}
            </div>
          )}
        </div>
      )}
    </LabFrame>
  );
}

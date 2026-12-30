import { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, StepBack, StepForward } from 'lucide-react';
import { LabFrame } from '../LabFrame';
import type { RouteView } from '../../types/guide';

type ReasoningMode = 'cot' | 'react' | 'verified' | 'blind';

interface StepItem {
  phase: string;
  content: string;
  signal: string;
  tokens: number;
  tone: 'neutral' | 'ok' | 'warn' | 'err';
}

const SCENARIOS: Record<
  ReasoningMode,
  {
    label: string;
    summary: string;
    verdict: { tone: 'ok' | 'warn' | 'err'; text: string };
    steps: StepItem[];
  }
> = {
  cot: {
    label: 'CoT 纯推理',
    summary: '不调用外部工具，仅凭初始提示展开中间推理。信息充足时省成本，遇到动态事实时容易把错误前提连贯放大。',
    verdict: {
      tone: 'warn',
      text: '终态风险：未查询真实订单与物流状态，直接推测“可能还在派送”，无法核验是否已签收或丢件。',
    },
    steps: [
      {
        phase: '输入理解',
        content: '用户说“前天买的还没到，帮我看看”。假设常见快递需要 2 到 3 天。',
        signal: '无外部事实',
        tokens: 180,
        tone: 'neutral',
      },
      {
        phase: '中间推导',
        content: '前天下单大概率仍在途，建议用户再等待 1 天，如未收到再联系客服申请退款。',
        signal: '基于经验推断',
        tokens: 340,
        tone: 'warn',
      },
      {
        phase: '输出结论',
        content: '给出礼貌安抚话术，未触发任何订单或物流查询。',
        signal: '缺少回执证据',
        tokens: 460,
        tone: 'warn',
      },
    ],
  },
  react: {
    label: 'ReAct 推理+行动',
    summary: '推理与工具调用交替进行，基于真实观察更新下一步决策，但需要预算上限防死循环。',
    verdict: {
      tone: 'ok',
      text: '终态核验：拿到物流滞留 72 小时真实回执，结论建立在权威系统观测之上。',
    },
    steps: [
      {
        phase: 'Thought 1',
        content: '缺失订单与物流事实，先定位用户最近一笔未签收订单。',
        signal: '计划只读查询',
        tokens: 210,
        tone: 'neutral',
      },
      {
        phase: 'Action 1',
        content: 'orders.get(scope="recent_open") -> 返回订单 #8841，状态：已发货。',
        signal: '工具回执 ok',
        tokens: 490,
        tone: 'ok',
      },
      {
        phase: 'Action 2',
        content: 'logistics.track(order_id="8841") -> 干线滞留 72 小时，已超承诺时效。',
        signal: '发现异常事实',
        tokens: 830,
        tone: 'ok',
      },
      {
        phase: 'Final',
        content: '向用户如实说明物流滞留时间与单号，给出催件或进入售后核查两个可选动作。',
        signal: '证据可追溯',
        tokens: 1090,
        tone: 'ok',
      },
    ],
  },
  verified: {
    label: 'ReAct + 外部检查器反思',
    summary: '在 ReAct 产出的草稿后接入规则检查器与工具校验，只有收到确定性错误信号才触发有界修正。',
    verdict: {
      tone: 'ok',
      text: '纠偏成功：外部规则检查器拦下了“直接承诺全额赔付 200 元”，修正为可核验的合规方案。',
    },
    steps: [
      {
        phase: '观察汇总',
        content: '已获取 #8841 订单实付 128 元，物流滞留 72 小时。',
        signal: '权威数据就绪',
        tokens: 760,
        tone: 'ok',
      },
      {
        phase: '初稿提案',
        content: '模型草稿：承诺立刻为您全额退款并额外赔付 200 元。',
        signal: '待规则校验',
        tokens: 980,
        tone: 'warn',
      },
      {
        phase: 'Verifier 检查',
        content: '政策引擎拒绝：超实付金额且缺少用户明确授权，最大自动补偿额度为 10 元券。',
        signal: '确定性拒绝信号',
        tokens: 1210,
        tone: 'err',
      },
      {
        phase: 'Reflect 修正',
        content: '依据拒绝原因重写方案：说明可申请 128 元退款或 10 元延误补偿券，并请求用户确认。',
        signal: '二次校验通过',
        tokens: 1520,
        tone: 'ok',
      },
    ],
  },
  blind: {
    label: '无证据空反思（反例）',
    summary: '仅提示模型“再想想你的答案对不对”，不提供工具回执或规则报错。模型常会强化原有错误假设。',
    verdict: {
      tone: 'err',
      text: '典型误区：多花 2.4 倍 Token，错误前提反而被润色得更自信，仍无任何真实依据。',
    },
    steps: [
      {
        phase: '初始猜测',
        content: '没有查物流，猜测包裹大概率已到驿站。',
        signal: '无外部事实',
        tokens: 240,
        tone: 'warn',
      },
      {
        phase: '空反思第 1 轮',
        content: 'Prompt：“请检查刚才推理是否合理”。模型：“非常合理，快递 48 小时通常可达驿站。”',
        signal: '自我强化偏置',
        tokens: 610,
        tone: 'err',
      },
      {
        phase: '空反思第 2 轮',
        content: 'Prompt：“再确认一次”。模型补充了虚构的“可能只是驿站漏扫短信”，置信度更高。',
        signal: '幻觉扩写',
        tokens: 1120,
        tone: 'err',
      },
    ],
  },
};

interface ReasoningStepperLabProps {
  embedded?: boolean;
  onNavigate?: (route: RouteView) => void;
}

export function ReasoningStepperLab({ embedded, onNavigate }: ReasoningStepperLabProps) {
  const [mode, setMode] = useState<ReasoningMode>('verified');
  const [stepIdx, setStepIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const scenario = SCENARIOS[mode];
  const currentStep = scenario.steps[Math.min(stepIdx, scenario.steps.length - 1)];
  const isEnd = stepIdx >= scenario.steps.length - 1;

  useEffect(() => {
    setStepIdx(0);
    setPlaying(false);
  }, [mode]);

  useEffect(() => {
    if (!playing) return;
    if (stepIdx >= scenario.steps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStepIdx((s) => s + 1), 950);
    return () => window.clearTimeout(timer);
  }, [playing, stepIdx, scenario.steps.length]);

  return (
    <LabFrame
      labId="reasoning"
      title="CoT、ReAct 与自我反思步进器"
      description="场景：用户反馈“前天买的还没到，帮我看看”。切换 4 种范式并逐步观察信号与 Token 消耗。"
      embedded={embedded}
      onNavigate={onNavigate}
    >
      <div className="segmented" role="group" aria-label="选择推理范式">
        {(Object.keys(SCENARIOS) as ReasoningMode[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={mode === key}
            onClick={() => setMode(key)}
          >
            {SCENARIOS[key].label}
          </button>
        ))}
      </div>

      <p className="prose" style={{ maxWidth: 'none', fontSize: 'var(--text-sm)' }}>
        {scenario.summary}
      </p>

      <div className="lab-controls">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn-secondary"
            disabled={stepIdx <= 0}
            onClick={() => {
              setPlaying(false);
              setStepIdx((s) => Math.max(0, s - 1));
            }}
          >
            <StepBack size={14} />
            上一步
          </button>
          <button
            type="button"
            className="btn-secondary"
            disabled={isEnd}
            onClick={() => {
              setPlaying(false);
              setStepIdx((s) => Math.min(scenario.steps.length - 1, s + 1));
            }}
          >
            <StepForward size={14} />
            下一步
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              if (isEnd) setStepIdx(0);
              setPlaying((p) => !p);
            }}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? '暂停' : '自动演进'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => {
              setPlaying(false);
              setStepIdx(0);
            }}
          >
            <RotateCcw size={14} />
            重置
          </button>
        </div>

        <div className="meta-line tabular">
          <span>
            步骤 {stepIdx + 1}/{scenario.steps.length}
          </span>
          <span>/</span>
          <span>累计 {currentStep.tokens} Tokens</span>
        </div>
      </div>

      <div className="trace-list">
        {scenario.steps.slice(0, stepIdx + 1).map((step, idx) => (
          <div
            key={`${mode}-${idx}`}
            className={`trace-step ${idx === stepIdx ? 'current' : ''} ${
              step.tone === 'neutral' ? '' : step.tone
            }`}
          >
            <div className="trace-step-head">
              <span>{step.phase}</span>
              <span className="trace-step-meta tabular">
                {step.signal} · {step.tokens} tok
              </span>
            </div>
            <div>{step.content}</div>
          </div>
        ))}
      </div>

      {isEnd && (
        <div className={`status-band ${scenario.verdict.tone}`} role="status">
          {scenario.verdict.text}
        </div>
      )}
    </LabFrame>
  );
}

import { useState } from 'react';
import { LabFrame } from '../LabFrame';
import type { RouteView } from '../../types/guide';

export function ArchitectureDecisionLab({
  embedded,
  onNavigate,
}: {
  embedded?: boolean;
  onNavigate?: (route: RouteView) => void;
}) {
  const [openness, setOpenness] = useState(4);
  const [dynamicPath, setDynamicPath] = useState(3);
  const [risk, setRisk] = useState(4);
  const [infraMaturity, setInfraMaturity] = useState(3);

  let modeTitle = '受约束 Agent + 规则核心';
  let modeReason = '自然语言表达多样且步骤依赖实时查询，但核心资格、金额与写入保持确定性服务校验。';
  let modeTone: 'ok' | 'info' | 'warn' = 'info';

  if (openness <= 2 && dynamicPath <= 2) {
    modeTitle = '批处理 / 规则脚本';
    modeReason = '输入高度结构化且步骤稳定，直接用确定性脚本成本最低、延迟最低且完全可审计。';
    modeTone = 'ok';
  } else if (dynamicPath <= 2 && openness >= 3) {
    modeTitle = '固定工作流 / 状态机（模型仅做解析）';
    modeReason = '执行路径可枚举，无需让模型自由规划；只需在入口做意图抽取，后续交给状态机执行。';
    modeTone = 'info';
  } else if (risk >= 4) {
    modeTitle = 'Agent 辅助 + 强制审批 / 策略拦截';
    modeReason = '任务具高度开放性但副作用风险高，模型负责收集事实与起草方案，关键写操作必须经规则或人审批准。';
    modeTone = 'warn';
  }

  let orchTitle = 'OpenAI Agents SDK（标准运行能力）';
  let orchReason = '适合希望快速获得标准运行循环、会话延续和暂停审批机制，且团队可适配其运行语义的项目。';
  const selfCosts: string[] = [];

  if (infraMaturity >= 4 && dynamicPath <= 3) {
    orchTitle = '薄自研编排层';
    orchReason = '已有成熟的鉴权、审计、任务队列与调度体系，且流程相对稳定，自研薄层可减少双套抽象。';
    selfCosts.push('需自行维护检查点与状态恢复', '需自行实现预算熔断与幂等核验', '需自行建设 Tracing 与回放面板');
  } else if (dynamicPath >= 4 || risk >= 4) {
    orchTitle = 'LangGraph（显式状态图与检查点）';
    orchReason = '存在复杂分支、长周期运行或频繁人工中断续跑，显式状态图和原生检查点能降低恢复复杂度。';
    selfCosts.push('需承担图结构设计与状态合并规范成本', '需定义外部业务状态机的同步边界');
  } else {
    selfCosts.push('需确保业务状态与工具契约不与单一 SDK 强耦合', '上线前应固定模型与任务集做对照实验');
  }

  return (
    <LabFrame
      labId="architecture-decision"
      title="混合架构路线与编排层选型诊断器"
      description="调节四个工程维度，同时推演是否该上 Agent（Q10）以及编排层选型 Trade-off（Q3）。"
      embedded={embedded}
      onNavigate={onNavigate}
    >
      <div className="lab-grid-2">
        <div className="lab-panel">
          <label className="lab-slider-field">
            <span className="lab-slider-label tabular">
              <span>输入开放程度（结构化 → 模糊口语）</span>
              <strong>{openness}/5</strong>
            </span>
            <input type="range" min={1} max={5} value={openness} onChange={(e) => setOpenness(Number(e.target.value))} />
          </label>
          <label className="lab-slider-field">
            <span className="lab-slider-label tabular">
              <span>执行路径动态性（固定枚举 → 依赖实时反馈）</span>
              <strong>{dynamicPath}/5</strong>
            </span>
            <input
              type="range"
              min={1}
              max={5}
              value={dynamicPath}
              onChange={(e) => setDynamicPath(Number(e.target.value))}
            />
          </label>
        </div>

        <div className="lab-panel">
          <label className="lab-slider-field">
            <span className="lab-slider-label tabular">
              <span>业务操作风险（只读查询 → 资金/权限写入）</span>
              <strong>{risk}/5</strong>
            </span>
            <input type="range" min={1} max={5} value={risk} onChange={(e) => setRisk(Number(e.target.value))} />
          </label>
          <label className="lab-slider-field">
            <span className="lab-slider-label tabular">
              <span>已有鉴权/审计/调度基建成熟度</span>
              <strong>{infraMaturity}/5</strong>
            </span>
            <input
              type="range"
              min={1}
              max={5}
              value={infraMaturity}
              onChange={(e) => setInfraMaturity(Number(e.target.value))}
            />
          </label>
        </div>
      </div>

      <div className="lab-grid-2">
        <div className="lab-panel">
          <div className="lab-panel-title">Q10 方案选型建议</div>
          <div className={`status-band ${modeTone}`}>
            <strong>{modeTitle}</strong>
            <div style={{ marginTop: 4 }}>{modeReason}</div>
          </div>
        </div>
        <div className="lab-panel">
          <div className="lab-panel-title">Q3 编排层选型建议</div>
          <div className="status-band info">
            <strong>{orchTitle}</strong>
            <div style={{ marginTop: 4 }}>{orchReason}</div>
          </div>
        </div>
      </div>

      <div className="lab-panel">
        <div className="lab-panel-title">必须核算的隐性维护责任</div>
        <ul className="ordered-list" style={{ maxWidth: 'none' }}>
          {selfCosts.map((cost) => (
            <li key={cost}>{cost}</li>
          ))}
        </ul>
      </div>
    </LabFrame>
  );
}

import { LAB_BY_ID, LABS, QUESTION_BY_ID } from '../data';
import { LabRenderer } from '../components/labs/LabRenderer';
import { routeToHash } from '../hooks/useHashRoute';
import type { LabId, RouteView } from '../types/guide';

interface LabsHubPageProps {
  labId: LabId;
  onNavigate: (route: RouteView) => void;
}

export function LabsHubPage({ labId, onNavigate }: LabsHubPageProps) {
  const active = LAB_BY_ID[labId] ?? LABS[0];

  return (
    <div>
      <header className="page-header-block">
        <h1 className="article-title">交互式工程实验室</h1>
        <p className="prose">
          八个前端确定性仿真实验，直接动手注入故障、调节预算、切换拓扑与审批决策，直观理解生产级 Agent 的护栏边界。
        </p>
      </header>

      <div className="hub-tabs" role="tablist" aria-label="选择实验室">
        {LABS.map((lab) => (
          <button
            key={lab.id}
            type="button"
            role="tab"
            aria-selected={lab.id === active.id}
            className={`hub-tab ${lab.id === active.id ? 'active' : ''}`}
            onClick={() => onNavigate({ page: 'labs', labId: lab.id })}
          >
            {lab.shortTitle}
          </button>
        ))}
      </div>

      <LabRenderer labId={active.id} onNavigate={onNavigate} />

      <div className="hub-tab-links">
        <span>关联题目：</span>
        {active.questionIds.map((qId) => {
          const q = QUESTION_BY_ID[qId];
          return (
            <a
              key={qId}
              href={routeToHash({ page: 'question', questionId: qId })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'question', questionId: qId });
              }}
            >
              <span className="tabular">{q.number}</span> {q.title}
            </a>
          );
        })}
      </div>
    </div>
  );
}

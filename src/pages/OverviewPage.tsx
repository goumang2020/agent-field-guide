import { ArrowRight } from 'lucide-react';
import { ArchitectureAtlas } from '../components/ArchitectureAtlas';
import { CHAPTERS, QUESTION_BY_ID } from '../data';
import { routeToHash } from '../hooks/useHashRoute';
import type { MasteryStatus, RouteView } from '../types/guide';

interface OverviewPageProps {
  mastery: Record<string, MasteryStatus>;
  onNavigate: (route: RouteView) => void;
}

export function OverviewPage({ mastery, onNavigate }: OverviewPageProps) {
  return (
    <div>
      <section className="overview-header">
        <div className="overview-intro">
          <h1 className="page-title">从会调用，到可交付。</h1>
          <p className="prose">
            把 22 道 Agent 工程面试题串成可操作的系统蓝图：覆盖模型推理、受控工具执行、记忆一致性、多 Agent 协作、峰值调度与人工兜底。
          </p>
        </div>
        <a
          href={routeToHash({ page: 'question', questionId: 'q1' })}
          className="btn-primary"
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'question', questionId: 'q1' });
          }}
        >
          从第 1 题开始
          <ArrowRight size={16} />
        </a>
      </section>

      <ArchitectureAtlas mastery={mastery} onNavigate={onNavigate} />

      <section className="section-block">
        <div className="section-bar">
          <h2 className="section-heading">七个主题章节路线</h2>
          <span className="meta-line">一面 13 题 / 二面 9 题 / 21 篇原始文献</span>
        </div>

        <div className="routes-grid">
          {CHAPTERS.map((chapter) => {
            const done = chapter.ids.filter((id) => mastery[id] === 'mastered').length;
            return (
              <div className="route-row" key={chapter.id}>
                <div>
                  <div className="route-head">
                    <h3 className="sub-heading">{chapter.name}</h3>
                    <span className="meta-line tabular">
                      {done}/{chapter.ids.length} 已掌握
                    </span>
                  </div>
                  <p className="prose" style={{ marginTop: 6, fontSize: 'var(--text-sm)' }}>
                    {chapter.description}
                  </p>
                </div>
                <div className="route-links">
                  {chapter.ids.map((qId) => {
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
          })}
        </div>
      </section>

      <section className="section-block">
        <div className="two-col-notes">
          <div>
            <h3 className="sub-heading">准备一轮技术面试</h3>
            <p className="prose" style={{ marginTop: 8, fontSize: 'var(--text-sm)' }}>
              先读每题核心结论与面试表达，再展开追问核对机制边界；在个人笔记中替换为你自己真正经历过的项目案例与实测数据。
            </p>
          </div>
          <div>
            <h3 className="sub-heading">设计一个生产系统</h3>
            <p className="prose" style={{ marginTop: 8, fontSize: 'var(--text-sm)' }}>
              先在交互实验室里复现四层拦截、超时 UNKNOWN 幂等核验、窗口预算溢出和 CAS 版本冲突，再用正确终态率与人工工时验收方案。
            </p>
          </div>
        </div>

        <div className="boundary-note">
          <strong>事实边界声明：</strong>
          本站导购、售后、退款及故障场景均用于解释工程机制，不代表任何真实平台的内部架构或线上成果。上线指标必须来自真实日志、基线与对照实验；未提供实测数据时切勿编造数字。
        </div>
      </section>
    </div>
  );
}

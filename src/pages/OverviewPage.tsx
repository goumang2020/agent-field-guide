import { ArrowRight, BookOpen, Calendar, Flame, RefreshCw, Sparkles } from 'lucide-react';
import { ArchitectureAtlas } from '../components/ArchitectureAtlas';
import { useCatalog } from '../context/CatalogContext';
import { CHAPTERS } from '../data';
import { routeToHash } from '../hooks/useHashRoute';
import type { MasteryStatus, RouteView } from '../types/guide';

interface OverviewPageProps {
  mastery: Record<string, MasteryStatus>;
  onNavigate: (route: RouteView) => void;
}

export function OverviewPage({ mastery, onNavigate }: OverviewPageProps) {
  const { allQuestions, extraQuestions, questionById, getChapterQuestionIds, papers, latestDaily } =
    useCatalog();
  const dailyQuestion = latestDaily ? questionById[latestDaily.questionId] : null;
  const topPapers = papers.slice(0, 3);

  return (
    <div>
      <section className="overview-header">
        <div className="overview-intro">
          <h1 className="page-title">从会调用，到可交付。</h1>
          <p className="prose">
            把 22 道核心 Agent 工程题与每日追踪的前沿论文解读串成可操作的系统蓝图：覆盖模型推理、受控工具执行、记忆一致性、多 Agent 协作、峰值调度与人工兜底。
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

      {(latestDaily || topPapers.length > 0) && (
        <section className="pulse-grid" aria-label="每日动态脉冲">
          {latestDaily && dailyQuestion && (
            <div className="pulse-card">
              <div className="pulse-card-top">
                <div className="badge-row">
                  <span className="pill pill-outline tabular">
                    <Calendar size={11} /> 今日一题 · {latestDaily.date}
                  </span>
                  <span
                    className={`pill ${
                      latestDaily.mode === 'paper-extracted' ? 'pill-ok' : 'pill-accent'
                    }`}
                  >
                    {latestDaily.mode === 'paper-extracted' ? (
                      <Sparkles size={11} />
                    ) : (
                      <RefreshCw size={11} />
                    )}
                    {latestDaily.mode === 'paper-extracted' ? '论文提炼新题' : '存量题库轮换'}
                  </span>
                </div>
                <span className="meta-line">{latestDaily.direction}</span>
              </div>
              <h2 className="pulse-title">
                <a
                  href={routeToHash({ page: 'daily', date: latestDaily.date })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'daily', date: latestDaily.date });
                  }}
                >
                  {dailyQuestion.title}
                </a>
              </h2>
              <p className="pulse-snippet">{dailyQuestion.original}</p>
              <div className="pulse-actions">
                <a
                  href={routeToHash({ page: 'daily', date: latestDaily.date })}
                  className="btn-primary"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'daily', date: latestDaily.date });
                  }}
                >
                  开始今日一题
                  <ArrowRight size={15} />
                </a>
              </div>
            </div>
          )}

          {topPapers.length > 0 && (
            <div className="pulse-card">
              <div className="pulse-card-top">
                <span className="pill pill-accent">
                  <BookOpen size={11} /> 最新 Agent 论文解读
                </span>
                <a
                  href={routeToHash({ page: 'papers' })}
                  className="meta-line"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'papers' });
                  }}
                >
                  查看全部 {papers.length} 篇 →
                </a>
              </div>
              <div className="pulse-paper-list">
                {topPapers.map((p) => (
                  <a
                    key={p.id}
                    href={routeToHash({ page: 'papers', paperId: p.id })}
                    className="pulse-paper-item"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'papers', paperId: p.id });
                    }}
                  >
                    <span className="pulse-paper-title">{p.title}</span>
                    <span className="pulse-paper-meta tabular">
                      {typeof p.heatScore === 'number' && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                          <Flame size={11} /> {p.heatScore.toFixed(0)}
                        </span>
                      )}
                      <span>{p.depth === 'deep' ? '深度' : '速览'}</span>
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      <ArchitectureAtlas mastery={mastery} onNavigate={onNavigate} />

      <section className="section-block">
        <div className="section-bar">
          <h2 className="section-heading">七个主题章节路线</h2>
          <span className="meta-line tabular">
            一面 13 题 / 二面 9 题 / 论文拓展 {extraQuestions.length} 题（共 {allQuestions.length} 题）
          </span>
        </div>

        <div className="routes-grid">
          {CHAPTERS.map((chapter) => {
            const ids = getChapterQuestionIds(chapter.id);
            const done = ids.filter((id) => mastery[id] === 'mastered').length;
            return (
              <div className="route-row" key={chapter.id}>
                <div>
                  <div className="route-head">
                    <h3 className="sub-heading">{chapter.name}</h3>
                    <span className="meta-line tabular">
                      {done}/{ids.length} 已掌握
                    </span>
                  </div>
                  <p className="prose" style={{ marginTop: 6, fontSize: 'var(--text-sm)' }}>
                    {chapter.description}
                  </p>
                </div>
                <div className="route-links">
                  {ids.map((qId) => {
                    const q = questionById[qId];
                    if (!q) return null;
                    return (
                      <a
                        key={qId}
                        href={routeToHash({ page: 'question', questionId: qId })}
                        onClick={(e) => {
                          e.preventDefault();
                          onNavigate({ page: 'question', questionId: qId });
                        }}
                      >
                        <span
                          className={`tabular ${q.roundGroup === 'paper' ? 'paper-num' : ''}`}
                        >
                          {q.number}
                        </span>{' '}
                        {q.title}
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
              先读每题核心结论与面试表达，再展开追问核对机制边界；结合每日一题与论文拓展题，把最新工程研究转化为面试里的架构取舍。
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
          本站导购、售后、退款及故障场景均用于解释工程机制，不代表任何真实平台的内部架构或线上成果。论文解读整理自公开开源项目并保留原始链接与归因，上线指标必须来自真实日志、基线与对照实验。
        </div>
      </section>
    </div>
  );
}

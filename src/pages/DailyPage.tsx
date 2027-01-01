import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Eye,
  RefreshCw,
  Sparkles,
  Timer,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { CHAPTER_BY_ID } from '../data';
import { routeToHash } from '../hooks/useHashRoute';
import type { MasteryStatus, RouteView } from '../types/guide';

type TimerOption = 0 | 120 | 300;

interface DailyPageProps {
  date?: string;
  mastery: Record<string, MasteryStatus>;
  onSetMastery: (questionId: string, status: MasteryStatus) => void;
  onNavigate: (route: RouteView) => void;
}

export function DailyPage({ date, mastery, onSetMastery, onNavigate }: DailyPageProps) {
  const { dailyEntries, latestDaily, questionById, paperById, loading } = useCatalog();
  const [timerSec, setTimerSec] = useState<TimerOption>(120);
  const [remaining, setRemaining] = useState<number>(120);
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState('');

  const activeEntry =
    (date ? dailyEntries.find((e) => e.date === date) : null) ?? latestDaily ?? null;
  const question = activeEntry ? questionById[activeEntry.questionId] : null;
  const sourcePaper = activeEntry?.paperId ? paperById[activeEntry.paperId] : null;
  const chapter = activeEntry ? CHAPTER_BY_ID[activeEntry.chapterId] : null;

  useEffect(() => {
    setRemaining(timerSec);
    setRevealed(false);
    setDraft('');
  }, [activeEntry?.date, activeEntry?.questionId, timerSec]);

  useEffect(() => {
    if (timerSec === 0 || revealed || !question) return;
    if (remaining <= 0) return;
    const t = window.setTimeout(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [timerSec, remaining, revealed, question]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading && !activeEntry) {
    return (
      <div className="empty-panel">
        <p className="prose">正在加载每日一题…</p>
      </div>
    );
  }

  if (!activeEntry || !question) {
    return (
      <div className="empty-panel">
        <h1 className="section-heading">暂无每日一题记录</h1>
        <p className="prose">请先运行 `pnpm sync` 生成当日论文同步与每日一题记录。</p>
      </div>
    );
  }

  const isExtracted = activeEntry.mode === 'paper-extracted';
  const currentMastery = mastery[question.id] ?? 'unseen';

  return (
    <div>
      <header className="page-header-block">
        <div className="badge-row">
          <span className="pill pill-outline tabular">
            <Calendar size={12} /> {activeEntry.date}
          </span>
          <span className={`pill ${isExtracted ? 'pill-ok' : 'pill-accent'}`}>
            {isExtracted ? <Sparkles size={12} /> : <RefreshCw size={12} />}
            {isExtracted ? '论文提炼新题' : '存量题库轮换'}
          </span>
          {chapter && <span className="pill pill-muted">{chapter.name}</span>}
          <span className="meta-line">方向：{activeEntry.direction}</span>
        </div>
        <h1 className="article-title">每日一题：{question.title}</h1>
        <p className="prose" style={{ maxWidth: '72ch' }}>
          每天自动评估最新抓取的 Agent 方向论文：若存在高价值且不与存量重复的新机制，则提炼新题入库；否则按去重轮换策略从存量题库抽题，保证不断档。
        </p>
      </header>

      <section className="decision-box" aria-label="今日出题决策说明">
        <div className="decision-header">
          <strong>出题决策透明记录</strong>
          <span className="meta-line tabular">
            已评估候选论文 {activeEntry.evaluatedPaperIds.length} 篇
          </span>
        </div>
        <p className="prose" style={{ fontSize: 'var(--text-sm)', maxWidth: 'none' }}>
          {activeEntry.decisionReason}
        </p>
        {activeEntry.evaluatedPaperIds.length > 0 && (
          <div className="chip-row" style={{ marginTop: 8 }}>
            <span className="meta-line" style={{ fontSize: '0.8rem' }}>
              候选论文：
            </span>
            {activeEntry.evaluatedPaperIds.map((pid) => {
              const p = paperById[pid];
              return (
                <a
                  key={pid}
                  href={routeToHash({ page: 'papers', paperId: pid })}
                  className="filter-chip"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'papers', paperId: pid });
                  }}
                >
                  <BookOpen size={11} /> {p ? `${p.arxivId ?? p.id}` : pid}
                </a>
              );
            })}
          </div>
        )}
        {sourcePaper && (
          <div className="daily-source-link-card">
            <div>
              <span className="meta-line">源自论文解读</span>
              <strong>{sourcePaper.title}</strong>
            </div>
            <a
              href={routeToHash({ page: 'papers', paperId: sourcePaper.id })}
              className="btn-secondary"
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'papers', paperId: sourcePaper.id });
              }}
            >
              阅读原文解读
              <ArrowRight size={14} />
            </a>
          </div>
        )}
      </section>

      <section className="drill-card" style={{ marginTop: 20 }}>
        <div className="meta-line tabular" style={{ justifyContent: 'space-between' }}>
          <span>
            {question.round} / 题号 {question.number}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <div className="segmented compact" role="group" aria-label="计时模式">
              {(
                [
                  { v: 0, label: '不限时' },
                  { v: 120, label: '2 分钟' },
                  { v: 300, label: '5 分钟' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.v}
                  type="button"
                  aria-pressed={timerSec === opt.v}
                  onClick={() => setTimerSec(opt.v)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {timerSec > 0 && (
              <span
                className={remaining <= 20 ? 'status-text-err' : ''}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Timer size={14} />
                剩余 {formatTime(remaining)}
              </span>
            )}
          </div>
        </div>

        <h2 className="section-heading">{question.original}</h2>

        <textarea
          className="note-textarea"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="先写下你的回答提纲：核心结论 → 关键机制 / 工程约束 → 边界与验收口径。"
          aria-label="每日一题作答草稿"
          style={{ minHeight: 120 }}
        />

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <button type="button" className="btn-primary" onClick={() => setRevealed(true)}>
            <Eye size={15} />
            {revealed ? '已展开参考结论' : '核对参考结论与解析'}
          </button>
          <a
            className="btn-secondary"
            href={routeToHash({ page: 'question', questionId: question.id })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'question', questionId: question.id });
            }}
          >
            查看完整深度笔记与实验
            <ArrowRight size={14} />
          </a>
        </div>

        {revealed && (
          <div className="drill-answer">
            <div className="thesis-box" style={{ margin: 0 }}>
              <span className="thesis-label">核心结论</span>
              {question.thesis}
            </div>

            <div>
              <h3 className="sub-heading">参考面试表达</h3>
              <p className="prose" style={{ marginTop: 6 }}>
                {question.speech}
              </p>
            </div>

            <div className="pitfall-box" style={{ marginTop: 0 }}>
              <strong>常见误区：</strong>
              {question.pitfall}
            </div>

            <div>
              <h3 className="sub-heading" style={{ marginBottom: 8 }}>
                高频追问自检
              </h3>
              <ul className="ordered-list" style={{ maxWidth: 'none' }}>
                {question.followups.map((f) => (
                  <li key={f.q}>
                    <strong>{f.q}</strong> {f.a}
                  </li>
                ))}
              </ul>
            </div>

            <div className="lab-controls">
              <span className="meta-line">更新本题掌握状态：</span>
              <div className="segmented compact" role="group" aria-label="标记掌握状态">
                {(
                  [
                    { value: 'unseen', label: '未学' },
                    { value: 'review', label: '待强化' },
                    { value: 'mastered', label: '已掌握' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={currentMastery === opt.value}
                    onClick={() => onSetMastery(question.id, opt.value)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="section-block">
        <div className="section-bar">
          <h2 className="section-heading">往期每日一题归档</h2>
          <span className="meta-line tabular">共 {dailyEntries.length} 天记录</span>
        </div>

        <div className="daily-archive-list">
          {dailyEntries.map((entry) => {
            const q = questionById[entry.questionId];
            const isSelected = entry.date === activeEntry.date;
            const status = mastery[entry.questionId] ?? 'unseen';
            return (
              <a
                key={entry.date}
                href={routeToHash({ page: 'daily', date: entry.date })}
                className={`daily-archive-row ${isSelected ? 'active' : ''}`}
                aria-current={isSelected ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'daily', date: entry.date });
                }}
              >
                <span className="daily-archive-date tabular">{entry.date}</span>
                <span
                  className={`pill ${entry.mode === 'paper-extracted' ? 'pill-ok' : 'pill-muted'}`}
                >
                  {entry.mode === 'paper-extracted' ? '论文新题' : '存量题库'}
                </span>
                <span className="daily-archive-title">
                  {q ? (
                    <>
                      <span className="tabular" style={{ color: 'var(--ink-muted)', marginRight: 6 }}>
                        {q.number}
                      </span>
                      {q.title}
                    </>
                  ) : (
                    entry.questionId
                  )}
                </span>
                <span className="daily-archive-dir">{entry.direction}</span>
                <span
                  className={`status-dot ${status}`}
                  aria-label={
                    status === 'mastered' ? '已掌握' : status === 'review' ? '待强化' : '未学'
                  }
                />
              </a>
            );
          })}
        </div>

        <div className="boundary-note" style={{ marginTop: 18 }}>
          <strong>自动更新规则：</strong>
          仓库内的 GitHub Actions 工作流每日自动同步三大开源站点的 Agent 论文解读；若配置了
          <code> LLM_API_KEY</code>，脚本会评估近 7 天未出题论文并执行去重与 8 分质量门禁，合格则入库为
          <code> P0X </code>
          拓展新题，不合格或未配置密钥时确定性地从存量题库轮换补位，确保每日不断更且不重复。
        </div>
      </section>
    </div>
  );
}

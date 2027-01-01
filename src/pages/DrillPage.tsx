import { useEffect, useMemo, useState } from 'react';
import { Eye, Shuffle, Timer } from 'lucide-react';
import { MetricsBuilderWidget } from '../components/MetricsBuilderWidget';
import { useCatalog } from '../context/CatalogContext';
import { routeToHash } from '../hooks/useHashRoute';
import type { MasteryStatus, RouteView } from '../types/guide';

type ScopeFilter = 'all' | 'round1' | 'round2' | 'paper' | 'pending';
type TimerOption = 0 | 120 | 300;

interface DrillPageProps {
  mastery: Record<string, MasteryStatus>;
  onSetMastery: (questionId: string, status: MasteryStatus) => void;
  onNavigate: (route: RouteView) => void;
}

export function DrillPage({ mastery, onSetMastery, onNavigate }: DrillPageProps) {
  const { allQuestions } = useCatalog();
  const [scope, setScope] = useState<ScopeFilter>('all');
  const [timerSec, setTimerSec] = useState<TimerOption>(120);
  const [remaining, setRemaining] = useState<number>(120);
  const [cursor, setCursor] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [draft, setDraft] = useState('');

  const pool = useMemo(() => {
    return allQuestions.filter((q) => {
      if (scope === 'round1') return q.roundGroup === 'round1';
      if (scope === 'round2') return q.roundGroup === 'round2';
      if (scope === 'paper') return q.roundGroup === 'paper';
      if (scope === 'pending') return mastery[q.id] !== 'mastered';
      return true;
    });
  }, [allQuestions, scope, mastery]);

  const current = pool.length > 0 ? pool[cursor % pool.length] : null;

  useEffect(() => {
    setRemaining(timerSec);
    setRevealed(false);
    setDraft('');
  }, [current?.id, timerSec]);

  useEffect(() => {
    if (timerSec === 0 || revealed || !current) return;
    if (remaining <= 0) return;
    const t = window.setTimeout(() => setRemaining((r) => Math.max(0, r - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [timerSec, remaining, revealed, current]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleNext = (random: boolean) => {
    if (pool.length <= 1) return;
    if (random) {
      let next = Math.floor(Math.random() * pool.length);
      if (next === cursor % pool.length) next = (next + 1) % pool.length;
      setCursor(next);
    } else {
      setCursor((c) => (c + 1) % pool.length);
    }
  };

  return (
    <div>
      <header className="page-header-block">
        <h1 className="article-title">面试演练工作台</h1>
        <p className="prose">
          先在无提示状态下写出核心骨架，再核对参考结论、避坑要点与追问，最后顺手标记本题掌握度。
        </p>
      </header>

      <div className="filter-toolbar">
        <div className="segmented compact" role="group" aria-label="演练题目范围">
          {(
            [
              { v: 'all', label: '全部' },
              { v: 'round1', label: '一面' },
              { v: 'round2', label: '二面' },
              { v: 'paper', label: '论文新题' },
              { v: 'pending', label: '未掌握' },
            ] as const
          ).map((item) => (
            <button
              key={item.v}
              type="button"
              aria-pressed={scope === item.v}
              onClick={() => {
                setScope(item.v);
                setCursor(0);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="segmented compact" role="group" aria-label="计时模式">
          {(
            [
              { v: 0, label: '不限时' },
              { v: 120, label: '2 分钟' },
              { v: 300, label: '5 分钟' },
            ] as const
          ).map((item) => (
            <button
              key={item.v}
              type="button"
              aria-pressed={timerSec === item.v}
              onClick={() => setTimerSec(item.v)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {!current ? (
        <div className="drill-card">
          <p className="prose">当前筛选范围已全部标记为掌握，切换到“全部”可继续抽题巩固。</p>
        </div>
      ) : (
        <div className="drill-card">
          <div className="meta-line tabular" style={{ justifyContent: 'space-between' }}>
            <span>
              {current.round} / 题池 {(cursor % pool.length) + 1}/{pool.length}
            </span>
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

          <h2 className="section-heading">{current.original}</h2>

          <textarea
            className="note-textarea"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="先按“核心结论 → 关键机制 / 约束 → 边界与验证”写下你的回答提纲。"
            aria-label="演练作答草稿"
            style={{ minHeight: 120 }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
            <button type="button" className="btn-primary" onClick={() => setRevealed(true)}>
              <Eye size={15} />
              核对参考结论与避坑
            </button>
            <button type="button" className="btn-secondary" onClick={() => handleNext(false)}>
              下一题
            </button>
            <button type="button" className="btn-secondary" onClick={() => handleNext(true)}>
              <Shuffle size={14} />
              随机抽题
            </button>
            <a
              className="text-action-btn"
              style={{ marginLeft: 'auto' }}
              href={routeToHash({ page: 'question', questionId: current.id })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'question', questionId: current.id });
              }}
            >
              查看完整笔记与实验
            </a>
          </div>

          {revealed && (
            <div className="drill-answer">
              <div className="thesis-box" style={{ margin: 0 }}>
                <span className="thesis-label">核心结论</span>
                {current.thesis}
              </div>

              <div>
                <h3 className="sub-heading">参考面试表达</h3>
                <p className="prose" style={{ marginTop: 6 }}>
                  {current.speech}
                </p>
              </div>

              <div className="pitfall-box" style={{ marginTop: 0 }}>
                <strong>常见误区：</strong>
                {current.pitfall}
              </div>

              <div>
                <h3 className="sub-heading" style={{ marginBottom: 8 }}>
                  高频追问自检
                </h3>
                <ul className="ordered-list" style={{ maxWidth: 'none' }}>
                  {current.followups.map((f) => (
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
                      { value: 'review', label: '待强化' },
                      { value: 'mastered', label: '已掌握' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={mastery[current.id] === opt.value}
                      onClick={() => onSetMastery(current.id, opt.value)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <section className="section-block">
        <MetricsBuilderWidget />
      </section>
    </div>
  );
}

import { useRef, useState } from 'react';
import { Calendar, Download, Sparkles, Upload } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { CHAPTERS } from '../data';
import { routeToHash } from '../hooks/useHashRoute';
import type { MasteryStatus, RouteView } from '../types/guide';

type SidebarFilter = 'all' | 'round1' | 'round2' | 'paper' | 'pending';

interface SidebarProps {
  route: RouteView;
  open: boolean;
  mastery: Record<string, MasteryStatus>;
  onNavigate: (route: RouteView) => void;
  onClose: () => void;
  onExport: () => void;
  onImport: (text: string) => boolean;
}

const FILTER_OPTIONS: { value: SidebarFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'round1', label: '一面' },
  { value: 'round2', label: '二面' },
  { value: 'paper', label: '论文' },
  { value: 'pending', label: '待学' },
];

const MOBILE_NAV: { key: RouteView['page']; label: string; route: RouteView }[] = [
  { key: 'overview', label: '导读总览', route: { page: 'overview' } },
  { key: 'daily', label: '每日一题', route: { page: 'daily' } },
  { key: 'papers', label: '论文解读', route: { page: 'papers' } },
  { key: 'labs', label: '交互实验室', route: { page: 'labs', labId: 'reasoning' } },
  { key: 'drill', label: '面试演练', route: { page: 'drill' } },
  { key: 'sources', label: '原始资料', route: { page: 'sources' } },
];

export function Sidebar({
  route,
  open,
  mastery,
  onNavigate,
  onClose,
  onExport,
  onImport,
}: SidebarProps) {
  const { allQuestions, questionById, getChapterQuestionIds, latestDaily } = useCatalog();
  const [filter, setFilter] = useState<SidebarFilter>('all');
  const [importMsg, setImportMsg] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);

  const masteredCount = allQuestions.filter((q) => mastery[q.id] === 'mastered').length;
  const pct = allQuestions.length > 0 ? Math.round((masteredCount / allQuestions.length) * 100) : 0;

  const activeQuestionId = route.page === 'question' ? route.questionId : null;
  const dailyQuestion = latestDaily ? questionById[latestDaily.questionId] : null;
  const dailyStatus = dailyQuestion ? (mastery[dailyQuestion.id] ?? 'unseen') : 'unseen';

  const visibleGroups = CHAPTERS.map((chapter) => {
    const items = getChapterQuestionIds(chapter.id)
      .map((id) => questionById[id])
      .filter((q): q is NonNullable<typeof q> => Boolean(q))
      .filter((q) => {
        if (filter === 'round1') return q.roundGroup === 'round1';
        if (filter === 'round2') return q.roundGroup === 'round2';
        if (filter === 'paper') return q.roundGroup === 'paper';
        if (filter === 'pending') return mastery[q.id] !== 'mastered';
        return true;
      });
    return { chapter, items };
  }).filter((group) => group.items.length > 0);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImport(String(reader.result ?? ''));
      setImportMsg(ok ? '进度已导入' : '文件格式无效');
      window.setTimeout(() => setImportMsg(''), 2400);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <>
      {open && <div className="scrim" onClick={onClose} aria-hidden="true" />}
      <aside id="guide-sidebar" className={`sidebar ${open ? 'open' : ''}`} aria-label="章节目录与导航">
        <div className="sidebar-mobile-nav" aria-label="移动端主导航">
          {MOBILE_NAV.map((item) => {
            const active = route.page === item.key;
            return (
              <a
                key={item.key}
                href={routeToHash(item.route)}
                className={`sidebar-mobile-link ${active ? 'active' : ''}`}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.route);
                  onClose();
                }}
              >
                {item.label}
              </a>
            );
          })}
        </div>

        <div className="sidebar-controls">
          <div className="segmented" role="group" aria-label="筛选题目">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={filter === opt.value}
                onClick={() => setFilter(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {latestDaily && dailyQuestion && (
            <a
              href={routeToHash({ page: 'daily', date: latestDaily.date })}
              className={`sidebar-daily-pin ${route.page === 'daily' ? 'active' : ''}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'daily', date: latestDaily.date });
                onClose();
              }}
            >
              <div className="sidebar-daily-top">
                <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Calendar size={11} />
                  今日一题 · {latestDaily.date.slice(5)}
                </span>
                <span
                  className={`pill compact-pill ${
                    latestDaily.mode === 'paper-extracted' ? 'pill-ok' : 'pill-muted'
                  }`}
                >
                  {latestDaily.mode === 'paper-extracted' && <Sparkles size={10} />}
                  {latestDaily.mode === 'paper-extracted' ? '论文新题' : '存量'}
                </span>
              </div>
              <div className="sidebar-daily-title">
                <span>{dailyQuestion.title}</span>
                <span className={`status-dot ${dailyStatus}`} aria-hidden="true" />
              </div>
            </a>
          )}
        </div>

        <nav className="sidebar-scroll" aria-label="题目列表">
          {visibleGroups.length === 0 ? (
            <div className="sidebar-empty">当前筛选条件下没有匹配题目。</div>
          ) : (
            visibleGroups.map(({ chapter, items }) => (
              <div className="sidebar-group" key={chapter.id}>
                <div className="sidebar-group-title">
                  <span>{chapter.name}</span>
                  <span className="tabular">{items.length}</span>
                </div>
                {items.map((q) => {
                  const status = mastery[q.id] ?? 'unseen';
                  const active = activeQuestionId === q.id;
                  const isPaper = q.roundGroup === 'paper';
                  return (
                    <a
                      key={q.id}
                      href={routeToHash({ page: 'question', questionId: q.id })}
                      className={`sidebar-link ${active ? 'active' : ''}`}
                      aria-current={active ? 'page' : undefined}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'question', questionId: q.id });
                        onClose();
                      }}
                    >
                      <span className={`sidebar-num tabular ${isPaper ? 'paper-num' : ''}`}>
                        {q.number}
                      </span>
                      <span className="sidebar-text">{q.title}</span>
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
            ))
          )}
        </nav>

        <div className="sidebar-footer">
          <div className="progress-row tabular">
            <span>学习进度</span>
            <span>
              {masteredCount}/{allQuestions.length}（{pct}%）
            </span>
          </div>
          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
          <div className="sidebar-data-actions">
            <button type="button" className="text-action-btn" onClick={onExport}>
              <Download size={13} />
              导出进度
            </button>
            <button
              type="button"
              className="text-action-btn"
              onClick={() => fileRef.current?.click()}
            >
              <Upload size={13} />
              导入
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={handleFileChange}
            />
          </div>
          {importMsg && <div style={{ marginTop: 6 }}>{importMsg}</div>}
        </div>
      </aside>
    </>
  );
}

import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { CHAPTERS, QUESTION_BY_ID, QUESTIONS } from '../data';
import { routeToHash } from '../hooks/useHashRoute';
import type { MasteryStatus, RouteView } from '../types/guide';

type SidebarFilter = 'all' | 'round1' | 'round2' | 'pending';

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
  { value: 'pending', label: '待学' },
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
  const [filter, setFilter] = useState<SidebarFilter>('all');
  const [importMsg, setImportMsg] = useState<string>('');
  const fileRef = useRef<HTMLInputElement>(null);

  const masteredCount = QUESTIONS.filter((q) => mastery[q.id] === 'mastered').length;
  const pct = Math.round((masteredCount / QUESTIONS.length) * 100);

  const activeQuestionId = route.page === 'question' ? route.questionId : null;

  const visibleGroups = CHAPTERS.map((chapter) => {
    const items = chapter.ids
      .map((id) => QUESTION_BY_ID[id])
      .filter((q) => {
        if (filter === 'round1') return q.roundGroup === 'round1';
        if (filter === 'round2') return q.roundGroup === 'round2';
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
      <aside id="guide-sidebar" className={`sidebar ${open ? 'open' : ''}`} aria-label="22 题章节目录">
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
        </div>

        <nav className="sidebar-scroll" aria-label="题目列表">
          {visibleGroups.length === 0 ? (
            <div className="sidebar-empty">当前筛选条件下没有待学习题目。</div>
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
                      <span className="sidebar-num tabular">{q.number}</span>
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
              {masteredCount}/{QUESTIONS.length}（{pct}%）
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

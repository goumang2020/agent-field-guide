import { useEffect, useState } from 'react';
import { SearchModal } from './components/SearchModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { useCatalog } from './context/CatalogContext';
import { useHashRoute } from './hooks/useHashRoute';
import { useStudyState } from './hooks/useStudyState';
import { DailyPage } from './pages/DailyPage';
import { DrillPage } from './pages/DrillPage';
import { LabsHubPage } from './pages/LabsHubPage';
import { OverviewPage } from './pages/OverviewPage';
import { PapersPage } from './pages/PapersPage';
import { QuestionPage } from './pages/QuestionPage';
import { SourcesPage } from './pages/SourcesPage';

export default function App() {
  const { route, navigate } = useHashRoute();
  const { allQuestions, questionById, getQuestionIndex, latestDaily, paperById } = useCatalog();
  const { state, setMastery, setNote, toggleTheme, exportJson, importJson } = useStudyState();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const masteredCount = allQuestions.filter((q) => state.mastery[q.id] === 'mastered').length;
  const dailyUnread = Boolean(
    latestDaily && state.mastery[latestDaily.questionId] !== 'mastered',
  );

  useEffect(() => {
    const title =
      route.page === 'overview'
        ? 'Agent 工程导读：面试研究、论文解读与交互实验室'
        : route.page === 'daily'
          ? '每日一题 · Agent 工程导读'
          : route.page === 'papers'
            ? route.paperId && paperById[route.paperId]
              ? `${paperById[route.paperId].title} · 论文解读`
              : '前沿论文解读 · Agent 工程导读'
            : route.page === 'labs'
              ? '交互实验室 · Agent 工程导读'
              : route.page === 'drill'
                ? '面试演练 · Agent 工程导读'
                : route.page === 'sources'
                  ? '原始资料 · Agent 工程导读'
                  : `${questionById[route.questionId]?.title ?? '题目精读'} · Agent 工程导读`;
    document.title = title;
  }, [route, questionById, paperById]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((open) => !open);
        return;
      }

      if (e.key === '/' && !isEditable && !searchOpen) {
        e.preventDefault();
        setSearchOpen(true);
        return;
      }

      if (e.key === 'Escape') {
        setMenuOpen(false);
        setSearchOpen(false);
        return;
      }

      if (route.page === 'question' && !isEditable && !searchOpen) {
        const idx = getQuestionIndex(route.questionId);
        if (idx !== -1) {
          if (e.key === 'ArrowLeft' && idx > 0) {
            navigate({ page: 'question', questionId: allQuestions[idx - 1].id });
          } else if (e.key === 'ArrowRight' && idx < allQuestions.length - 1) {
            navigate({ page: 'question', questionId: allQuestions[idx + 1].id });
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [route, searchOpen, navigate, allQuestions, getQuestionIndex]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        跳到正文
      </a>

      <TopBar
        route={route}
        theme={state.theme}
        masteredCount={masteredCount}
        totalCount={allQuestions.length}
        dailyUnread={dailyUnread}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((o) => !o)}
        onToggleTheme={toggleTheme}
        onOpenSearch={() => setSearchOpen(true)}
        onNavigate={(r) => {
          navigate(r);
          setMenuOpen(false);
        }}
      />

      <div className="workspace-body">
        <Sidebar
          route={route}
          open={menuOpen}
          mastery={state.mastery}
          onNavigate={navigate}
          onClose={() => setMenuOpen(false)}
          onExport={exportJson}
          onImport={importJson}
        />

        <div className="main-area">
          <main id="main-content" className="main-container" tabIndex={-1}>
            {route.page === 'overview' && (
              <OverviewPage mastery={state.mastery} onNavigate={navigate} />
            )}

            {route.page === 'daily' && (
              <DailyPage
                date={route.date}
                mastery={state.mastery}
                onSetMastery={setMastery}
                onNavigate={navigate}
              />
            )}

            {route.page === 'papers' && (
              <PapersPage paperId={route.paperId} onNavigate={navigate} />
            )}

            {route.page === 'question' && (
              <QuestionPage
                questionId={route.questionId}
                mastery={state.mastery[route.questionId] ?? 'unseen'}
                note={state.notes[route.questionId] ?? ''}
                onSetMastery={(status) => setMastery(route.questionId, status)}
                onSetNote={(content) => setNote(route.questionId, content)}
                onNavigate={navigate}
              />
            )}

            {route.page === 'labs' && <LabsHubPage labId={route.labId} onNavigate={navigate} />}

            {route.page === 'drill' && (
              <DrillPage mastery={state.mastery} onSetMastery={setMastery} onNavigate={navigate} />
            )}

            {route.page === 'sources' && <SourcesPage onNavigate={navigate} />}
          </main>

          <footer className="site-footer">
            <span>以原始论文与官方文档为依据；前沿解读保留上游开源项目归因。</span>
            <span>核心题库基线：2026-09-20 · 动态同步：每日自动更新</span>
          </footer>
        </div>
      </div>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={navigate} />
    </div>
  );
}

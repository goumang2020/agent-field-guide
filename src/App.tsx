import { useEffect, useState } from 'react';
import { SearchModal } from './components/SearchModal';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { getQuestionIndex, QUESTIONS } from './data';
import { useHashRoute } from './hooks/useHashRoute';
import { useStudyState } from './hooks/useStudyState';
import { DrillPage } from './pages/DrillPage';
import { LabsHubPage } from './pages/LabsHubPage';
import { OverviewPage } from './pages/OverviewPage';
import { QuestionPage } from './pages/QuestionPage';
import { SourcesPage } from './pages/SourcesPage';

export default function App() {
  const { route, navigate } = useHashRoute();
  const { state, setMastery, setNote, toggleTheme, exportJson, importJson } = useStudyState();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const masteredCount = QUESTIONS.filter((q) => state.mastery[q.id] === 'mastered').length;

  useEffect(() => {
    const title =
      route.page === 'overview'
        ? 'Agent 工程导读：22 题研究与交互实验室'
        : route.page === 'labs'
          ? '交互实验室 · Agent 工程导读'
          : route.page === 'drill'
            ? '面试演练 · Agent 工程导读'
            : route.page === 'sources'
              ? '原始资料 · Agent 工程导读'
              : `${QUESTIONS[getQuestionIndex(route.questionId)]?.title ?? ''} · Agent 工程导读`;
    document.title = title;
  }, [route]);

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
        if (e.key === 'ArrowLeft' && idx > 0) {
          navigate({ page: 'question', questionId: QUESTIONS[idx - 1].id });
        } else if (e.key === 'ArrowRight' && idx < QUESTIONS.length - 1) {
          navigate({ page: 'question', questionId: QUESTIONS[idx + 1].id });
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [route, searchOpen, navigate]);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        跳到正文
      </a>

      <TopBar
        route={route}
        theme={state.theme}
        masteredCount={masteredCount}
        totalCount={QUESTIONS.length}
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
            <span>以原始论文与官方文档为依据；示例不代表真实项目成绩。</span>
            <span>内容核对基线：2026-09-20</span>
          </footer>
        </div>
      </div>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={navigate} />
    </div>
  );
}

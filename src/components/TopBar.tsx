import { Menu, Moon, Search, Sun } from 'lucide-react';
import type { RouteView, ThemeMode } from '../types/guide';
import { routeToHash } from '../hooks/useHashRoute';

interface TopBarProps {
  route: RouteView;
  theme: ThemeMode;
  masteredCount: number;
  totalCount: number;
  dailyUnread: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onNavigate: (route: RouteView) => void;
}

const NAV_ITEMS: {
  key: 'overview' | 'daily' | 'papers' | 'labs' | 'drill' | 'sources';
  label: string;
  route: RouteView;
}[] = [
  { key: 'overview', label: '导读总览', route: { page: 'overview' } },
  { key: 'daily', label: '每日一题', route: { page: 'daily' } },
  { key: 'papers', label: '论文解读', route: { page: 'papers' } },
  { key: 'labs', label: '交互实验室', route: { page: 'labs', labId: 'reasoning' } },
  { key: 'drill', label: '面试演练', route: { page: 'drill' } },
  { key: 'sources', label: '原始资料', route: { page: 'sources' } },
];

export function TopBar({
  route,
  theme,
  masteredCount,
  totalCount,
  dailyUnread,
  menuOpen,
  onToggleMenu,
  onToggleTheme,
  onOpenSearch,
  onNavigate,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="mobile-menu-btn"
          aria-label="展开或收起目录"
          aria-expanded={menuOpen}
          aria-controls="guide-sidebar"
          onClick={onToggleMenu}
        >
          <Menu size={18} />
        </button>
        <a
          className="brand-wordmark"
          href={routeToHash({ page: 'overview' })}
          onClick={(e) => {
            e.preventDefault();
            onNavigate({ page: 'overview' });
          }}
        >
          <span className="brand-mark" aria-hidden="true">
            A
          </span>
          <span>Agent 工程导读</span>
        </a>
      </div>

      <nav className="topbar-nav" aria-label="主导航">
        {NAV_ITEMS.map((item) => {
          const isActive =
            route.page === item.key || (item.key === 'overview' && route.page === 'question');
          return (
            <a
              key={item.key}
              className={`topbar-nav-link ${isActive ? 'active' : ''}`}
              href={routeToHash(item.route)}
              aria-current={isActive ? 'page' : undefined}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(item.route);
              }}
            >
              {item.label}
              {item.key === 'daily' && dailyUnread && (
                <span className="nav-unread-dot" aria-label="今日一题未掌握" />
              )}
            </a>
          );
        })}
      </nav>

      <div className="topbar-right">
        <button
          type="button"
          className="search-trigger"
          aria-label="全局检索（快捷键 Command+K）"
          onClick={onOpenSearch}
        >
          <Search size={15} />
          <span>检索</span>
          <span className="search-kbd">⌘K</span>
        </button>
        <span className="mastery-readout tabular" aria-label={`已掌握 ${masteredCount} / ${totalCount} 题`}>
          已掌握 <strong>{masteredCount}</strong>/{totalCount}
        </span>
        <button
          type="button"
          className="icon-btn"
          aria-label={theme === 'light' ? '切换深色工程蓝图主题' : '切换浅色精印纸主题'}
          onClick={onToggleTheme}
        >
          {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
        </button>
      </div>
    </header>
  );
}

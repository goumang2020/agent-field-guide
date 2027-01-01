import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { getQuestionsBySource, SOURCE_LIST } from '../data';
import { routeToHash } from '../hooks/useHashRoute';
import type { RouteView, SourceType } from '../types/guide';

type TypeFilter = '全部' | SourceType;

const TYPE_OPTIONS: TypeFilter[] = ['全部', '原始论文', '研究论文', '官方文档', '工程资料'];

interface SourcesPageProps {
  onNavigate: (route: RouteView) => void;
}

export function SourcesPage({ onNavigate }: SourcesPageProps) {
  const { sourceStats } = useCatalog();
  const [filter, setFilter] = useState<TypeFilter>('全部');

  const items = SOURCE_LIST.filter((s) => filter === '全部' || s.type === filter);

  return (
    <div>
      <header className="page-header-block">
        <h1 className="article-title">回到原始资料</h1>
        <p className="prose">
          论文用来理解机制与实验边界，官方文档用来核对接口和运行语义。导读中的架构建议是工程综合判断，上线前需结合所用版本与业务任务实测验证。
        </p>
      </header>

      <div className="filter-toolbar">
        <div className="segmented compact" role="group" aria-label="按资料类型筛选">
          {TYPE_OPTIONS.map((t) => (
            <button key={t} type="button" aria-pressed={filter === t} onClick={() => setFilter(t)}>
              {t}
            </button>
          ))}
        </div>
        <span className="meta-line tabular">
          显示 {items.length} / {SOURCE_LIST.length} 篇
        </span>
      </div>

      <div className="sources-grid">
        {items.map((src) => {
          const citing = getQuestionsBySource(src.id);
          return (
            <article className="source-item" key={src.id}>
              <div>
                <div className="source-item-meta">{src.type}</div>
                <h2 className="sub-heading" style={{ marginTop: 4 }}>
                  <a href={src.url} target="_blank" rel="noopener noreferrer">
                    {(() => {
                      const parts = src.title.split(' ');
                      const tail = parts.pop() ?? '';
                      return (
                        <>
                          {parts.length > 0 ? `${parts.join(' ')} ` : ''}
                          <span style={{ whiteSpace: 'nowrap' }}>
                            {tail} <ExternalLink size={13} style={{ verticalAlign: 'middle' }} />
                          </span>
                        </>
                      );
                    })()}
                  </a>
                </h2>
                <p className="prose" style={{ marginTop: 6, fontSize: 'var(--text-sm)' }}>
                  {src.note}
                </p>
              </div>
              <div className="route-links">
                <span className="meta-line">引用题号：</span>
                {citing.map((q) => (
                  <a
                    key={q.id}
                    href={routeToHash({ page: 'question', questionId: q.id })}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'question', questionId: q.id });
                    }}
                  >
                    <span className="tabular">{q.number}</span> {q.title}
                  </a>
                ))}
              </div>
            </article>
          );
        })}
      </div>

      {sourceStats.length > 0 && (
        <section className="section-block">
          <div className="section-bar">
            <h2 className="section-heading">动态论文解读上游开源项目</h2>
            <span className="meta-line">自动抓取并保留原文链接与归因</span>
          </div>
          <div className="sources-grid">
            {sourceStats.map((st) => (
              <article className="source-item" key={st.sourceId}>
                <div>
                  <div className="source-item-meta tabular">
                    GitHub Pages / 最近收录 {st.count} 篇
                  </div>
                  <h3 className="sub-heading" style={{ marginTop: 4 }}>
                    <a href={st.siteUrl} target="_blank" rel="noopener noreferrer">
                      {st.sourceName} <ExternalLink size={13} style={{ verticalAlign: 'middle' }} />
                    </a>
                  </h3>
                  <p className="prose" style={{ marginTop: 6, fontSize: 'var(--text-sm)' }}>
                    仓库：<code>{st.repo}</code>；内容与观点归原作者及上游社区维护者所有。
                  </p>
                </div>
                <div className="route-links">
                  <a href={`https://github.com/${st.repo}`} target="_blank" rel="noopener noreferrer">
                    查看 GitHub 仓库 <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

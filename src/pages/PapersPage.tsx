import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Code2,
  ExternalLink,
  Flame,
  FlaskConical,
  Search,
  Sparkles,
  Star,
  ThumbsUp,
} from 'lucide-react';
import { PaperBlockRenderer } from '../components/PaperBlockRenderer';
import { useCatalog } from '../context/CatalogContext';
import { CHAPTER_BY_ID, CHAPTERS, LAB_BY_ID } from '../data';
import { routeToHash } from '../hooks/useHashRoute';
import type { PaperDetail, RouteView } from '../types/guide';

type DepthFilter = 'all' | 'deep' | 'structured' | 'extracted';

interface PapersPageProps {
  paperId?: string;
  onNavigate: (route: RouteView) => void;
}

const DEPTH_OPTIONS: { value: DepthFilter; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'deep', label: '深度长文' },
  { value: 'structured', label: '结构化速览' },
  { value: 'extracted', label: '已提炼题目' },
];

function formatSyncTime(iso: string): string {
  if (!iso) return '尚未同步';
  return iso.slice(0, 10);
}

function PaperDetailView({
  paperId,
  onNavigate,
}: {
  paperId: string;
  onNavigate: (route: RouteView) => void;
}) {
  const { paperById, questionById, loadPaperDetail, loading } = useCatalog();
  const [detail, setDetail] = useState<PaperDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(true);

  const meta = paperById[paperId];

  useEffect(() => {
    let active = true;
    setDetailLoading(true);
    loadPaperDetail(paperId).then((res) => {
      if (!active) return;
      setDetail(res);
      setDetailLoading(false);
    });
    return () => {
      active = false;
    };
  }, [paperId, loadPaperDetail]);

  const current = detail ?? meta;
  const chapter = current ? CHAPTER_BY_ID[current.chapterId] : undefined;
  const derivedQuestion = current?.derivedQuestionId ? questionById[current.derivedQuestionId] : undefined;
  const primaryLab = chapter ? LAB_BY_ID[chapter.primaryLabId] : undefined;

  const tocItems = useMemo(() => {
    if (!detail) return [];
    const headings = detail.blocks
      .filter((b): b is Extract<typeof b, { kind: 'heading' }> => b.kind === 'heading' && b.level === 2)
      .map((h) => ({ id: h.id, label: h.text }));
    return [
      ...headings,
      ...(detail.relatedQuestionIds.length > 0 || primaryLab
        ? [{ id: 'paper-related', label: '关联题目与实验' }]
        : []),
    ];
  }, [detail, primaryLab]);

  if ((loading || detailLoading) && !current) {
    return (
      <div className="empty-panel">
        <p className="prose">正在加载论文解读内容…</p>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="empty-panel">
        <h1 className="section-heading">未找到对应论文解读</h1>
        <p className="prose">该论文可能已被归档移除，或链接参数有误。</p>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => onNavigate({ page: 'papers' })}
        >
          <ArrowLeft size={15} />
          返回论文列表
        </button>
      </div>
    );
  }

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const hasBothBriefAndRichBlocks =
    current.depth === 'deep' && detail?.structuredBrief && (detail.structuredBrief.motivation || detail.structuredBrief.result);

  return (
    <div className="article-layout">
      <article className="article-main">
        <div style={{ marginBottom: 18 }}>
          <a
            href={routeToHash({ page: 'papers' })}
            className="text-action-btn"
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'papers' });
            }}
          >
            <ArrowLeft size={14} />
            返回前沿论文解读
          </a>
        </div>

        <header className="paper-detail-header">
          <div className="badge-row">
            <span className={`pill ${current.depth === 'deep' ? 'pill-accent' : 'pill-muted'}`}>
              {current.depth === 'deep' ? '深度长文解读' : '结构化速览'}
            </span>
            {chapter && <span className="pill pill-outline">{chapter.name}</span>}
            {typeof current.heatScore === 'number' && (
              <span className="pill pill-warn tabular">
                <Flame size={12} /> 热度 {current.heatScore.toFixed(1)}
              </span>
            )}
            {typeof current.githubStars === 'number' && current.githubStars > 0 && (
              <span className="pill pill-muted tabular">
                <Star size={12} /> {current.githubStars}
              </span>
            )}
            {typeof current.hfUpvotes === 'number' && current.hfUpvotes > 0 && (
              <span className="pill pill-muted tabular">
                <ThumbsUp size={12} /> {current.hfUpvotes}
              </span>
            )}
          </div>

          <h1 className="article-title">{current.title}</h1>
          {current.englishTitle && current.englishTitle !== current.title && (
            <p className="paper-en-subtitle">{current.englishTitle}</p>
          )}

          <div className="meta-line tabular">
            <span>{current.date}</span>
            {current.arxivId && (
              <>
                <span>/</span>
                <span>arXiv:{current.arxivId}</span>
              </>
            )}
            {current.topic && (
              <>
                <span>/</span>
                <span>{current.topic}</span>
              </>
            )}
          </div>

          {(current.authors.length > 0 || current.affiliation) && (
            <div className="paper-authors-line">
              {current.authors.length > 0 && <span>作者：{current.authors.slice(0, 8).join('、')}{current.authors.length > 8 ? ' 等' : ''}</span>}
              {current.affiliation && <span>机构：{current.affiliation}</span>}
            </div>
          )}

          <div className="paper-action-links">
            {current.arxivUrl && (
              <a className="btn-primary" href={current.arxivUrl} target="_blank" rel="noopener noreferrer">
                arXiv 论文 <ExternalLink size={14} />
              </a>
            )}
            {current.sources.map((src) => (
              <a
                key={src.sourceId}
                className="btn-secondary"
                href={src.siteUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {src.sourceName} 原站 <ExternalLink size={13} />
              </a>
            ))}
            {current.codeRepos.slice(0, 1).map((repoUrl) => (
              <a
                key={repoUrl}
                className="btn-secondary"
                href={repoUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Code2 size={14} /> 开源代码
              </a>
            ))}
          </div>
        </header>

        <div className="callout-box attribution-box">
          <span className="callout-label">上游开源归因</span>
          <p className="prose" style={{ fontSize: 'var(--text-sm)', maxWidth: 'none' }}>
            本文解读整理自公开开源项目{' '}
            {current.sources.map((src, idx) => (
              <span key={src.sourceId}>
                {idx > 0 ? '、' : ''}
                <a href={src.siteUrl} target="_blank" rel="noopener noreferrer">
                  {src.sourceName}（{src.repo}）
                </a>
              </span>
            ))}
            ；原文观点、数据与配图版权归原论文作者及上游维护者所有。
          </p>
        </div>

        {derivedQuestion && (
          <div className="derived-question-banner">
            <div className="derived-question-copy">
              <div className="badge-row">
                <span className="pill pill-ok">
                  <Sparkles size={12} /> 已提炼为题库新题 · {derivedQuestion.number}
                </span>
                {derivedQuestion.direction && (
                  <span className="meta-line">{derivedQuestion.direction}</span>
                )}
              </div>
              <h2 className="sub-heading">{derivedQuestion.title}</h2>
              <p className="prose" style={{ fontSize: 'var(--text-sm)', maxWidth: 'none' }}>
                {derivedQuestion.original}
              </p>
            </div>
            <a
              className="btn-primary"
              href={routeToHash({ page: 'question', questionId: derivedQuestion.id })}
              onClick={(e) => {
                e.preventDefault();
                onNavigate({ page: 'question', questionId: derivedQuestion.id });
              }}
            >
              进入题目精读与演练
              <ArrowRight size={15} />
            </a>
          </div>
        )}

        {current.summary && (
          <div className="thesis-box">
            <span className="thesis-label">核心摘要</span>
            {current.summary}
          </div>
        )}

        {hasBothBriefAndRichBlocks && detail?.structuredBrief && (
          <section className="article-section">
            <h2 className="section-heading" style={{ marginBottom: 12 }}>
              社区热度与结构化速览（来自 Daily arXiv AI Enhanced）
            </h2>
            <div className="brief-grid">
              {detail.structuredBrief.motivation && (
                <div className="brief-card">
                  <strong>研究动机</strong>
                  <p>{detail.structuredBrief.motivation}</p>
                </div>
              )}
              {detail.structuredBrief.method && (
                <div className="brief-card">
                  <strong>核心方法</strong>
                  <p>{detail.structuredBrief.method}</p>
                </div>
              )}
              {detail.structuredBrief.result && (
                <div className="brief-card">
                  <strong>实验结果</strong>
                  <p>{detail.structuredBrief.result}</p>
                </div>
              )}
              {detail.structuredBrief.conclusion && (
                <div className="brief-card">
                  <strong>结论与边界</strong>
                  <p>{detail.structuredBrief.conclusion}</p>
                </div>
              )}
            </div>
          </section>
        )}

        <section className="article-section">
          {detailLoading ? (
            <p className="prose">正在加载正文…</p>
          ) : detail && detail.blocks.length > 0 ? (
            <PaperBlockRenderer blocks={detail.blocks} />
          ) : (
            <p className="prose">暂无可扩展正文，请点击上方“原站”按钮阅读完整解析。</p>
          )}
        </section>

        <section className="article-section" id="paper-related">
          <h2 className="section-heading" style={{ marginBottom: 12 }}>
            关联工程题目与交互实验室
          </h2>
          <div className="paper-related-grid">
            {detail?.relatedQuestionIds.map((qId) => {
              const q = questionById[qId];
              if (!q) return null;
              return (
                <a
                  key={q.id}
                  className="paper-related-card"
                  href={routeToHash({ page: 'question', questionId: q.id })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'question', questionId: q.id });
                  }}
                >
                  <span className="meta-line tabular">
                    {q.round} / {CHAPTER_BY_ID[q.chapterId]?.name}
                  </span>
                  <strong>{q.title}</strong>
                </a>
              );
            })}
          </div>
          {primaryLab && (
            <div style={{ marginTop: 14 }}>
              <a
                href={routeToHash({ page: 'labs', labId: primaryLab.id })}
                className="btn-secondary"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate({ page: 'labs', labId: primaryLab.id });
                }}
              >
                <FlaskConical size={15} />
                打开配套实验室：{primaryLab.shortTitle}
              </a>
            </div>
          )}
        </section>
      </article>

      {tocItems.length > 0 && (
        <aside className="toc" aria-label="本文章节导航">
          <div className="toc-title">本文目录</div>
          {tocItems.map((item) => (
            <button
              key={item.id}
              type="button"
              className="toc-btn"
              onClick={() => scrollToSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </aside>
      )}
    </div>
  );
}

export function PapersPage({ paperId, onNavigate }: PapersPageProps) {
  const { papers, sourceStats, papersUpdatedAt, questionById, loading } = useCatalog();
  const [depthFilter, setDepthFilter] = useState<DepthFilter>('all');
  const [chapterFilter, setChapterFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return papers.filter((p) => {
      if (depthFilter === 'deep' && p.depth !== 'deep') return false;
      if (depthFilter === 'structured' && p.depth !== 'structured') return false;
      if (depthFilter === 'extracted' && !p.derivedQuestionId) return false;
      if (chapterFilter !== 'all' && p.chapterId !== chapterFilter) return false;
      if (sourceFilter !== 'all' && !p.sources.some((s) => s.sourceId === sourceFilter)) return false;
      if (q) {
        const hay = [p.title, p.englishTitle, p.topic, p.summary, p.arxivId ?? '', ...p.tags]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [papers, depthFilter, chapterFilter, sourceFilter, query]);

  if (paperId) {
    return <PaperDetailView paperId={paperId} onNavigate={onNavigate} />;
  }

  return (
    <div>
      <header className="page-header-block">
        <h1 className="article-title">前沿论文解读</h1>
        <p className="prose" style={{ maxWidth: '72ch' }}>
          聚合三大开源论文解读站点的 Agent 方向最新成果，按七层工程架构自动归档。点击任意论文可阅读站内精排版解读、查看代码与热度，并跳转至对应的提炼题目与仿真实验室。
        </p>
        <div className="meta-line tabular">
          <span>共收录 {papers.length} 篇 Agent 论文</span>
          <span>/</span>
          <span>最近同步：{formatSyncTime(papersUpdatedAt)}</span>
        </div>
      </header>

      {sourceStats.length > 0 && (
        <section className="source-strip" aria-label="上游开源站点来源">
          {sourceStats.map((st) => (
            <a
              key={st.sourceId}
              className="source-strip-card"
              href={st.siteUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <div className="source-strip-top">
                <strong>{st.sourceName}</strong>
                <span className={`pill ${st.status === 'ok' ? 'pill-ok' : 'pill-warn'} tabular`}>
                  {st.count} 篇
                </span>
              </div>
              <div className="source-strip-meta">
                <span>{st.repo}</span>
                <ExternalLink size={12} />
              </div>
            </a>
          ))}
        </section>
      )}

      <div className="papers-filters">
        <div className="filter-toolbar" style={{ marginBottom: 10 }}>
          <div className="segmented compact" role="group" aria-label="按解读深度筛选">
            {DEPTH_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={depthFilter === opt.value}
                onClick={() => setDepthFilter(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="papers-filter-right">
            <select
              className="inline-select"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              aria-label="按来源筛选"
            >
              <option value="all">全部来源</option>
              {sourceStats.map((st) => (
                <option key={st.sourceId} value={st.sourceId}>
                  {st.sourceName}
                </option>
              ))}
            </select>

            <label className="papers-search-box">
              <Search size={14} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="筛选标题、arXiv ID、关键词…"
                aria-label="筛选论文"
              />
            </label>
          </div>
        </div>

        <div className="chip-row" role="group" aria-label="按架构层级筛选">
          <button
            type="button"
            className={`filter-chip ${chapterFilter === 'all' ? 'active' : ''}`}
            onClick={() => setChapterFilter('all')}
          >
            全部层级
          </button>
          {CHAPTERS.map((ch) => (
            <button
              key={ch.id}
              type="button"
              className={`filter-chip ${chapterFilter === ch.id ? 'active' : ''}`}
              onClick={() => setChapterFilter(ch.id)}
            >
              {ch.name}
            </button>
          ))}
        </div>
      </div>

      {loading && papers.length === 0 ? (
        <div className="empty-panel">
          <p className="prose">正在加载论文解读索引…</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-panel">
          <p className="prose">当前筛选条件下没有匹配的论文解读，试试清空搜索或切换层级。</p>
        </div>
      ) : (
        <div className="papers-grid">
          {filtered.map((paper) => {
            const chapter = CHAPTER_BY_ID[paper.chapterId];
            const derived = paper.derivedQuestionId ? questionById[paper.derivedQuestionId] : undefined;
            return (
              <article className="paper-card" key={paper.id}>
                <div className="paper-card-top">
                  <div className="badge-row">
                    <span className="meta-line tabular">{paper.date}</span>
                    <span className={`pill ${paper.depth === 'deep' ? 'pill-accent' : 'pill-muted'}`}>
                      <BookOpen size={11} />
                      {paper.depth === 'deep' ? '深度解读' : '结构化速览'}
                    </span>
                    {typeof paper.heatScore === 'number' && (
                      <span className="pill pill-warn tabular">
                        <Flame size={11} /> {paper.heatScore.toFixed(1)}
                      </span>
                    )}
                  </div>
                  {derived && (
                    <a
                      href={routeToHash({ page: 'question', questionId: derived.id })}
                      className="pill pill-ok"
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'question', questionId: derived.id });
                      }}
                    >
                      <Sparkles size={11} /> 已出题 {derived.number}
                    </a>
                  )}
                </div>

                <div className="paper-card-body">
                  <h2 className="paper-card-title">
                    <a
                      href={routeToHash({ page: 'papers', paperId: paper.id })}
                      onClick={(e) => {
                        e.preventDefault();
                        onNavigate({ page: 'papers', paperId: paper.id });
                      }}
                    >
                      {paper.title}
                    </a>
                  </h2>
                  {paper.englishTitle && paper.englishTitle !== paper.title && (
                    <div className="paper-card-en">{paper.englishTitle}</div>
                  )}
                  <p className="paper-card-summary">{paper.summary}</p>
                </div>

                <div className="paper-card-footer">
                  <div className="meta-line">
                    {chapter && <span className="pill pill-outline">{chapter.name}</span>}
                    {typeof paper.githubStars === 'number' && paper.githubStars > 0 && (
                      <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Star size={12} /> {paper.githubStars}
                      </span>
                    )}
                    {typeof paper.hfUpvotes === 'number' && paper.hfUpvotes > 0 && (
                      <span className="tabular" style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <ThumbsUp size={12} /> {paper.hfUpvotes}
                      </span>
                    )}
                    {paper.codeRepos.length > 0 && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                        <Code2 size={12} /> 代码
                      </span>
                    )}
                  </div>
                  <span className="meta-line" style={{ fontSize: '0.8rem' }}>
                    {paper.sources.map((s) => s.sourceName).join(' · ')}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { CHAPTER_BY_ID, SOURCES } from '../data';
import { LabRenderer } from '../components/labs/LabRenderer';
import { MetricsBuilderWidget } from '../components/MetricsBuilderWidget';
import { StructuredBlock } from '../components/StructuredBlock';
import { routeToHash } from '../hooks/useHashRoute';
import type { MasteryStatus, RouteView } from '../types/guide';

interface QuestionPageProps {
  questionId: string;
  mastery: MasteryStatus;
  note: string;
  onSetMastery: (status: MasteryStatus) => void;
  onSetNote: (content: string) => void;
  onNavigate: (route: RouteView) => void;
}

const MASTERY_OPTS: { value: MasteryStatus; label: string }[] = [
  { value: 'unseen', label: '未学' },
  { value: 'review', label: '待强化' },
  { value: 'mastered', label: '已掌握' },
];

export function QuestionPage({
  questionId,
  mastery,
  note,
  onSetMastery,
  onSetNote,
  onNavigate,
}: QuestionPageProps) {
  const { allQuestions, questionById, getQuestionIndex, paperById, loading } = useCatalog();
  const [copied, setCopied] = useState(false);
  const [openFollowups, setOpenFollowups] = useState<Record<number, boolean>>({ 0: true });

  const question = questionById[questionId];
  if (loading && !question) {
    return (
      <div className="empty-panel">
        <p className="prose">正在加载题目内容…</p>
      </div>
    );
  }
  if (!question) {
    return (
      <div className="empty-panel">
        <h1 className="section-heading">未找到对应题目</h1>
        <p className="prose">该题目可能尚未同步到本地题库，或链接有误。</p>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => onNavigate({ page: 'overview' })}
        >
          <ArrowLeft size={15} />
          返回导读总览
        </button>
      </div>
    );
  }

  const chapter = CHAPTER_BY_ID[question.chapterId];
  const idx = getQuestionIndex(question.id);
  const prev = idx > 0 ? allQuestions[idx - 1] : null;
  const next = idx >= 0 && idx < allQuestions.length - 1 ? allQuestions[idx + 1] : null;
  const sourcePaper = question.sourcePaperId ? paperById[question.sourcePaperId] : undefined;

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCopySpeech = async () => {
    try {
      await navigator.clipboard.writeText(question.speech);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const tocItems = [
    ...question.sections.map((s, i) => ({ id: `sec-${i}`, label: s.title })),
    { id: 'sec-lab', label: '交互式实验' },
    ...(question.id === 'q11' ? [{ id: 'sec-metrics', label: '指标合规生成器' }] : []),
    { id: 'sec-interview', label: '面试表达与避坑' },
    { id: 'sec-followups', label: '深挖追问' },
    { id: 'sec-notes', label: '个人项目笔记' },
    { id: 'sec-refs', label: '参考资料' },
  ];

  return (
    <div className="article-layout">
      <article className="article-main">
        <header className="article-header">
          <div className="article-title-wrap">
            <h1 className="article-title">{question.title}</h1>
            <div className="meta-line tabular">
              {question.origin === 'paper' && (
                <span className="pill pill-ok compact-pill">
                  <Sparkles size={10} /> 论文拓展题
                </span>
              )}
              <span>{question.round}</span>
              {chapter && (
                <>
                  <span>/</span>
                  <span>{chapter.name}</span>
                </>
              )}
            </div>
          </div>

          <div className="segmented compact" role="group" aria-label="标记掌握状态">
            {MASTERY_OPTS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={mastery === opt.value}
                onClick={() => onSetMastery(opt.value)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </header>

        {question.origin === 'paper' && (question.sourcePaperId || question.sourcePaperUrl) && (
          <div className="derived-question-banner" style={{ marginBottom: 18 }}>
            <div className="derived-question-copy">
              <div className="badge-row">
                <span className="pill pill-accent">
                  <BookOpen size={11} /> 论文提炼溯源
                </span>
                {question.extractedDate && (
                  <span className="meta-line tabular">提炼日期：{question.extractedDate}</span>
                )}
                {question.direction && <span className="meta-line">{question.direction}</span>}
              </div>
              <p className="prose" style={{ fontSize: 'var(--text-sm)', maxWidth: 'none' }}>
                {question.sourcePaperTitle ?? sourcePaper?.title ?? '关联前沿 Agent 论文'}
              </p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {question.sourcePaperId && (
                <a
                  className="btn-secondary"
                  href={routeToHash({ page: 'papers', paperId: question.sourcePaperId })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'papers', paperId: question.sourcePaperId! });
                  }}
                >
                  站内论文解读
                </a>
              )}
              {question.sourcePaperUrl && (
                <a
                  className="btn-secondary"
                  href={question.sourcePaperUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  arXiv 原文 <ExternalLink size={13} />
                </a>
              )}
            </div>
          </div>
        )}

        <p className="original-question">
          <strong>原题：</strong>
          {question.original}
        </p>

        <div className="thesis-box">
          <span className="thesis-label">核心结论</span>
          {question.thesis}
        </div>

        {question.sections.map((section, i) => (
          <section className="article-section" id={`sec-${i}`} key={section.title}>
            <h2 className="section-heading">{section.title}</h2>
            <StructuredBlock blocks={section.blocks} />
          </section>
        ))}

        <section className="article-section" id="sec-lab">
          <h2 className="section-heading" style={{ marginBottom: 14 }}>
            交互式工程实验
          </h2>
          <LabRenderer
            labId={question.labId}
            defaultTab={question.labTab}
            embedded
            onNavigate={onNavigate}
          />
        </section>

        {question.id === 'q11' && (
          <section className="article-section" id="sec-metrics">
            <h2 className="section-heading" style={{ marginBottom: 14 }}>
              指标口径合规生成器
            </h2>
            <MetricsBuilderWidget />
          </section>
        )}

        <section className="article-section" id="sec-interview">
          <h2 className="section-heading" style={{ marginBottom: 14 }}>
            面试表达与常见误区
          </h2>
          <div className="speech-box">
            <p className="speech-text">{question.speech}</p>
            <div className="speech-actions">
              <button type="button" className="btn-secondary" onClick={handleCopySpeech}>
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? '已复制' : '复制表达'}
              </button>
            </div>
          </div>
          <div className="pitfall-box">
            <strong>常见误区：</strong>
            {question.pitfall}
          </div>
        </section>

        <section className="article-section" id="sec-followups">
          <h2 className="section-heading" style={{ marginBottom: 8 }}>
            面试深挖追问
          </h2>
          <div className="accordion">
            {question.followups.map((item, fIdx) => {
              const isOpen = Boolean(openFollowups[fIdx]);
              return (
                <div className="accordion-item" key={item.q}>
                  <button
                    type="button"
                    className="accordion-trigger"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setOpenFollowups((prevState) => ({ ...prevState, [fIdx]: !isOpen }))
                    }
                  >
                    <span>{item.q}</span>
                    {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  {isOpen && <div className="accordion-panel">{item.a}</div>}
                </div>
              );
            })}
          </div>
        </section>

        <section className="article-section" id="sec-notes">
          <h2 className="section-heading" style={{ marginBottom: 10 }}>
            个人项目替换笔记
          </h2>
          <p className="meta-line" style={{ marginBottom: 10 }}>
            仅保存在当前浏览器 localStorage，可随时从左侧栏导出 JSON 备份。
          </p>
          <textarea
            className="note-textarea"
            value={note}
            onChange={(e) => onSetNote(e.target.value)}
            placeholder="记录你自己的真实案例、架构取舍或已核实的实测指标，用于替换导读中的假设电商示例。"
            aria-label="本题个人项目笔记"
          />
        </section>

        <section className="article-section" id="sec-refs">
          <h2 className="section-heading" style={{ marginBottom: 10 }}>
            关联题目与参考资料
          </h2>
          <div className="related-links" style={{ marginBottom: 16 }}>
            <span className="meta-line">延伸阅读：</span>
            {question.relatedIds.map((rId) => {
              const rq = questionById[rId];
              if (!rq) return null;
              return (
                <a
                  key={rId}
                  href={routeToHash({ page: 'question', questionId: rId })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'question', questionId: rId });
                  }}
                >
                  <span className={`tabular ${rq.roundGroup === 'paper' ? 'paper-num' : ''}`}>
                    {rq.number}
                  </span>{' '}
                  {rq.title}
                </a>
              );
            })}
          </div>

          <ul className="ref-list">
            {question.refs.map((refId) => {
              const src = SOURCES[refId];
              if (!src) return null;
              return (
                <li className="ref-item" key={refId}>
                  <a href={src.url} target="_blank" rel="noopener noreferrer">
                    {src.title} <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
                  </a>
                  <span className="meta-line" style={{ display: 'inline', marginLeft: 8 }}>
                    {src.type}
                  </span>
                  <div className="ref-item-note">{src.note}</div>
                </li>
              );
            })}
            {question.refs.length === 0 && question.sourcePaperUrl && (
              <li className="ref-item">
                <a href={question.sourcePaperUrl} target="_blank" rel="noopener noreferrer">
                  {question.sourcePaperTitle ?? question.sourcePaperUrl}{' '}
                  <ExternalLink size={12} style={{ verticalAlign: 'middle' }} />
                </a>
                <span className="meta-line" style={{ display: 'inline', marginLeft: 8 }}>
                  研究论文
                </span>
                <div className="ref-item-note">
                  本题由该前沿论文的实验机制与工程边界提炼而成。
                </div>
              </li>
            )}
          </ul>
        </section>

        <nav className="pager" aria-label="上一题与下一题">
          <a
            className="pager-link"
            href={routeToHash(
              prev ? { page: 'question', questionId: prev.id } : { page: 'overview' },
            )}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(prev ? { page: 'question', questionId: prev.id } : { page: 'overview' });
            }}
          >
            <span className="pager-meta">
              <ArrowLeft size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
              上一题
            </span>
            <strong>{prev ? `${prev.number} ${prev.title}` : '返回导读总览'}</strong>
          </a>

          <a
            className="pager-link next"
            href={routeToHash(
              next ? { page: 'question', questionId: next.id } : { page: 'sources' },
            )}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(next ? { page: 'question', questionId: next.id } : { page: 'sources' });
            }}
          >
            <span className="pager-meta">
              {next ? '下一题' : '读完之后'}
              <ArrowRight size={13} style={{ verticalAlign: 'middle', marginLeft: 4 }} />
            </span>
            <strong>{next ? `${next.number} ${next.title}` : '查看全部参考资料'}</strong>
          </a>
        </nav>
      </article>

      <aside className="toc" aria-label="本题章节导航">
        <div className="toc-title">本题目录</div>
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
    </div>
  );
}

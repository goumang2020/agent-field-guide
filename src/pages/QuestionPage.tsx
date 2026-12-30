import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ChevronDown, ChevronUp, Copy, ExternalLink } from 'lucide-react';
import { CHAPTER_BY_ID, getQuestionIndex, QUESTION_BY_ID, QUESTIONS, SOURCES } from '../data';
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
  const question = QUESTION_BY_ID[questionId];
  const chapter = CHAPTER_BY_ID[question.chapterId];
  const idx = getQuestionIndex(question.id);
  const prev = idx > 0 ? QUESTIONS[idx - 1] : null;
  const next = idx < QUESTIONS.length - 1 ? QUESTIONS[idx + 1] : null;

  const [copied, setCopied] = useState(false);
  const [openFollowups, setOpenFollowups] = useState<Record<number, boolean>>({ 0: true });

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
              <span>{question.round}</span>
              <span>/</span>
              <span>{chapter.name}</span>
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
              const rq = QUESTION_BY_ID[rId];
              return (
                <a
                  key={rId}
                  href={routeToHash({ page: 'question', questionId: rId })}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate({ page: 'question', questionId: rId });
                  }}
                >
                  <span className="tabular">{rq.number}</span> {rq.title}
                </a>
              );
            })}
          </div>

          <ul className="ref-list">
            {question.refs.map((refId) => {
              const src = SOURCES[refId];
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

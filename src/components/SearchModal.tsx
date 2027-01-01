import { useEffect, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { CHAPTER_BY_ID, LABS, SOURCE_LIST } from '../data';
import type { ContentBlock, RouteView } from '../types/guide';

interface SearchEntry {
  key: string;
  category: '题目' | '论文解读' | '实验室' | '参考资料';
  title: string;
  meta: string;
  text: string;
  route: RouteView;
}

function flattenBlocks(blocks: ContentBlock[]): string {
  return blocks
    .map((block) => {
      switch (block.kind) {
        case 'paragraph':
          return block.runs.map((r) => r.text).join('');
        case 'table':
          return [block.headers.join(' '), ...block.rows.map((r) => r.join(' '))].join(' ');
        case 'flow':
          return block.steps.join(' ');
        case 'orderedList':
          return block.items.map((it) => `${it.lead}${it.text}`).join(' ');
        case 'code':
          return block.code;
        case 'callout':
          return `${block.label} ${block.text}`;
      }
    })
    .join(' ');
}

function highlightMatch(text: string, query: string): React.ReactNode {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const idx = text.toLowerCase().indexOf(trimmed.toLowerCase());
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="search-highlight">{text.slice(idx, idx + trimmed.length)}</mark>
      {text.slice(idx + trimmed.length)}
    </>
  );
}

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: RouteView) => void;
}

export function SearchModal({ open, onClose, onNavigate }: SearchModalProps) {
  const { allQuestions, papers } = useCatalog();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const index = useMemo<SearchEntry[]>(() => {
    const qEntries: SearchEntry[] = allQuestions.map((q) => ({
      key: `q-${q.id}`,
      category: '题目',
      title: `${q.number} ${q.title}`,
      meta: q.round,
      text: [
        q.original,
        q.thesis,
        q.speech,
        q.pitfall,
        q.direction ?? '',
        q.sourcePaperTitle ?? '',
        ...q.sections.map((s) => `${s.title} ${flattenBlocks(s.blocks)}`),
        ...q.followups.map((f) => `${f.q} ${f.a}`),
      ].join(' '),
      route: { page: 'question', questionId: q.id },
    }));

    const pEntries: SearchEntry[] = papers.map((p) => ({
      key: `p-${p.id}`,
      category: '论文解读',
      title: p.title,
      meta: `${p.date} · ${CHAPTER_BY_ID[p.chapterId]?.name ?? p.topic}`,
      text: `${p.englishTitle} ${p.arxivId ?? ''} ${p.topic} ${p.summary} ${p.tags.join(' ')}`,
      route: { page: 'papers', paperId: p.id },
    }));

    const lEntries: SearchEntry[] = LABS.map((lab) => ({
      key: `l-${lab.id}`,
      category: '实验室',
      title: lab.title,
      meta: `关联 ${lab.questionIds.map((id) => id.toUpperCase()).join(' / ')}`,
      text: `${lab.shortTitle} ${lab.summary}`,
      route: { page: 'labs', labId: lab.id },
    }));

    const sEntries: SearchEntry[] = SOURCE_LIST.map((src) => ({
      key: `s-${src.id}`,
      category: '参考资料',
      title: src.title,
      meta: src.type,
      text: `${src.note} ${src.url}`,
      route: { page: 'sources' },
    }));

    return [...qEntries, ...pEntries, ...lEntries, ...sEntries];
  }, [allQuestions, papers]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return index.slice(0, 12);
    return index
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.meta.toLowerCase().includes(q) ||
          item.text.toLowerCase().includes(q),
      )
      .slice(0, 18);
  }, [index, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  if (!open) return null;

  const handleSelect = (entry: SearchEntry) => {
    onNavigate(entry.route);
    onClose();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, results.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="全局检索"
      onClick={onClose}
    >
      <div className="search-modal" onClick={(e) => e.stopPropagation()} onKeyDown={handleKeyDown}>
        <div className="search-input-row">
          <Search size={18} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
          <input
            ref={inputRef}
            className="search-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索题目（含论文拓展题）、前沿论文、关键词、实验室或参考资料"
            aria-label="搜索关键词"
          />
          <button type="button" className="icon-btn" aria-label="关闭检索框" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="search-results">
          {results.length === 0 ? (
            <div className="search-empty">未找到包含“{query}”的内容，试试更换关键词。</div>
          ) : (
            results.map((entry, idx) => (
              <button
                key={entry.key}
                type="button"
                className={`search-result-btn ${idx === activeIndex ? 'active' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(entry)}
              >
                <div className="meta-line" style={{ justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--ink-primary)', fontWeight: 600 }}>
                    {highlightMatch(entry.title, query)}
                  </span>
                  <span>
                    {entry.category} / {entry.meta}
                  </span>
                </div>
                <span className="search-snippet">{highlightMatch(entry.text, query)}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

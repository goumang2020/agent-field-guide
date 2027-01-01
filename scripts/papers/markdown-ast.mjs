import { normalizeArxivId, sanitizeText, sanitizeUrl } from './config.mjs';

/**
 * Parse inline markdown syntax safely into typed runs (no raw HTML).
 * Supports: [text](url), `code`, **bold**, *italic*, $math$
 */
export function parseInlineRuns(rawText) {
  const input = sanitizeText(rawText);
  if (!input) return [];

  const runs = [];
  // Order matters: links, code spans, math spans, bold, italic
  const tokenRe =
    /(\[([^\]]+)\]\(([^)\s]+)\))|(`([^`]+)`)|(\$([^$\n]+?)\$)|(\*\*([^*]+?)\*\*)|(\*([^*\n]+?)\*)/g;

  let lastIndex = 0;
  let match;
  while ((match = tokenRe.exec(input)) !== null) {
    // Guard against currency amounts like "$100 to $200" turning into math
    if (match[6] !== undefined) {
      const inner = match[7];
      const looksLikeCurrency =
        /^\s|\s$/.test(inner) || (/^\d[\d,.\s]*$/.test(inner) && input[match.index + match[0].length] === ' ');
      if (looksLikeCurrency && !/[\\_^=+\-*/<>a-zA-Z]/.test(inner)) {
        continue;
      }
    }

    if (match.index > lastIndex) {
      runs.push({ type: 'text', text: input.slice(lastIndex, match.index) });
    }

    if (match[1] !== undefined) {
      const label = match[2];
      const href = sanitizeUrl(match[3]);
      if (href) {
        runs.push({ type: 'link', text: label, href });
      } else {
        runs.push({ type: 'text', text: label });
      }
    } else if (match[4] !== undefined) {
      runs.push({ type: 'code', text: match[5] });
    } else if (match[6] !== undefined) {
      runs.push({ type: 'math', text: match[7] });
    } else if (match[8] !== undefined) {
      runs.push({ type: 'bold', text: match[9] });
    } else if (match[10] !== undefined) {
      runs.push({ type: 'italic', text: match[11] });
    }

    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < input.length) {
    runs.push({ type: 'text', text: input.slice(lastIndex) });
  }

  return runs;
}

function stripInlineMarkdown(text) {
  return sanitizeText(text)
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .trim();
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);

  const cells = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    const ch = trimmed[i];
    if (ch === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i += 1;
    } else if (ch === '|') {
      cells.push(stripInlineMarkdown(current));
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(stripInlineMarkdown(current));
  return cells;
}

function isTableSeparator(line) {
  const trimmed = line.trim();
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

/**
 * Convert markdown string into safe PaperContentBlock AST nodes.
 */
export function parseMarkdownToBlocks(markdown) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let headingCounter = 0;
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const line = rawLine.trim();

    if (!line) {
      i += 1;
      continue;
    }

    // Fenced code block
    const fenceMatch = line.match(/^```([a-zA-Z0-9_-]*)\s*$/);
    if (fenceMatch) {
      const lang = fenceMatch[1] || undefined;
      const codeLines = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      blocks.push({ kind: 'code', lang, code: sanitizeText(codeLines.join('\n')) });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(line)) {
      blocks.push({ kind: 'hr' });
      i += 1;
      continue;
    }

    // Headings (##, ###, #### -> level 3)
    const headingMatch = line.match(/^(#{2,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length === 2 ? 2 : 3;
      const text = stripInlineMarkdown(headingMatch[2]);
      const id = `psec-${headingCounter}`;
      headingCounter += 1;
      blocks.push({ kind: 'heading', level, text, id });
      i += 1;
      continue;
    }

    // Image with optional next-line italic caption (*图 ...* or *Figure ...*)
    const imgMatch = line.match(/^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/);
    if (imgMatch) {
      const alt = sanitizeText(imgMatch[1]);
      const src = sanitizeUrl(imgMatch[2]);
      let caption;
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j += 1;
      if (j < lines.length) {
        const nextTrim = lines[j].trim();
        const capMatch = nextTrim.match(/^\*([^*].+?)\*$/);
        if (capMatch && /^(图|Fig|Figure|表|Table|示意)/i.test(capMatch[1].trim())) {
          caption = stripInlineMarkdown(capMatch[1]);
          i = j + 1;
        } else {
          i += 1;
        }
      } else {
        i += 1;
      }
      if (src) {
        blocks.push(caption ? { kind: 'image', src, alt, caption } : { kind: 'image', src, alt });
      }
      continue;
    }

    // GFM Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(rawLine);
      const rows = [];
      i += 2;
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes('|')) break;
        const cells = splitTableRow(lines[i]);
        while (cells.length < headers.length) cells.push('');
        rows.push(cells.slice(0, headers.length));
        i += 1;
      }
      blocks.push({ kind: 'table', headers, rows });
      continue;
    }

    // Blockquote
    if (line.startsWith('>')) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ kind: 'blockquote', runs: parseInlineRuns(quoteLines.join(' ')) });
      continue;
    }

    // Ordered or Unordered list
    const ulMatch = line.match(/^[-*+]\s+(.+)$/);
    const olMatch = line.match(/^\d+\.\s+(.+)$/);
    if (ulMatch || olMatch) {
      const ordered = Boolean(olMatch);
      const itemRe = ordered ? /^\d+\.\s+(.+)$/ : /^[-*+]\s+(.+)$/;
      const items = [];
      while (i < lines.length) {
        const trimmed = lines[i].trim();
        const m = trimmed.match(itemRe);
        if (!m) break;
        items.push(parseInlineRuns(m[1]));
        i += 1;
      }
      blocks.push({ kind: 'list', ordered, items });
      continue;
    }

    // Paragraph (gather contiguous normal lines)
    const paraLines = [];
    while (i < lines.length) {
      const trimmed = lines[i].trim();
      if (
        !trimmed ||
        /^```/.test(trimmed) ||
        /^#{1,4}\s+/.test(trimmed) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(trimmed) ||
        /^!\[[^\]]*\]\([^)]+\)\s*$/.test(trimmed) ||
        trimmed.startsWith('>') ||
        /^[-*+]\s+/.test(trimmed) ||
        /^\d+\.\s+/.test(trimmed) ||
        (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(trimmed);
      i += 1;
    }
    const merged = paraLines.join(' ').trim();
    if (merged) {
      blocks.push({ kind: 'paragraph', runs: parseInlineRuns(merged) });
    }
  }

  return blocks;
}

/**
 * Parse a shibing624/ai-paper-analysis markdown article into structured metadata + body blocks.
 */
export function parseMulanArticle(markdown, relPath = '') {
  const normalized = String(markdown || '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');

  let title = '';
  let summary = '';
  let englishTitle = '';
  let authors = [];
  let affiliation = '';
  let arxivId;
  let arxivUrl;
  let date = '';

  // Date from filename: YYYYMM/YYYYMMDD_...
  const dateMatch = relPath.match(/(\d{4})(\d{2})(\d{2})/);
  if (dateMatch) {
    date = `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`;
  }

  // Extract H1
  const filteredLines = [];
  let foundH1 = false;
  let inInfoSection = false;
  let skippedSummaryPara = false;

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const trimmed = raw.trim();

    if (!foundH1 && /^#\s+/.test(trimmed)) {
      title = stripInlineMarkdown(trimmed.replace(/^#\s+/, ''));
      foundH1 = true;
      continue;
    }

    if (!skippedSummaryPara && /^\*\*核心摘要[：:]\*\*/.test(trimmed)) {
      const cleaned = trimmed.replace(/^\*\*核心摘要[：:]\*\*\s*/, '');
      summary = stripInlineMarkdown(cleaned);
      skippedSummaryPara = true;
      continue;
    }

    if (/^##\s+论文信息/.test(trimmed)) {
      inInfoSection = true;
      continue;
    }

    if (inInfoSection) {
      if (/^##\s+/.test(trimmed) || /^---+$/.test(trimmed)) {
        inInfoSection = false;
        if (/^---+$/.test(trimmed)) continue;
      } else {
        if (trimmed.includes('|') && !isTableSeparator(trimmed)) {
          const cells = splitTableRow(raw);
          if (cells.length >= 2) {
            const key = cells[0].replace(/\s+/g, '');
            const val = cells[1];
            const rawVal = raw.split('|')[2] || '';
            if (key.includes('英文标题')) {
              englishTitle = val;
            } else if (key.includes('作者')) {
              authors = val
                .split(/[、，,;；]/)
                .map((s) => s.trim())
                .filter(Boolean);
            } else if (key.includes('机构') || key.includes('单位')) {
              affiliation = val;
            } else if (key.toLowerCase().includes('arxiv')) {
              const idCandidate = normalizeArxivId(rawVal || val);
              if (idCandidate) {
                arxivId = idCandidate;
                arxivUrl = `https://arxiv.org/abs/${idCandidate}`;
              }
            }
          }
        }
        continue;
      }
    }

    filteredLines.push(raw);
  }

  // Fallback arXiv scan across document if not in metadata table
  if (!arxivId) {
    const linkMatch = normalized.match(/https?:\/\/arxiv\.org\/(?:abs|html|pdf)\/(\d{4}\.\d{4,5})(?:v\d+)?/i);
    if (linkMatch) {
      arxivId = linkMatch[1];
      arxivUrl = `https://arxiv.org/abs/${linkMatch[1]}`;
    }
  }

  // Fallback summary from first substantial paragraph if **核心摘要：** absent
  const blocks = parseMarkdownToBlocks(filteredLines.join('\n'));
  // Remove leading hr nodes if present
  while (blocks.length > 0 && blocks[0].kind === 'hr') {
    blocks.shift();
  }
  if (!summary) {
    const firstPara = blocks.find((b) => b.kind === 'paragraph');
    if (firstPara) {
      summary = firstPara.runs.map((r) => r.text).join('').slice(0, 260);
    }
  }

  if (!title) {
    title = relPath
      .split('/')
      .pop()
      ?.replace(/\.md$/i, '')
      .replace(/^\d{8}_/, '') || '未命名论文解读';
  }

  return {
    title: sanitizeText(title),
    englishTitle: sanitizeText(englishTitle || title),
    authors: authors.map(sanitizeText),
    affiliation: sanitizeText(affiliation),
    arxivId,
    arxivUrl: sanitizeUrl(arxivUrl),
    date,
    summary: sanitizeText(summary),
    blocks,
  };
}

/**
 * Convert dw-dengwei structured Chinese brief into clean PaperContentBlock sections.
 */
export function buildStructuredBriefBlocks(brief = {}) {
  const sections = [
    { key: 'motivation', heading: '研究动机' },
    { key: 'method', heading: '核心方法' },
    { key: 'result', heading: '实验结果' },
    { key: 'conclusion', heading: '结论与边界' },
  ];

  const blocks = [];
  let idx = 0;
  for (const sec of sections) {
    const val = sanitizeText(brief[sec.key]);
    if (!val) continue;
    blocks.push({ kind: 'heading', level: 2, text: sec.heading, id: `psec-${idx}` });
    idx += 1;
    blocks.push({ kind: 'paragraph', runs: parseInlineRuns(val) });
  }
  return blocks;
}

export function flattenPaperBlocksToText(blocks = [], maxChars = 12000) {
  const parts = [];
  for (const b of blocks) {
    switch (b.kind) {
      case 'heading':
        parts.push(`\n## ${b.text}\n`);
        break;
      case 'paragraph':
      case 'blockquote':
        parts.push(b.runs.map((r) => r.text).join(''));
        break;
      case 'table':
        parts.push([b.headers.join(' | '), ...b.rows.map((r) => r.join(' | '))].join('\n'));
        break;
      case 'list':
        parts.push(b.items.map((it) => `- ${it.map((r) => r.text).join('')}`).join('\n'));
        break;
      case 'code':
        parts.push(b.code);
        break;
      case 'image':
        if (b.caption) parts.push(`[图注] ${b.caption}`);
        break;
      default:
        break;
    }
    if (parts.join('\n').length >= maxChars) break;
  }
  return parts.join('\n').slice(0, maxChars);
}

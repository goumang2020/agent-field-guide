import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  buildMulanSiteUrl,
  CHAPTER_META,
  isAgentRelevant,
  isMulanAgentPaper,
  mapToChapterAndLab,
  normalizeArxivId,
  safeFileId,
  sanitizeText,
  sanitizeUrl,
  UPSTREAM_SOURCES,
} from './config.mjs';
import { buildStructuredBriefBlocks, parseMulanArticle } from './markdown-ast.mjs';

const USER_AGENT = 'agent-field-guide-paper-sync/1.0 (+https://github.com/goumang2020/agent-field-guide)';
const MAX_PAPERS = 80;
const MULAN_FETCH_LIMIT = 30;
const MULAN_CONCURRENCY = 5;
const DW_HEAT_LIMIT = 25;
const DW_DAILY_LIMIT = 15;
const ALLOEVIL_DAYS_LIMIT = 3;

let cachedGhToken = null;
function getGhAuthToken() {
  if (cachedGhToken !== null) return cachedGhToken;
  if (process.env.GH_TOKEN) return (cachedGhToken = process.env.GH_TOKEN);
  if (process.env.GITHUB_TOKEN) return (cachedGhToken = process.env.GITHUB_TOKEN);
  try {
    cachedGhToken = execSync('gh auth token', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    cachedGhToken = '';
  }
  return cachedGhToken;
}

async function fetchGithubApiFallback(url, fetchImpl = fetch) {
  const token = getGhAuthToken();
  const rawMatch = url.match(/^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/);
  if (rawMatch) {
    const [, owner, repo, ref, rawPath] = rawMatch;
    const decodedPath = decodeURIComponent(rawPath);
    const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${decodedPath}?ref=${encodeURIComponent(ref)}`;
    const headers = {
      'User-Agent': USER_AGENT,
      'Accept': 'application/vnd.github.raw',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    const res = await fetchImpl(apiUrl, { headers });
    if (!res.ok) throw new Error(`GitHub API HTTP ${res.status} for ${apiUrl}`);
    return await res.text();
  }
  if (url === UPSTREAM_SOURCES.alloevil.siteUrl || url.startsWith('https://alloevil.github.io/')) {
    const apiUrl = `https://api.github.com/repos/${UPSTREAM_SOURCES.alloevil.repo}/contents/docs`;
    const headers = {
      'User-Agent': USER_AGENT,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    const res = await fetchImpl(apiUrl, { headers });
    if (!res.ok) throw new Error(`GitHub API HTTP ${res.status} for ${apiUrl}`);
    const files = await res.json();
    if (Array.isArray(files)) {
      return files.map((f) => `<a href="${f.name.replace(/\.md$/, '.html')}">`).join('\n');
    }
  }
  throw new Error(`No GitHub API fallback for ${url}`);
}

async function fetchWithRetry(url, { timeoutMs = 15000, retries = 2, fetchImpl = fetch } = {}) {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(url, {
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} for ${url}`);
      }
      return await res.text();
    } catch (err) {
      lastErr = err;
      try {
        return await fetchGithubApiFallback(url, fetchImpl);
      } catch {
        // fallback failed, continue retry
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
      }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr;
}

async function mapWithConcurrency(items, concurrency, fn) {
  const results = new Array(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await fn(items[idx], idx);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

export function loadCoreQuestionMeta(rootDir) {
  const questions = [];
  for (const rel of ['src/data/questions-round1.ts', 'src/data/questions-round2.ts']) {
    const full = path.join(rootDir, rel);
    if (!fs.existsSync(full)) continue;
    const content = fs.readFileSync(full, 'utf8');
    const chunks = content.split(/\n  \{\n    id:\s*'/);
    for (let i = 1; i < chunks.length; i += 1) {
      const chunk = `    id: '${chunks[i]}`;
      const id = chunk.match(/id:\s*'([^']+)'/)?.[1];
      const chapterId = chunk.match(/chapterId:\s*'([^']+)'/)?.[1];
      const title = chunk.match(/title:\s*'([^']+)'/)?.[1];
      const original = chunk.match(/original:\s*'([^']+)'/)?.[1];
      const thesis = chunk.match(/thesis:\s*'([^']+)'/)?.[1];
      const number = chunk.match(/number:\s*'([^']+)'/)?.[1];
      const labId = chunk.match(/labId:\s*'([^']+)'/)?.[1];
      if (id && chapterId && title) {
        questions.push({ id, number: number || '', chapterId, title, original: original || '', thesis: thesis || '', labId: labId || '' });
      }
    }
  }
  return questions;
}

async function fetchMulanPapers({ fetchImpl, limit = MULAN_FETCH_LIMIT }) {
  const src = UPSTREAM_SOURCES.mulan;
  const topicsText = await fetchWithRetry(src.topicsUrl, { fetchImpl });
  const topicsMap = JSON.parse(topicsText);

  const candidates = Object.entries(topicsMap)
    .filter(([relPath, meta]) => relPath.endsWith('.md') && isMulanAgentPaper(relPath, meta?.topic || ''))
    .sort((a, b) => b[0].localeCompare(a[0]))
    .slice(0, limit);

  const parsed = await mapWithConcurrency(candidates, MULAN_CONCURRENCY, async ([relPath, meta]) => {
    try {
      const encodedRel = relPath
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/');
      const md = await fetchWithRetry(`${src.rawBase}${encodedRel}`, { fetchImpl });
      const article = parseMulanArticle(md, relPath);
      const topic = sanitizeText(meta?.topic || '智能体架构与控制');
      const mapping = mapToChapterAndLab({
        title: article.title,
        englishTitle: article.englishTitle,
        topic,
        summary: article.summary,
        tags: [topic],
      });
      const slug = safeFileId(
        relPath
          .split('/')
          .pop()
          ?.replace(/\.md$/i, '') || 'mulan-paper',
      );
      const id = article.arxivId || `mulan-${slug}`;
      return {
        id,
        arxivId: article.arxivId,
        arxivUrl: article.arxivUrl || undefined,
        date: article.date || new Date().toISOString().slice(0, 10),
        title: article.title,
        englishTitle: article.englishTitle,
        authors: article.authors,
        affiliation: article.affiliation || undefined,
        chapterId: mapping.chapterId,
        topic,
        tags: mapping.normalizedTags,
        depth: 'deep',
        summary: article.summary,
        codeRepos: [],
        projectPages: [],
        sources: [
          {
            sourceId: src.sourceId,
            sourceName: src.sourceName,
            repo: src.repo,
            siteUrl: buildMulanSiteUrl(relPath),
            kind: src.kind,
          },
        ],
        blocks: article.blocks,
      };
    } catch (err) {
      console.warn(`[mulan] skip ${relPath}: ${err.message}`);
      return null;
    }
  });

  return parsed.filter(Boolean);
}

function normalizeDengweiRecord(rec, fallbackDate) {
  const src = UPSTREAM_SOURCES.dengwei;
  const ai = rec.AI || rec;
  const tldr = sanitizeText(ai.tldr || '');
  const motivation = sanitizeText(ai.motivation || '');
  const method = sanitizeText(ai.method || '');
  const result = sanitizeText(ai.result || '');
  const conclusion = sanitizeText(ai.conclusion || '');
  const topics = Array.isArray(ai.topics) ? ai.topics : Array.isArray(rec.topics) ? rec.topics : [];
  const categories = Array.isArray(rec.categories) ? rec.categories : [];
  const englishTitle = sanitizeText(rec.title || '');

  if (
    !isAgentRelevant({
      title: englishTitle,
      englishTitle,
      summary: sanitizeText(rec.summary || ''),
      tldr,
      motivation,
      topics,
      categories,
    })
  ) {
    return null;
  }

  const arxivId = normalizeArxivId(rec.id || rec.abs || rec.pdf);
  if (!arxivId) return null;

  const brief = { tldr, motivation, method, result, conclusion };
  const summary = tldr || motivation || sanitizeText(rec.summary || '').slice(0, 260);
  const topic = topics.includes('rl_agents')
    ? 'Agent 强化与决策'
    : topics.includes('eval_benchmarks')
      ? 'Agent 评估与基准'
      : 'Agent 前沿研究';

  const mapping = mapToChapterAndLab({
    title: tldr,
    englishTitle,
    topic,
    summary,
    tags: topics,
  });

  const codeRepos = [...new Set([...(rec.links?.code_repos || []), ...(rec.links?.page_repos || [])].map(sanitizeUrl).filter(Boolean))];
  const projectPages = [...new Set((rec.links?.project_pages || []).map(sanitizeUrl).filter(Boolean))];
  const heatObj = rec.heat && typeof rec.heat === 'object' ? rec.heat : undefined;

  return {
    id: arxivId,
    arxivId,
    arxivUrl: sanitizeUrl(rec.abs) || `https://arxiv.org/abs/${arxivId}`,
    date: sanitizeText(rec.date || fallbackDate || new Date().toISOString().slice(0, 10)),
    title: englishTitle,
    englishTitle,
    authors: Array.isArray(rec.authors) ? rec.authors.map(sanitizeText).filter(Boolean) : [],
    chapterId: mapping.chapterId,
    topic,
    tags: mapping.normalizedTags,
    depth: 'structured',
    summary,
    heatScore: typeof heatObj?.score === 'number' ? Number(heatObj.score.toFixed(1)) : undefined,
    githubStars: typeof heatObj?.stars === 'number' && heatObj.stars > 0 ? heatObj.stars : undefined,
    hfUpvotes:
      typeof heatObj?.hf_upvotes === 'number' && heatObj.hf_upvotes > 0 ? heatObj.hf_upvotes : undefined,
    codeRepos,
    projectPages,
    sources: [
      {
        sourceId: src.sourceId,
        sourceName: src.sourceName,
        repo: src.repo,
        siteUrl: src.siteUrl,
        kind: src.kind,
      },
    ],
    structuredBrief: brief,
    blocks: buildStructuredBriefBlocks(brief),
  };
}

async function fetchDengweiPapers({ fetchImpl }) {
  const src = UPSTREAM_SOURCES.dengwei;
  const results = [];
  const seen = new Set();

  // 1. 14-day trending heat feed
  const heatText = await fetchWithRetry(src.heatUrl, { fetchImpl });
  const heatJson = JSON.parse(heatText);
  const heatPapers = Array.isArray(heatJson.papers) ? heatJson.papers : [];
  const heatDate = heatJson.today || new Date().toISOString().slice(0, 10);

  const normalizedHeat = [];
  for (const rec of heatPapers) {
    const item = normalizeDengweiRecord(rec, heatDate);
    if (item && !seen.has(item.id)) {
      normalizedHeat.push(item);
    }
  }
  normalizedHeat.sort((a, b) => (b.heatScore ?? 0) - (a.heatScore ?? 0));
  for (const item of normalizedHeat.slice(0, DW_HEAT_LIMIT)) {
    seen.add(item.id);
    results.push(item);
  }

  // 2. Latest daily AI-enhanced JSONL files
  const listText = await fetchWithRetry(src.fileListUrl, { fetchImpl });
  const dailyFiles = listText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => /^\d{4}-\d{2}-\d{2}_AI_enhanced_Chinese\.jsonl$/.test(l))
    .sort()
    .slice(-2)
    .reverse();

  let addedFromDaily = 0;
  for (const file of dailyFiles) {
    if (addedFromDaily >= DW_DAILY_LIMIT) break;
    const date = file.slice(0, 10);
    const jsonlText = await fetchWithRetry(`${src.rawBase}data/${file}`, { fetchImpl });
    const lines = jsonlText.split(/\r?\n/).filter(Boolean);
    for (const line of lines) {
      if (addedFromDaily >= DW_DAILY_LIMIT) break;
      try {
        const rec = JSON.parse(line);
        const item = normalizeDengweiRecord(rec, date);
        if (item && !seen.has(item.id)) {
          seen.add(item.id);
          results.push(item);
          addedFromDaily += 1;
        }
      } catch {
        // skip malformed line
      }
    }
  }

  return results;
}

export function parseAlloevilMarkdown(mdText, date) {
  const src = UPSTREAM_SOURCES.alloevil;
  const sections = String(mdText || '').split(/\n##\s+\d+\.\s+/).slice(1);
  const items = [];

  for (const sec of sections) {
    const lines = sec.split('\n');
    const rawTitle = lines[0]?.trim() || '';
    const englishTitle = sanitizeText(rawTitle.replace(/📦\s*代码/g, '').trim());
    if (!englishTitle) continue;

    const tagLine = lines.find((l) => l.trim().startsWith('_')) || '';
    const upvoteMatch = tagLine.match(/👍\s*(\d+)/);
    const hfUpvotes = upvoteMatch ? Number(upvoteMatch[1]) : undefined;

    const quoteLines = lines
      .filter((l) => l.trim().startsWith('>'))
      .map((l) => l.trim().replace(/^>\s?/, ''));
    const summary = sanitizeText(quoteLines.join(' '));

    if (!isAgentRelevant({ title: englishTitle, englishTitle, summary })) continue;

    const arxivMatch = sec.match(/https?:\/\/arxiv\.org\/(?:abs|pdf)\/(\d{4}\.\d{4,5})(?:v\d+)?/i);
    const arxivId = arxivMatch ? arxivMatch[1] : undefined;
    if (!arxivId) continue;

    const codeMatches = [...sec.matchAll(/\[[^\]]*代码[^\]]*\]\((https?:\/\/[^)\s]+)\)/gi)]
      .map((m) => sanitizeUrl(m[1]))
      .filter(Boolean);

    const mapping = mapToChapterAndLab({
      title: englishTitle,
      englishTitle,
      topic: '每日精选 Agent',
      summary,
      tags: ['HF Daily'],
    });

    items.push({
      id: arxivId,
      arxivId,
      arxivUrl: `https://arxiv.org/abs/${arxivId}`,
      date,
      title: englishTitle,
      englishTitle,
      authors: [],
      chapterId: mapping.chapterId,
      topic: '每日精选 Agent',
      tags: [...new Set(['HF Daily', ...mapping.normalizedTags])].slice(0, 5),
      depth: 'structured',
      summary,
      hfUpvotes,
      codeRepos: [...new Set(codeMatches)],
      projectPages: [],
      sources: [
        {
          sourceId: src.sourceId,
          sourceName: src.sourceName,
          repo: src.repo,
          siteUrl: `${src.siteUrl}${date}.html`,
          kind: src.kind,
        },
      ],
      blocks: summary
        ? [
            { kind: 'heading', level: 2, text: '论文摘要与推荐线索', id: 'psec-0' },
            { kind: 'paragraph', runs: [{ type: 'text', text: summary }] },
          ]
        : [],
    });
  }

  return items;
}

async function fetchAlloevilPapers({ fetchImpl }) {
  const src = UPSTREAM_SOURCES.alloevil;
  const indexHtml = await fetchWithRetry(src.siteUrl, { fetchImpl });
  const dates = [...new Set([...indexHtml.matchAll(/href="(20\d{2}-\d{2}-\d{2})\.html"/g)].map((m) => m[1]))]
    .sort()
    .reverse()
    .slice(0, ALLOEVIL_DAYS_LIMIT);

  // Also check yesterday/today markdown links on raw repo if index only links the single latest HTML
  if (dates.length === 1) {
    const base = new Date(`${dates[0]}T00:00:00Z`);
    for (let d = 1; d <= 2; d += 1) {
      const prev = new Date(base.getTime() - d * 86400000).toISOString().slice(0, 10);
      dates.push(prev);
    }
  }

  const results = [];
  for (const date of dates) {
    try {
      const md = await fetchWithRetry(`${src.rawBase}${date}.md`, { fetchImpl, retries: 1 });
      results.push(...parseAlloevilMarkdown(md, date));
    } catch {
      // ignore missing weekend/unfetched daily reports
    }
  }
  return results;
}

function mergeSources(existing = [], incoming = []) {
  const seen = new Set();
  const merged = [];
  for (const s of [...existing, ...incoming]) {
    if (!s || !s.sourceId || seen.has(s.sourceId)) continue;
    seen.add(s.sourceId);
    merged.push(s);
  }
  return merged;
}

function mergePaperRecords(a, b) {
  // Prefer depth === 'deep' as primary
  const primary = a.depth === 'deep' ? a : b.depth === 'deep' ? b : a;
  const secondary = primary === a ? b : a;

  const isChinese = (s) => /[\u4e00-\u9fff]/.test(s || '');
  const title = isChinese(primary.title) ? primary.title : isChinese(secondary.title) ? secondary.title : primary.title;
  const summary =
    primary.depth === 'deep' && primary.summary
      ? primary.summary
      : isChinese(primary.summary)
        ? primary.summary
        : secondary.summary || primary.summary;

  return {
    ...secondary,
    ...primary,
    id: primary.arxivId || secondary.arxivId || primary.id,
    arxivId: primary.arxivId || secondary.arxivId,
    arxivUrl: primary.arxivUrl || secondary.arxivUrl,
    date: [primary.date, secondary.date].filter(Boolean).sort().reverse()[0] || primary.date,
    title,
    englishTitle: primary.englishTitle || secondary.englishTitle,
    authors: primary.authors?.length ? primary.authors : secondary.authors || [],
    affiliation: primary.affiliation || secondary.affiliation,
    topic: primary.depth === 'deep' ? primary.topic : secondary.topic || primary.topic,
    tags: [...new Set([...(primary.tags || []), ...(secondary.tags || [])])].slice(0, 6),
    depth: primary.depth === 'deep' || secondary.depth === 'deep' ? 'deep' : 'structured',
    summary,
    heatScore: Math.max(primary.heatScore ?? -1, secondary.heatScore ?? -1) >= 0
      ? Math.max(primary.heatScore ?? 0, secondary.heatScore ?? 0)
      : undefined,
    githubStars: Math.max(primary.githubStars ?? 0, secondary.githubStars ?? 0) || undefined,
    hfUpvotes: Math.max(primary.hfUpvotes ?? 0, secondary.hfUpvotes ?? 0) || undefined,
    codeRepos: [...new Set([...(primary.codeRepos || []), ...(secondary.codeRepos || [])])],
    projectPages: [...new Set([...(primary.projectPages || []), ...(secondary.projectPages || [])])],
    sources: mergeSources(primary.sources, secondary.sources),
    structuredBrief: primary.structuredBrief || secondary.structuredBrief,
    blocks: primary.depth === 'deep' && primary.blocks?.length ? primary.blocks : secondary.blocks?.length ? secondary.blocks : primary.blocks || [],
    derivedQuestionId: primary.derivedQuestionId || secondary.derivedQuestionId,
  };
}

function readJsonIfExists(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

export async function syncPapers({ rootDir = process.cwd(), fetchImpl = fetch, mulanLimit = MULAN_FETCH_LIMIT } = {}) {
  const papersDir = path.join(rootDir, 'public/data/papers');
  const itemsDir = path.join(papersDir, 'items');
  fs.mkdirSync(itemsDir, { recursive: true });

  const nowIso = new Date().toISOString();
  const prevIndex = readJsonIfExists(path.join(papersDir, 'index.json'), { papers: [] });
  const prevDerivedMap = new Map();
  for (const p of prevIndex.papers || []) {
    if (p.derivedQuestionId) prevDerivedMap.set(p.id, p.derivedQuestionId);
  }

  const extraQuestionsFile = readJsonIfExists(path.join(rootDir, 'public/data/extra-questions.json'), {
    questions: [],
  });
  const coreQuestions = loadCoreQuestionMeta(rootDir);
  const allQuestions = [...coreQuestions, ...(extraQuestionsFile.questions || [])];

  const sourceStats = [];
  const mergedMap = new Map();

  const ingest = (list) => {
    for (const item of list) {
      const existing = mergedMap.get(item.id);
      mergedMap.set(item.id, existing ? mergePaperRecords(existing, item) : item);
    }
  };

  // Seed with existing disk items so temporary upstream hiccups preserve archive
  for (const prevMeta of prevIndex.papers || []) {
    const prevDetailPath = path.join(rootDir, 'public', prevMeta.detailPath || '');
    const prevDetail = readJsonIfExists(prevDetailPath, null);
    if (prevDetail) {
      mergedMap.set(prevDetail.id, prevDetail);
    }
  }

  const sourceJobs = [
    { meta: UPSTREAM_SOURCES.mulan, run: () => fetchMulanPapers({ fetchImpl, limit: mulanLimit }) },
    { meta: UPSTREAM_SOURCES.dengwei, run: () => fetchDengweiPapers({ fetchImpl }) },
    { meta: UPSTREAM_SOURCES.alloevil, run: () => fetchAlloevilPapers({ fetchImpl }) },
  ];

  for (const job of sourceJobs) {
    try {
      const fetched = await job.run();
      ingest(fetched);
      sourceStats.push({
        sourceId: job.meta.sourceId,
        sourceName: job.meta.sourceName,
        siteUrl: job.meta.siteUrl,
        repo: job.meta.repo,
        count: fetched.length,
        lastFetchedAt: nowIso,
        status: fetched.length > 0 ? 'ok' : 'degraded',
      });
      console.log(`[sync:papers] ${job.meta.sourceId}: fetched ${fetched.length} Agent papers`);
    } catch (err) {
      console.warn(`[sync:papers] ${job.meta.sourceId} degraded: ${err.message}`);
      sourceStats.push({
        sourceId: job.meta.sourceId,
        sourceName: job.meta.sourceName,
        siteUrl: job.meta.siteUrl,
        repo: job.meta.repo,
        count: 0,
        lastFetchedAt: nowIso,
        status: 'degraded',
      });
    }
  }

  // Ensure derivedQuestionId is preserved from index or extra-questions
  for (const eq of extraQuestionsFile.questions || []) {
    if (eq.sourcePaperId && mergedMap.has(eq.sourcePaperId)) {
      const rec = mergedMap.get(eq.sourcePaperId);
      rec.derivedQuestionId = eq.id;
    }
  }
  for (const [paperId, qId] of prevDerivedMap.entries()) {
    if (mergedMap.has(paperId)) {
      const rec = mergedMap.get(paperId);
      if (!rec.derivedQuestionId) rec.derivedQuestionId = qId;
    }
  }

  // Sort: newest date desc -> deep before structured -> heat desc
  const allPapers = [...mergedMap.values()].sort((a, b) => {
    const dateDiff = String(b.date || '').localeCompare(String(a.date || ''));
    if (dateDiff !== 0) return dateDiff;
    const depthDiff = (b.depth === 'deep' ? 1 : 0) - (a.depth === 'deep' ? 1 : 0);
    if (depthDiff !== 0) return depthDiff;
    return (b.heatScore ?? -1) - (a.heatScore ?? -1);
  });

  // Always retain any paper linked to an extracted question
  const linked = allPapers.filter((p) => Boolean(p.derivedQuestionId));
  const unlinked = allPapers.filter((p) => !p.derivedQuestionId);
  const selected = [...linked, ...unlinked].slice(0, MAX_PAPERS).sort((a, b) => {
    const dateDiff = String(b.date || '').localeCompare(String(a.date || ''));
    if (dateDiff !== 0) return dateDiff;
    const depthDiff = (b.depth === 'deep' ? 1 : 0) - (a.depth === 'deep' ? 1 : 0);
    if (depthDiff !== 0) return depthDiff;
    return (b.heatScore ?? -1) - (a.heatScore ?? -1);
  });

  const keepFiles = new Set();
  const indexItems = [];

  for (const paper of selected) {
    const fileName = `${safeFileId(paper.id)}.json`;
    const detailPath = `data/papers/items/${fileName}`;
    keepFiles.add(fileName);

    // Ensure valid chapterId
    const chapterId = CHAPTER_META[paper.chapterId] ? paper.chapterId : 'architecture';
    const relatedQuestionIds = allQuestions
      .filter((q) => q.chapterId === chapterId && q.id !== paper.derivedQuestionId)
      .slice(0, 4)
      .map((q) => q.id);

    const meta = {
      id: paper.id,
      ...(paper.arxivId ? { arxivId: paper.arxivId } : {}),
      ...(paper.arxivUrl ? { arxivUrl: paper.arxivUrl } : {}),
      date: paper.date,
      title: paper.title,
      englishTitle: paper.englishTitle || paper.title,
      authors: paper.authors || [],
      ...(paper.affiliation ? { affiliation: paper.affiliation } : {}),
      chapterId,
      topic: paper.topic || 'Agent 前沿研究',
      tags: paper.tags || [],
      depth: paper.depth,
      summary: paper.summary || '',
      ...(typeof paper.heatScore === 'number' ? { heatScore: paper.heatScore } : {}),
      ...(typeof paper.githubStars === 'number' ? { githubStars: paper.githubStars } : {}),
      ...(typeof paper.hfUpvotes === 'number' ? { hfUpvotes: paper.hfUpvotes } : {}),
      codeRepos: paper.codeRepos || [],
      projectPages: paper.projectPages || [],
      sources: paper.sources || [],
      detailPath,
      ...(paper.derivedQuestionId ? { derivedQuestionId: paper.derivedQuestionId } : {}),
    };

    const detail = {
      ...meta,
      ...(paper.structuredBrief ? { structuredBrief: paper.structuredBrief } : {}),
      blocks: paper.blocks || [],
      relatedQuestionIds,
    };

    indexItems.push(meta);
    fs.writeFileSync(path.join(itemsDir, fileName), JSON.stringify(detail, null, 2) + '\n', 'utf8');
  }

  // Cleanup stale detail JSON files
  for (const entry of fs.readdirSync(itemsDir)) {
    if (entry.endsWith('.json') && !keepFiles.has(entry)) {
      fs.unlinkSync(path.join(itemsDir, entry));
    }
  }

  const indexPayload = {
    updatedAt: nowIso,
    sourceStats,
    papers: indexItems,
  };
  fs.writeFileSync(path.join(papersDir, 'index.json'), JSON.stringify(indexPayload, null, 2) + '\n', 'utf8');

  console.log(`[sync:papers] wrote ${indexItems.length} merged Agent papers to public/data/papers/`);
  return indexPayload;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  syncPapers().catch((err) => {
    console.error('[sync:papers] failed:', err);
    process.exitCode = 1;
  });
}

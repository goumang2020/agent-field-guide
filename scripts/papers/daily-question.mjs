import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { CHAPTER_META, sanitizeText, VALID_CHAPTER_IDS, VALID_LAB_IDS } from './config.mjs';
import { loadCoreQuestionMeta } from './fetch-sources.mjs';
import { flattenPaperBlocksToText } from './markdown-ast.mjs';

const VALID_BLOCK_KINDS = new Set(['paragraph', 'table', 'flow', 'orderedList', 'code', 'callout']);
const FORBIDDEN_DOMAIN_RE = /(sankuai\.com|meituan\.com)/i;

function getShanghaiDate() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', 'utf8');
}

function tokenizeForDedup(str) {
  const cleaned = String(str || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const tokens = new Set();
  for (const part of cleaned.split(/\s+/).filter(Boolean)) {
    if (/[\u4e00-\u9fff]/.test(part) && part.length >= 2) {
      for (let i = 0; i < part.length - 1; i += 1) {
        tokens.add(part.slice(i, i + 2));
      }
    } else if (part.length >= 2) {
      tokens.add(part);
    }
  }
  return tokens;
}

export function isDuplicateQuestion(candidate, existingQuestions) {
  const candTitle = String(candidate.title || '').trim().toLowerCase();
  const candOriginal = String(candidate.original || '').trim().toLowerCase();
  const candTokens = tokenizeForDedup(`${candidate.title} ${candidate.original}`);

  for (const ex of existingQuestions) {
    const exTitle = String(ex.title || '').trim().toLowerCase();
    const exOriginal = String(ex.original || '').trim().toLowerCase();
    if (!exTitle) continue;
    if (candTitle === exTitle || (candOriginal && exOriginal && candOriginal === exOriginal)) {
      return { duplicate: true, matchedId: ex.id, reason: `exact match with ${ex.id}` };
    }
    if (candTitle.length >= 6 && exTitle.length >= 6 && (candTitle.includes(exTitle) || exTitle.includes(candTitle))) {
      return { duplicate: true, matchedId: ex.id, reason: `title containment with ${ex.id}` };
    }
    const exTokens = tokenizeForDedup(`${ex.title} ${ex.original}`);
    if (candTokens.size === 0 || exTokens.size === 0) continue;
    let intersection = 0;
    for (const t of candTokens) {
      if (exTokens.has(t)) intersection += 1;
    }
    const union = candTokens.size + exTokens.size - intersection;
    const jaccard = union > 0 ? intersection / union : 0;
    if (jaccard >= 0.6) {
      return { duplicate: true, matchedId: ex.id, reason: `high similarity (${jaccard.toFixed(2)}) with ${ex.id}` };
    }
  }
  return { duplicate: false };
}

export function validateExtractedQuestion(payload, existingQuestions) {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, reason: 'LLM 返回非 JSON 对象' };
  }
  if (!payload.canExtract) {
    return { valid: false, reason: sanitizeText(payload.reason || '模型判定当日候选论文不适合提炼新题') };
  }
  if (typeof payload.qualityScore !== 'number' || payload.qualityScore < 8) {
    return { valid: false, reason: `质量分 ${payload.qualityScore ?? 'N/A'} 未达到 8 分门槛` };
  }

  const q = payload.question;
  if (!q || typeof q !== 'object') {
    return { valid: false, reason: '缺少 question 对象' };
  }

  const requiredStrings = ['title', 'direction', 'original', 'thesis', 'speech', 'pitfall'];
  for (const field of requiredStrings) {
    if (typeof q[field] !== 'string' || !q[field].trim()) {
      return { valid: false, reason: `缺少必填字段 ${field}` };
    }
  }

  if (!VALID_CHAPTER_IDS.has(q.chapterId)) {
    return { valid: false, reason: `无效 chapterId: ${q.chapterId}` };
  }
  if (!VALID_LAB_IDS.has(q.labId)) {
    return { valid: false, reason: `无效 labId: ${q.labId}` };
  }

  if (!Array.isArray(q.sections) || q.sections.length < 2) {
    return { valid: false, reason: 'sections 至少需要 2 个小节' };
  }
  for (const sec of q.sections) {
    if (!sec?.title || !Array.isArray(sec.blocks) || sec.blocks.length === 0) {
      return { valid: false, reason: 'section 缺少标题或 blocks' };
    }
    for (const blk of sec.blocks) {
      if (!VALID_BLOCK_KINDS.has(blk?.kind)) {
        return { valid: false, reason: `不支持的 block 类型: ${blk?.kind}` };
      }
    }
  }

  if (!Array.isArray(q.followups) || q.followups.length < 2) {
    return { valid: false, reason: 'followups 至少需要 2 个追问' };
  }
  for (const f of q.followups) {
    if (!f?.q?.trim() || !f?.a?.trim()) {
      return { valid: false, reason: 'followup 缺少问答内容' };
    }
  }

  const serialized = JSON.stringify(q);
  if (FORBIDDEN_DOMAIN_RE.test(serialized)) {
    return { valid: false, reason: '内容包含禁止的内部域名' };
  }

  const dedup = isDuplicateQuestion(q, existingQuestions);
  if (dedup.duplicate) {
    return { valid: false, reason: `与存量题库重复（${dedup.reason}）` };
  }

  return { valid: true };
}

function selectCandidates(papers, usedPaperIds, targetDate, windowDays = 7) {
  const targetMs = Date.parse(`${targetDate}T23:59:59Z`);
  const cutoffMs = targetMs - windowDays * 86400000;

  return papers
    .filter((p) => {
      if (p.derivedQuestionId || usedPaperIds.has(p.id)) return false;
      const pMs = Date.parse(`${p.date}T00:00:00Z`);
      if (Number.isNaN(pMs)) return false;
      return pMs >= cutoffMs && pMs <= targetMs + 86400000;
    })
    .sort((a, b) => {
      const depthDiff = (b.depth === 'deep' ? 1 : 0) - (a.depth === 'deep' ? 1 : 0);
      if (depthDiff !== 0) return depthDiff;
      const heatDiff = (b.heatScore ?? -1) - (a.heatScore ?? -1);
      if (heatDiff !== 0) return heatDiff;
      return String(b.date).localeCompare(String(a.date));
    })
    .slice(0, 3);
}

function selectStockFallback({ allQuestions, entries, targetDate }) {
  const recent30 = new Set(entries.slice(0, 30).map((e) => e.questionId));
  let pool = allQuestions.filter((q) => !recent30.has(q.id));
  if (pool.length === 0) {
    pool = [...allQuestions];
  }

  const recentChapters = new Set(entries.slice(0, 3).map((e) => e.chapterId));
  const chapterRotatedPool = pool.filter((q) => !recentChapters.has(q.chapterId));
  const finalPool = chapterRotatedPool.length > 0 ? chapterRotatedPool : pool;

  const hash = crypto.createHash('sha256').update(targetDate).digest();
  const index = hash.readUInt32BE(0) % finalPool.length;
  return finalPool[index];
}

async function defaultLlmClient({ candidatePapers, existingQuestions, env }) {
  const apiKey = env.LLM_API_KEY || env.OPENAI_API_KEY || env.DEEPSEEK_API_KEY;
  if (!apiKey) return null;
  const baseUrl = (env.LLM_BASE_URL || env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = env.LLM_MODEL || (env.DEEPSEEK_API_KEY && !env.OPENAI_API_KEY ? 'deepseek-chat' : 'gpt-4o-mini');

  const existingSummary = existingQuestions
    .map((q) => `- [${q.id}] ${q.title}: ${q.thesis || q.original}`)
    .join('\n');

  const papersPayload = candidatePapers.map((p) => ({
    id: p.id,
    title: p.title,
    englishTitle: p.englishTitle,
    date: p.date,
    topic: p.topic,
    chapterId: p.chapterId,
    summary: p.summary,
    excerpt: p.excerpt,
  }));

  const systemPrompt = [
    '你是资深 AI Agent 系统架构面试官与工程导读编辑。',
    '请评估候选 Agent 论文，判断是否能提炼出一道高质量、工程可落地、且不与现有题库重复的技术面试题。',
    '严格只基于提供论文的机制、数字与局限性撰稿，禁止编造数据或未实测结论。',
    '输出必须是合法 JSON，结构如下：',
    '{ "canExtract": boolean, "qualityScore": number(1-10), "reason": string, "paperId": string, "question": { "title": string, "direction": string, "chapterId": "thinking"|"architecture"|"business"|"collaboration"|"service"|"scale"|"governance", "labId": "reasoning"|"function-calling"|"circuit-breaker"|"context-memory"|"architecture-decision"|"multi-agent"|"peak-schedule-cas"|"state-machine-handoff", "original": string, "thesis": string, "sections": [{"title": string, "blocks": [{"kind":"paragraph","runs":[{"text":string,"bold"?:boolean,"code"?:boolean}]} | {"kind":"table","headers":string[],"rows":string[][]} | {"kind":"flow","steps":string[]} | {"kind":"callout","label":string,"text":string}]}], "speech": string, "pitfall": string, "followups": [{"q":string,"a":string}], "relatedIds": string[] } }',
    '若没有论文值得提炼新题，返回 {"canExtract": false, "qualityScore": 5, "reason": "..."}。',
  ].join('\n');

  const userPrompt = `【现有题库（用于去重）】\n${existingSummary}\n\n【今日候选论文】\n${JSON.stringify(papersPayload, null, 2)}`;

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });

  if (!res.ok) {
    throw new Error(`LLM HTTP ${res.status}: ${await res.text()}`);
  }
  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error('LLM returned empty content');
  return JSON.parse(content);
}

function nextExtraQuestionNumber(extraQuestions) {
  let maxNum = 0;
  for (const q of extraQuestions) {
    const m = String(q.id || '').match(/^pq(\d+)$/i);
    if (m) maxNum = Math.max(maxNum, Number(m[1]));
  }
  return maxNum + 1;
}

export async function runDailyQuestion({
  rootDir = process.cwd(),
  date,
  force = false,
  env = process.env,
  llmClient,
} = {}) {
  const targetDate = date || getShanghaiDate();
  const nowIso = new Date().toISOString();

  const papersIndexPath = path.join(rootDir, 'public/data/papers/index.json');
  const extraPath = path.join(rootDir, 'public/data/extra-questions.json');
  const dailyPath = path.join(rootDir, 'public/data/daily-questions.json');

  const papersIndex = readJson(papersIndexPath, { updatedAt: nowIso, sourceStats: [], papers: [] });
  const extraFile = readJson(extraPath, { updatedAt: nowIso, questions: [] });
  const dailyFile = readJson(dailyPath, { updatedAt: nowIso, latestDate: '', entries: [] });

  const coreQuestions = loadCoreQuestionMeta(rootDir);
  const existingExtra = Array.isArray(extraFile.questions) ? extraFile.questions : [];
  const allQuestions = [...coreQuestions, ...existingExtra];
  const entries = Array.isArray(dailyFile.entries) ? [...dailyFile.entries] : [];

  const existingEntry = entries.find((e) => e.date === targetDate);
  if (existingEntry && !force) {
    console.log(`[sync:daily] ${targetDate} already exists (${existingEntry.questionId}, ${existingEntry.mode}), skipping.`);
    return existingEntry;
  }

  const usedPaperIds = new Set(existingExtra.map((q) => q.sourcePaperId).filter(Boolean));
  const candidates = selectCandidates(papersIndex.papers || [], usedPaperIds, targetDate, 7);
  const evaluatedPaperIds = candidates.map((p) => p.id);

  // Enrich candidates with condensed paper text for LLM evaluation
  const enrichedCandidates = candidates.map((p) => {
    const detailFile = path.join(rootDir, 'public', p.detailPath || '');
    const detail = readJson(detailFile, null);
    const excerpt = detail?.blocks ? flattenPaperBlocksToText(detail.blocks, 10000) : p.summary;
    return { ...p, excerpt };
  });

  const hasApiKey = Boolean(env.LLM_API_KEY || env.OPENAI_API_KEY || env.DEEPSEEK_API_KEY);
  const invokeLlm = llmClient || (hasApiKey ? defaultLlmClient : null);

  let selectedEntry = null;
  let fallbackReason = '';

  if (enrichedCandidates.length === 0) {
    fallbackReason = '近 7 天窗口内无未提炼的候选 Agent 论文，自动从存量题库轮换每日一题。';
  } else if (!invokeLlm) {
    fallbackReason = `已评估近 7 天 ${enrichedCandidates.length} 篇候选论文，当前环境未配置 LLM_API_KEY，按规则从存量题库轮换每日一题。`;
  } else {
    try {
      const llmResp = await invokeLlm({
        candidatePapers: enrichedCandidates,
        existingQuestions: allQuestions,
        targetDate,
        env,
      });
      const validation = validateExtractedQuestion(llmResp, allQuestions);
      if (validation.valid) {
        const pickedPaper =
          enrichedCandidates.find((p) => p.id === llmResp.paperId) || enrichedCandidates[0];
        const nextNum = nextExtraQuestionNumber(existingExtra);
        const qId = `pq${nextNum}`;
        const numLabel = `P${String(nextNum).padStart(2, '0')}`;
        const coreIdSet = new Set(allQuestions.map((q) => q.id));
        const relatedIds = Array.isArray(llmResp.question.relatedIds)
          ? llmResp.question.relatedIds.filter((id) => coreIdSet.has(id)).slice(0, 4)
          : [];

        const newQuestion = {
          id: qId,
          number: numLabel,
          round: `论文拓展 · ${numLabel}`,
          roundGroup: 'paper',
          chapterId: llmResp.question.chapterId,
          title: sanitizeText(llmResp.question.title),
          original: sanitizeText(llmResp.question.original),
          thesis: sanitizeText(llmResp.question.thesis),
          sections: llmResp.question.sections,
          speech: sanitizeText(llmResp.question.speech),
          pitfall: sanitizeText(llmResp.question.pitfall),
          followups: llmResp.question.followups,
          refs: [],
          relatedIds,
          labId: llmResp.question.labId,
          origin: 'paper',
          sourcePaperId: pickedPaper.id,
          sourcePaperTitle: pickedPaper.title,
          sourcePaperUrl:
            pickedPaper.arxivUrl || pickedPaper.sources?.[0]?.siteUrl || 'https://arxiv.org',
          extractedDate: targetDate,
          direction: sanitizeText(llmResp.question.direction),
        };

        existingExtra.push(newQuestion);
        writeJson(extraPath, { updatedAt: nowIso, questions: existingExtra });

        // Back-link derivedQuestionId in papers/index.json and item JSON
        const idxPaper = (papersIndex.papers || []).find((p) => p.id === pickedPaper.id);
        if (idxPaper) {
          idxPaper.derivedQuestionId = qId;
          papersIndex.updatedAt = nowIso;
          writeJson(papersIndexPath, papersIndex);
          if (idxPaper.detailPath) {
            const detailPath = path.join(rootDir, 'public', idxPaper.detailPath);
            const detail = readJson(detailPath, null);
            if (detail) {
              detail.derivedQuestionId = qId;
              writeJson(detailPath, detail);
            }
          }
        }

        selectedEntry = {
          date: targetDate,
          questionId: qId,
          mode: 'paper-extracted',
          direction: newQuestion.direction,
          chapterId: newQuestion.chapterId,
          paperId: pickedPaper.id,
          paperTitle: pickedPaper.title,
          decisionReason: sanitizeText(llmResp.reason || `基于候选论文《${pickedPaper.title}》提炼出工程新题（质量分 ${llmResp.qualityScore}/10）。`),
          evaluatedPaperIds,
        };
      } else {
        fallbackReason = `评估 ${enrichedCandidates.length} 篇候选论文后未新增题目（${validation.reason}），回退至存量题库轮换。`;
      }
    } catch (err) {
      fallbackReason = `LLM 提炼调用异常（${sanitizeText(err.message)}），安全回退至存量题库轮换。`;
    }
  }

  if (!selectedEntry) {
    const pickedStock = selectStockFallback({ allQuestions, entries, targetDate });
    const chapterName = CHAPTER_META[pickedStock.chapterId]?.name || 'Agent 工程';
    selectedEntry = {
      date: targetDate,
      questionId: pickedStock.id,
      mode: 'stock-fallback',
      direction: pickedStock.direction || chapterName,
      chapterId: pickedStock.chapterId,
      decisionReason: fallbackReason,
      evaluatedPaperIds,
    };
  }

  const nextEntries = entries
    .filter((e) => e.date !== targetDate)
    .concat(selectedEntry)
    .sort((a, b) => b.date.localeCompare(a.date));

  writeJson(dailyPath, {
    updatedAt: nowIso,
    latestDate: nextEntries[0]?.date || targetDate,
    entries: nextEntries,
  });

  console.log(`[sync:daily] ${targetDate} -> ${selectedEntry.questionId} (${selectedEntry.mode})`);
  return selectedEntry;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2);
  let date;
  let force = false;
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--date' && args[i + 1]) {
      date = args[i + 1];
      i += 1;
    } else if (args[i] === '--force') {
      force = true;
    }
  }
  runDailyQuestion({ date, force }).catch((err) => {
    console.error('[sync:daily] failed:', err);
    process.exitCode = 1;
  });
}

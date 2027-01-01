import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const mdPath = path.join(root, 'Agent工程导读-22题.md');
const md = fs.readFileSync(mdPath, 'utf8');

function assert(cond, msg) {
  if (!cond) {
    console.error(`FAIL: ${msg}`);
    process.exitCode = 1;
  }
}

// 1. Parse all 22 question anchors from markdown
const mdQuestions = [];
const sectionRegex = /<a id="(q\d+)"><\/a>\s+###?\s*([^:\n]+)：([^\n]+)\n+\*\*原题：\*\*\s*([^\n]+)/g;
let m;
while ((m = sectionRegex.exec(md)) !== null) {
  mdQuestions.push({ id: m[1], round: m[2].trim(), title: m[3].trim(), original: m[4].trim() });
}

assert(mdQuestions.length === 22, `Expected 22 questions in markdown, found ${mdQuestions.length}`);

// 2. Read TS source files and verify question alignment
const r1 = fs.readFileSync(path.join(root, 'src/data/questions-round1.ts'), 'utf8');
const r2 = fs.readFileSync(path.join(root, 'src/data/questions-round2.ts'), 'utf8');
const allQText = r1 + '\n' + r2;

for (const mq of mdQuestions) {
  assert(allQText.includes(`id: '${mq.id}'`), `Missing question id: ${mq.id}`);
  assert(allQText.includes(`title: '${mq.title}'`), `Title mismatch for ${mq.id}: ${mq.title}`);
  assert(allQText.includes(`original: '${mq.original}'`), `Original mismatch for ${mq.id}`);
}

// 3. Verify chapters cover all 22 questions exactly once
const chaptersSrc = fs.readFileSync(path.join(root, 'src/data/chapters.ts'), 'utf8');
const chapterMatches = [...chaptersSrc.matchAll(/ids:\s*\[([^\]]+)\]/g)];
assert(chapterMatches.length === 7, `Expected 7 chapters, found ${chapterMatches.length}`);
const chapterIds = chapterMatches.flatMap((c) => [...c[1].matchAll(/'(q\d+)'/g)].map((x) => x[1]));
assert(chapterIds.length === 22, `Expected 22 total chapter refs, found ${chapterIds.length}`);
assert(new Set(chapterIds).size === 22, 'Duplicate question ID found across chapters');

// 4. Verify 21 sources and URL format
const sourcesSrc = fs.readFileSync(path.join(root, 'src/data/sources.ts'), 'utf8');
const sourceUrls = [...sourcesSrc.matchAll(/url:\s*'([^']+)'/g)].map((x) => x[1]);
assert(sourceUrls.length === 21, `Expected 21 source URLs, found ${sourceUrls.length}`);
for (const url of sourceUrls) {
  assert(/^https:\/\/.+/.test(url), `Invalid source URL: ${url}`);
}

// 5. Verify 8 labs registered and referenced in LabRenderer
const labsSrc = fs.readFileSync(path.join(root, 'src/data/labs.ts'), 'utf8');
const labRendererSrc = fs.readFileSync(path.join(root, 'src/components/labs/LabRenderer.tsx'), 'utf8');
const labIds = [...labsSrc.matchAll(/^\s{4}id:\s*'([^']+)'/gm)].map((x) => x[1]);
assert(labIds.length === 8, `Expected 8 labs, found ${labIds.length}`);
for (const id of labIds) {
  assert(labRendererSrc.includes(`case '${id}':`), `LabRenderer missing case for lab: ${id}`);
}

// 6. Verify no internal company domains leaked into source/config/lockfile/docs
function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

const filesToScan = [
  ...walk(path.join(root, 'src')),
  path.join(root, 'package.json'),
  path.join(root, 'pnpm-lock.yaml'),
  path.join(root, 'README.md'),
  path.join(root, 'index.html'),
];

const forbidden = /(sankuai\.com|meituan\.com)/i;
for (const file of filesToScan) {
  if (!fs.existsSync(file)) continue;
  const content = fs.readFileSync(file, 'utf8');
  assert(!forbidden.test(content), `Forbidden internal domain found in ${path.relative(root, file)}`);
}

// 7. Verify dynamic papers, extra questions, and daily questions data integrity
const validChapterIds = new Set([...chaptersSrc.matchAll(/^\s{4}id:\s*'([^']+)'/gm)].map((x) => x[1]));
const validLabIds = new Set(labIds);
const coreQuestionIds = new Set(mdQuestions.map((q) => q.id));

const dataDir = path.join(root, 'public/data');
if (fs.existsSync(dataDir)) {
  for (const file of walk(dataDir)) {
    const content = fs.readFileSync(file, 'utf8');
    assert(!forbidden.test(content), `Forbidden internal domain found in ${path.relative(root, file)}`);
  }
}

const papersIndexPath = path.join(root, 'public/data/papers/index.json');
assert(fs.existsSync(papersIndexPath), 'Missing public/data/papers/index.json');
let paperIds = new Set();
let papersCount = 0;
if (fs.existsSync(papersIndexPath)) {
  const papersIndex = JSON.parse(fs.readFileSync(papersIndexPath, 'utf8'));
  assert(Array.isArray(papersIndex.papers) && papersIndex.papers.length > 0, 'papers index must be non-empty');
  assert(Array.isArray(papersIndex.sourceStats) && papersIndex.sourceStats.length > 0, 'sourceStats must be non-empty');
  papersCount = papersIndex.papers.length;
  for (const p of papersIndex.papers) {
    assert(Boolean(p.id && p.title && p.detailPath), `Paper missing required fields: ${JSON.stringify(p.id)}`);
    assert(!paperIds.has(p.id), `Duplicate paper id: ${p.id}`);
    paperIds.add(p.id);
    assert(validChapterIds.has(p.chapterId), `Invalid chapterId ${p.chapterId} on paper ${p.id}`);
    assert(Array.isArray(p.sources) && p.sources.length > 0, `Paper ${p.id} missing sources`);
    for (const s of p.sources || []) {
      assert(/^https?:\/\/.+/.test(s.siteUrl), `Invalid source siteUrl on paper ${p.id}: ${s.siteUrl}`);
    }
    const detailAbs = path.join(root, 'public', p.detailPath);
    assert(fs.existsSync(detailAbs), `Missing paper detail JSON: ${p.detailPath}`);
    if (fs.existsSync(detailAbs)) {
      const detail = JSON.parse(fs.readFileSync(detailAbs, 'utf8'));
      assert(Array.isArray(detail.blocks), `Paper detail ${p.id} missing blocks array`);
    }
  }
}

const extraPath = path.join(root, 'public/data/extra-questions.json');
assert(fs.existsSync(extraPath), 'Missing public/data/extra-questions.json');
const allQuestionIds = new Set(coreQuestionIds);
let extraCount = 0;
if (fs.existsSync(extraPath)) {
  const extraFile = JSON.parse(fs.readFileSync(extraPath, 'utf8'));
  assert(Array.isArray(extraFile.questions), 'extra-questions.json missing questions array');
  extraCount = extraFile.questions.length;
  for (const q of extraFile.questions) {
    assert(Boolean(q.id && q.title && q.original && q.thesis), `Extra question missing fields: ${q.id}`);
    assert(!allQuestionIds.has(q.id), `Duplicate question id across bank: ${q.id}`);
    allQuestionIds.add(q.id);
    assert(validChapterIds.has(q.chapterId), `Invalid chapterId ${q.chapterId} on ${q.id}`);
    assert(validLabIds.has(q.labId), `Invalid labId ${q.labId} on ${q.id}`);
    assert(Array.isArray(q.sections) && q.sections.length >= 2, `Extra question ${q.id} needs >= 2 sections`);
    assert(Array.isArray(q.followups) && q.followups.length >= 2, `Extra question ${q.id} needs >= 2 followups`);
    if (q.sourcePaperId) {
      assert(paperIds.has(q.sourcePaperId), `Extra question ${q.id} references missing paper ${q.sourcePaperId}`);
    }
  }
}

const dailyPath = path.join(root, 'public/data/daily-questions.json');
assert(fs.existsSync(dailyPath), 'Missing public/data/daily-questions.json');
let dailyCount = 0;
if (fs.existsSync(dailyPath)) {
  const dailyFile = JSON.parse(fs.readFileSync(dailyPath, 'utf8'));
  assert(Array.isArray(dailyFile.entries) && dailyFile.entries.length > 0, 'daily-questions.json must have entries');
  dailyCount = dailyFile.entries.length;
  const seenDates = new Set();
  for (const entry of dailyFile.entries) {
    assert(/^\d{4}-\d{2}-\d{2}$/.test(entry.date), `Invalid daily entry date: ${entry.date}`);
    assert(!seenDates.has(entry.date), `Duplicate daily entry date: ${entry.date}`);
    seenDates.add(entry.date);
    assert(
      entry.mode === 'paper-extracted' || entry.mode === 'stock-fallback',
      `Invalid daily mode on ${entry.date}: ${entry.mode}`,
    );
    assert(allQuestionIds.has(entry.questionId), `Daily entry ${entry.date} references unknown question ${entry.questionId}`);
    assert(validChapterIds.has(entry.chapterId), `Daily entry ${entry.date} has invalid chapterId ${entry.chapterId}`);
    assert(Boolean(entry.decisionReason), `Daily entry ${entry.date} missing decisionReason`);
  }
}

if (!process.exitCode) {
  console.log(
    `OK: ${mdQuestions.length} core questions aligned, ${extraCount} paper questions, ${dailyCount} daily entries, ${papersCount} papers, ${chapterMatches.length} chapters verified, ${sourceUrls.length} sources valid, ${labIds.length} labs registered, 0 internal domains leaked.`,
  );
}


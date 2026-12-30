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

if (!process.exitCode) {
  console.log(
    `OK: ${mdQuestions.length} questions aligned, ${chapterMatches.length} chapters verified, ${sourceUrls.length} sources valid, ${labIds.length} labs registered, 0 internal domains leaked.`,
  );
}

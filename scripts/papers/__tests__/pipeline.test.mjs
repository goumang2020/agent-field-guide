import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  isAgentRelevant,
  isMulanAgentPaper,
  mapToChapterAndLab,
  normalizeArxivId,
  sanitizeText,
  sanitizeUrl,
} from '../config.mjs';
import { runDailyQuestion, validateExtractedQuestion } from '../daily-question.mjs';
import { parseMarkdownToBlocks, parseMulanArticle } from '../markdown-ast.mjs';

function setupTempWorkspace() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'afg-pipeline-test-'));
  fs.mkdirSync(path.join(dir, 'src/data'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'public/data/papers/items'), { recursive: true });

  // Minimal core question fixtures matching loadCoreQuestionMeta parser format
  fs.writeFileSync(
    path.join(dir, 'src/data/questions-round1.ts'),
    `export const QUESTIONS_ROUND_1 = [
  {
    id: 'q1',
    number: '01',
    chapterId: 'thinking',
    title: 'CoT、ReAct 与自我反思',
    original: '详细讲一下 ReAct、CoT、Self-reflection 的区别？',
    thesis: '三者可以组合。',
    labId: 'reasoning',
  },
  {
    id: 'q6',
    number: '06',
    chapterId: 'architecture',
    title: '上下文窗口与记忆设计',
    original: 'Agent 的长期记忆和上下文预算怎么管理？',
    thesis: '分层存储，关键字段置顶。',
    labId: 'context-memory',
  },
];
`,
  );
  fs.writeFileSync(path.join(dir, 'src/data/questions-round2.ts'), 'export const QUESTIONS_ROUND_2 = [];\n');

  const paper = {
    id: '2612.99999',
    arxivId: '2612.99999',
    arxivUrl: 'https://arxiv.org/abs/2612.99999',
    date: '2026-12-29',
    title: 'ToolGuard: 受控工具参数校验框架',
    englishTitle: 'ToolGuard: Controlled Tool Argument Validation',
    authors: ['Alice', 'Bob'],
    chapterId: 'thinking',
    topic: 'Agent 技能与工具调用',
    tags: ['Agent', 'Tool Use'],
    depth: 'deep',
    summary: '提出参数语义校验层，拦截格式正确但值错误的调用。',
    heatScore: 81.5,
    codeRepos: ['https://github.com/example/toolguard'],
    projectPages: [],
    sources: [
      {
        sourceId: 'mulan-analysis',
        sourceName: '木兰论文解读',
        repo: 'shibing624/ai-paper-analysis',
        siteUrl: 'https://shibing624.github.io/ai-paper-analysis/',
        kind: 'deep-article',
      },
    ],
    detailPath: 'data/papers/items/2612.99999.json',
  };

  fs.writeFileSync(
    path.join(dir, 'public/data/papers/index.json'),
    JSON.stringify({ updatedAt: '2026-12-30T00:00:00Z', sourceStats: [], papers: [paper] }, null, 2),
  );
  fs.writeFileSync(
    path.join(dir, 'public/data/papers/items/2612.99999.json'),
    JSON.stringify(
      {
        ...paper,
        blocks: [
          { kind: 'heading', level: 2, text: '核心机制', id: 'psec-0' },
          { kind: 'paragraph', runs: [{ type: 'text', text: '通过规则与轻量验证器拦截语义错误参数。' }] },
        ],
        relatedQuestionIds: ['q1'],
      },
      null,
      2,
    ),
  );
  fs.writeFileSync(
    path.join(dir, 'public/data/extra-questions.json'),
    JSON.stringify({ updatedAt: '2026-12-29T00:00:00Z', questions: [] }, null, 2),
  );
  fs.writeFileSync(
    path.join(dir, 'public/data/daily-questions.json'),
    JSON.stringify({ updatedAt: '2026-12-29T00:00:00Z', latestDate: '', entries: [] }, null, 2),
  );

  return dir;
}

describe('markdown-ast parser', () => {
  it('parses headings, tables, code blocks, images with captions, and inline runs', () => {
    const md = [
      '## 核心设计',
      '',
      '这是 **加粗** 与 `code` 以及 $x^2+1$ 和 [论文](https://arxiv.org/abs/2612.12345)。',
      '',
      '![架构图](https://arxiv.org/html/2612.12345v1/fig1.png)',
      '',
      '*图 1：系统总体流程图*',
      '',
      '| 模块 | 职责 |',
      '| --- | --- |',
      '| Planner | 任务分解 |',
      '',
      '```python',
      'print("ok")',
      '```',
      '',
      '1. 第一步',
      '2. 第二步',
    ].join('\n');

    const blocks = parseMarkdownToBlocks(md);
    assert.equal(blocks[0].kind, 'heading');
    assert.equal(blocks[0].id, 'psec-0');

    assert.equal(blocks[1].kind, 'paragraph');
    assert.ok(blocks[1].runs.some((r) => r.type === 'bold' && r.text === '加粗'));
    assert.ok(blocks[1].runs.some((r) => r.type === 'code' && r.text === 'code'));
    assert.ok(blocks[1].runs.some((r) => r.type === 'math' && r.text === 'x^2+1'));
    assert.ok(blocks[1].runs.some((r) => r.type === 'link' && r.href === 'https://arxiv.org/abs/2612.12345'));

    assert.equal(blocks[2].kind, 'image');
    assert.equal(blocks[2].caption, '图 1：系统总体流程图');

    assert.equal(blocks[3].kind, 'table');
    assert.deepEqual(blocks[3].headers, ['模块', '职责']);
    assert.deepEqual(blocks[3].rows, [['Planner', '任务分解']]);

    assert.equal(blocks[4].kind, 'code');
    assert.equal(blocks[4].lang, 'python');

    assert.equal(blocks[5].kind, 'list');
    assert.equal(blocks[5].ordered, true);
    assert.equal(blocks[5].items.length, 2);
  });

  it('extracts mulan article metadata and strips redundant H1 and info table', () => {
    const md = [
      '# 记忆不该只是参考资料',
      '',
      '**核心摘要：**本文提出程序化记忆门控。',
      '',
      '## 论文信息',
      '',
      '| 项目 | 内容 |',
      '| --- | --- |',
      '| 英文标题 | MemAP: Memory as Programs |',
      '| 作者 | Alice、Bob |',
      '| 机构 | Example Lab |',
      '| arXiv | [2612.38570](https://arxiv.org/abs/2612.38570) |',
      '',
      '---',
      '',
      '## 正文第一段',
      '',
      '真实内容。',
    ].join('\n');

    const parsed = parseMulanArticle(md, '202612/20261227_MemAP_论文解读.md');
    assert.equal(parsed.title, '记忆不该只是参考资料');
    assert.equal(parsed.englishTitle, 'MemAP: Memory as Programs');
    assert.deepEqual(parsed.authors, ['Alice', 'Bob']);
    assert.equal(parsed.affiliation, 'Example Lab');
    assert.equal(parsed.arxivId, '2612.38570');
    assert.equal(parsed.date, '2026-12-27');
    assert.equal(parsed.summary, '本文提出程序化记忆门控。');
    assert.equal(parsed.blocks[0].kind, 'heading');
    assert.equal(parsed.blocks[0].text, '正文第一段');
  });
});

describe('config filters and sanitizers', () => {
  it('normalizes arXiv IDs and sanitizes forbidden domains/URLs', () => {
    assert.equal(normalizeArxivId('https://arxiv.org/abs/2612.41450v2'), '2612.41450');
    assert.equal(sanitizeUrl('http://arxiv.org/abs/2612.41450v1'), 'https://arxiv.org/abs/2612.41450v1');
    assert.equal(sanitizeUrl('javascript:alert(1)'), '');
    assert.equal(sanitizeUrl('https://internal.meituan.com/doc'), '');
    assert.equal(sanitizeText('see sankuai.com for info'), 'see [redacted-domain] for info');
  });

  it('filters LLM Agent papers accurately and rejects unrelated false positives', () => {
    assert.equal(isMulanAgentPaper('202612/20261228_RSIGalaxy.md', 'RSI 与智能体自进化'), true);
    assert.equal(isMulanAgentPaper('202612/20261228_RSIBench.md', '评估与基准'), true);
    assert.equal(isMulanAgentPaper('202612/20261220_DEFECT_KV.md', '模型架构与训练'), false);

    assert.equal(
      isAgentRelevant({
        englishTitle: 'Solo or Spawn: Do Coding Agents Delegate When It Pays Off?',
        tldr: '研究编码智能体在任务中是否合理委派子代理。',
        categories: ['cs.AI', 'cs.SE'],
      }),
      true,
    );
    assert.equal(
      isAgentRelevant({
        englishTitle: 'Robust Decision Support for Sequential Mining Investment',
        tldr: '用多阶段鲁棒优化研究商品价格不确定性下的矿业投资。',
        topics: ['ml_theory', 'rl_agents'],
        categories: ['cs.LG'],
      }),
      false,
    );
    assert.equal(
      isAgentRelevant({
        englishTitle: 'ReBound: Readout-Aware Boundary Pruning for Efficient Mamba Prefill',
        tldr: '在 Mamba 模型 prefill 阶段删除低影响边界表征。',
        categories: ['cs.LG'],
      }),
      false,
    );
  });

  it('maps papers deterministically to the 7 engineering chapters and labs', () => {
    assert.equal(
      mapToChapterAndLab({ title: '多智能体协作回声问题', topic: '多智能体协同' }).chapterId,
      'collaboration',
    );
    assert.equal(
      mapToChapterAndLab({ title: '长期记忆写入器 MemoraX', topic: '记忆系统' }).chapterId,
      'architecture',
    );
    assert.equal(
      mapToChapterAndLab({ englishTitle: 'The Intelligence Control Plane: Joule and Dollar' }).chapterId,
      'scale',
    );
  });
});

describe('daily-question engine', () => {
  it('extracts and back-links a valid paper question when LLM approves', async () => {
    const dir = setupTempWorkspace();
    const mockLlm = async () => ({
      canExtract: true,
      qualityScore: 9,
      reason: 'ToolGuard 补充了参数语义错值检测视角。',
      paperId: '2612.99999',
      question: {
        title: '工具参数语义错值检测',
        direction: '工具调用与参数护栏',
        chapterId: 'thinking',
        labId: 'function-calling',
        original: 'JSON Schema 校验通过后，如何拦截格式正确但业务语义错误的工具参数？',
        thesis: '语法校验只守结构，语义护栏必须回查权威上下文与约束规则。',
        sections: [
          { title: '失效根因', blocks: [{ kind: 'paragraph', runs: [{ text: 'Schema 无法发现张冠李戴的订单号。' }] }] },
          { title: '拦截流程', blocks: [{ kind: 'flow', steps: ['Schema', '语义规则', '权威核验'] }] },
        ],
        speech: '我会把参数校验分成结构层和业务语义层。',
        pitfall: '以为开启严格模式就不会传错值。',
        followups: [
          { q: '为什么不能全靠重试解决？', a: '没有新事实输入时重试容易重复出错。' },
          { q: '高危写操作怎么办？', a: '强制只读核验或二次确认。' },
        ],
        relatedIds: ['q1'],
      },
    });

    const entry = await runDailyQuestion({ rootDir: dir, date: '2026-12-30', llmClient: mockLlm });
    assert.equal(entry.mode, 'paper-extracted');
    assert.equal(entry.questionId, 'pq1');

    const extra = JSON.parse(fs.readFileSync(path.join(dir, 'public/data/extra-questions.json'), 'utf8'));
    assert.equal(extra.questions.length, 1);
    assert.equal(extra.questions[0].sourcePaperId, '2612.99999');

    const papersIdx = JSON.parse(fs.readFileSync(path.join(dir, 'public/data/papers/index.json'), 'utf8'));
    assert.equal(papersIdx.papers[0].derivedQuestionId, 'pq1');

    const itemJson = JSON.parse(fs.readFileSync(path.join(dir, 'public/data/papers/items/2612.99999.json'), 'utf8'));
    assert.equal(itemJson.derivedQuestionId, 'pq1');

    // Idempotency check
    const rerun = await runDailyQuestion({ rootDir: dir, date: '2026-12-30', llmClient: mockLlm });
    assert.equal(rerun.questionId, 'pq1');
    const extraAfter = JSON.parse(fs.readFileSync(path.join(dir, 'public/data/extra-questions.json'), 'utf8'));
    assert.equal(extraAfter.questions.length, 1);

    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('falls back to stock bank when LLM rejects, returns duplicates, or no API key exists', async () => {
    const dir = setupTempWorkspace();

    const rejectEntry = await runDailyQuestion({
      rootDir: dir,
      date: '2026-12-30',
      llmClient: async () => ({ canExtract: false, qualityScore: 5, reason: '重复方向' }),
    });
    assert.equal(rejectEntry.mode, 'stock-fallback');
    assert.ok(rejectEntry.decisionReason.includes('重复方向'));

    // Malformed / duplicate validation guard
    const dupCheck = validateExtractedQuestion(
      {
        canExtract: true,
        qualityScore: 9,
        question: {
          title: 'CoT、ReAct 与自我反思',
          direction: '推理',
          chapterId: 'thinking',
          labId: 'reasoning',
          original: '详细讲一下 ReAct、CoT、Self-reflection 的区别？',
          thesis: '重复',
          sections: [
            { title: 'A', blocks: [{ kind: 'paragraph', runs: [{ text: 'a' }] }] },
            { title: 'B', blocks: [{ kind: 'paragraph', runs: [{ text: 'b' }] }] },
          ],
          speech: 's',
          pitfall: 'p',
          followups: [{ q: '1', a: 'a' }, { q: '2', a: 'b' }],
        },
      },
      [{ id: 'q1', title: 'CoT、ReAct 与自我反思', original: '详细讲一下 ReAct、CoT、Self-reflection 的区别？' }],
    );
    assert.equal(dupCheck.valid, false);
    assert.ok(dupCheck.reason.includes('重复'));

    // No API key deterministic rotation avoids repeating previous day
    const noKeyEntry = await runDailyQuestion({
      rootDir: dir,
      date: '2026-12-31',
      env: {},
    });
    assert.equal(noKeyEntry.mode, 'stock-fallback');
    assert.notEqual(noKeyEntry.questionId, rejectEntry.questionId);

    fs.rmSync(dir, { recursive: true, force: true });
  });
});

export const UPSTREAM_SOURCES = {
  mulan: {
    sourceId: 'mulan-analysis',
    sourceName: '木兰论文解读',
    repo: 'shibing624/ai-paper-analysis',
    siteUrl: 'https://shibing624.github.io/ai-paper-analysis/',
    mirrorUrl: 'https://ai-paper-analysis.pages.dev/',
    rawBase: 'https://raw.githubusercontent.com/shibing624/ai-paper-analysis/main/',
    topicsUrl: 'https://raw.githubusercontent.com/shibing624/ai-paper-analysis/main/scripts/topics.json',
    kind: 'deep-article',
  },
  dengwei: {
    sourceId: 'daily-arxiv-enhanced',
    sourceName: 'Daily arXiv AI Enhanced',
    repo: 'dw-dengwei/daily-arXiv-ai-enhanced',
    siteUrl: 'https://dw-dengwei.github.io/daily-arXiv-ai-enhanced/',
    mirrorUrl: 'https://arxiv.dw-dengwei.cn',
    rawBase: 'https://raw.githubusercontent.com/dw-dengwei/daily-arXiv-ai-enhanced/data/',
    heatUrl: 'https://raw.githubusercontent.com/dw-dengwei/daily-arXiv-ai-enhanced/data/heat/latest.json',
    fileListUrl:
      'https://raw.githubusercontent.com/dw-dengwei/daily-arXiv-ai-enhanced/data/assets/file-list.txt',
    kind: 'structured-summary',
  },
  alloevil: {
    sourceId: 'ai-paper-daily',
    sourceName: 'AI Paper Daily',
    repo: 'alloevil/AI-Paper-Daily',
    siteUrl: 'https://alloevil.github.io/AI-Paper-Daily/',
    rawBase: 'https://raw.githubusercontent.com/alloevil/AI-Paper-Daily/main/docs/',
    kind: 'daily-pick',
  },
};

export const CHAPTER_META = {
  thinking: { id: 'thinking', name: '推理与工具', primaryLabId: 'function-calling' },
  architecture: { id: 'architecture', name: '编排与记忆', primaryLabId: 'context-memory' },
  business: { id: 'business', name: '业务价值与评测', primaryLabId: 'architecture-decision' },
  collaboration: { id: 'collaboration', name: '多 Agent 协作', primaryLabId: 'multi-agent' },
  service: { id: 'service', name: '电商服务闭环', primaryLabId: 'state-machine-handoff' },
  scale: { id: 'scale', name: '峰值与时效', primaryLabId: 'peak-schedule-cas' },
  governance: { id: 'governance', name: '人工兜底', primaryLabId: 'state-machine-handoff' },
};

export const VALID_CHAPTER_IDS = new Set(Object.keys(CHAPTER_META));

export const VALID_LAB_IDS = new Set([
  'reasoning',
  'function-calling',
  'circuit-breaker',
  'context-memory',
  'architecture-decision',
  'multi-agent',
  'peak-schedule-cas',
  'state-machine-handoff',
]);

export const MULAN_AGENT_TOPICS = new Set([
  '智能体架构与控制',
  '记忆系统',
  'Agent 技能与工具调用',
  '多智能体协同',
  '工程实践与 Coding Agent',
  '搜索与深度研究 Agent',
  'RSI 与智能体自进化',
  '智能体环境与轨迹合成',
  'GUI 与多模态智能体',
  'RAG 检索增强',
]);

export const MULAN_CONDITIONAL_TOPICS = new Set(['评估与基准', '推理与思维链', '强化学习']);

const MULAN_AGENT_HINT_RE =
  /(agent|智能体|记忆|mem\w*|上下文|context|工具|tool|mcp|验证器|verifier|bench|harness|脚手架|协作|协同|规划|review|审查|rag|workflow|工作流|jury|评审团|回声|echo|搜索|研究|coding|browser|浏览器|客服|技能|skill|自改进|自进化|rsi)/i;

const POSITIVE_AGENT_TITLE_RE =
  /\b(agent|agentic|multi[- ]agent|tool[- ]?use|tool[- ]calling|function calling|mcp|model context protocol|computer[- ]?use|browser[- ]?use|gui agent|coding agent|web agent|search agent|harness|rag|retrieval[- ]augmented|context compression|context engineering|long[- ]term memory|agent memory|episodic memory|memory (architecture|writing|retrieval|decoding|evolution|system)|self[- ]evolving|self[- ]improving|swe[- ]bench|terminal[- ]?bench|gaia|tau[- ]?bench|websitebench|rsibench)\b/i;

const POSITIVE_AGENT_STRONG_CONTEXT_RE =
  /\b(llm|language model|vlm|mllm|foundation model|transformer).{0,40}\b(agent|agentic|multi[- ]agent|tool[- ]?use|function calling|mcp|memory|browser|computer[- ]?use|coding|workflow|rag|verifier|scaffold|harness)\b/i;

const POSITIVE_AGENT_ZH_RE =
  /(智能体|多智能体|工具调用|函数调用|长期记忆|记忆系统|记忆写入|上下文压缩|上下文工程|检索增强|脚手架|自进化|自改进|浏览器代理|代码代理|编码代理|搜索代理|任务规划|子代理|控制平面|agentic|multi-agent)/i;

const NEGATIVE_FALSE_POSITIVE_RE =
  /\b(mining investment|commodity price|darcy|screened poisson|conjugate direction|dna language model|homologous|genome|static linear elasticity|weight maximization|neurons as reinforcement|pde|fluid dynamics|molecular docking|drug discovery|battery|quantum circuit|protein folding|seismic|lithium|solar cell|wind turbine|nuclear|astronom|astrophys|actor[- ]critic|off[- ]policy|contextual bandit|phylogenetic|mamba prefill|sindhi ocr|lean 4|cyclic inequality|network game|network coordination|moral profiles|offensive judgments|nash equilibrium|stackelberg|mechanism design|auction|marl|qmix|traffic signal|wireless|beamforming|uav|power grid|microgrid)\b/i;

const FORBIDDEN_DOMAIN_RE = /(sankuai\.com|meituan\.com)/gi;

export function normalizeArxivId(raw) {
  if (!raw) return undefined;
  const text = String(raw).trim();
  const match = text.match(/(\d{4}\.\d{4,5})(?:v\d+)?/i);
  return match ? match[1] : undefined;
}

export function sanitizeText(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(FORBIDDEN_DOMAIN_RE, '[redacted-domain]').trim();
}

export function sanitizeUrl(raw) {
  if (!raw) return '';
  let url = String(raw).trim();
  if (!url) return '';
  if (/^http:\/\/arxiv\.org\//i.test(url)) {
    url = url.replace(/^http:\/\//i, 'https://');
  }
  if (!/^https?:\/\//i.test(url)) return '';
  if (FORBIDDEN_DOMAIN_RE.test(url)) return '';
  FORBIDDEN_DOMAIN_RE.lastIndex = 0;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (/(sankuai\.com|meituan\.com)/i.test(parsed.hostname)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function safeFileId(id) {
  return String(id)
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

export function isMulanAgentPaper(relPath, topic) {
  if (MULAN_AGENT_TOPICS.has(topic)) return true;
  if (MULAN_CONDITIONAL_TOPICS.has(topic)) {
    return MULAN_AGENT_HINT_RE.test(relPath);
  }
  return false;
}

export function isAgentRelevant({
  title = '',
  englishTitle = '',
  summary = '',
  tldr = '',
  motivation = '',
  topics = [],
  categories = [],
}) {
  const headline = [title, englishTitle].join(' ');
  const signalText = [title, englishTitle, tldr].join(' ');
  const fullCheck = [title, englishTitle, tldr, summary, motivation].join(' ');

  if (NEGATIVE_FALSE_POSITIVE_RE.test(fullCheck)) return false;

  const hasTitleMatch = POSITIVE_AGENT_TITLE_RE.test(headline);
  const hasStrongContext = POSITIVE_AGENT_STRONG_CONTEXT_RE.test(signalText);
  const hasZhMatch = POSITIVE_AGENT_ZH_RE.test(tldr || title);

  if (!hasTitleMatch && !hasStrongContext && !hasZhMatch) return false;

  // Reject pure math/finance/network/bio topics unless explicit LLM/tool/RAG/coding agent in title
  const cats = Array.isArray(categories) ? categories : [];
  if (cats.length > 0 && !cats.some((c) => /^cs\.(AI|CL|MA|LG|SE|IR|HC|DC|CV|CR|RO)$/i.test(c))) {
    if (!/\b(llm|language model|mcp|rag|tool[- ]?use|coding agent|browser)\b/i.test(headline)) {
      return false;
    }
  }

  const isNonLlmDomain =
    /\b(trading|stock|portfolio|traffic|wireless|beamforming|uav|power grid|microgrid|mining|energy storage|bidding|auction|autonomous driving|lidar|lane keeping|soccer)\b/i.test(
      `${headline} ${tldr}`,
    ) && !/\b(llm|language model|tool[- ]?use|function calling|mcp|rag)\b/i.test(signalText);
  if (isNonLlmDomain) return false;

  if (
    Array.isArray(topics) &&
    topics.length > 0 &&
    topics.every((t) => t === 'ai4science' || t === 'ml_theory' || t === 'vision_3d') &&
    !/\b(llm|agent|agentic|tool[- ]?use|rag|memory|multi[- ]agent|coding agent|harness)\b/i.test(headline)
  ) {
    return false;
  }

  return true;
}

export function mapToChapterAndLab({
  title = '',
  englishTitle = '',
  topic = '',
  summary = '',
  tags = [],
}) {
  const text = [title, englishTitle, topic, summary, ...(tags || [])].join(' ');
  const headingText = [title, englishTitle, topic].join(' ');

  let chapterId = 'architecture';

  if (
    /(多智能体|multi[- ]?agent|swarm|协作|协同|回声|echo|评审团|jury|分组审查|partitioned.?review|committee|debate|topology|拓扑)/i.test(
      headingText,
    )
  ) {
    chapterId = 'collaboration';
  } else if (
    /(控制平面|control plane|焦耳|joule|全双工|full[- ]?duplex|实时|real[- ]?time|kv\s?cache|量化|投机解码|speculative|异步|延迟|latency|降本|吞吐|并发|调度)/i.test(
      headingText,
    )
  ) {
    chapterId = 'scale';
  } else if (
    /(安全|security|护栏|guardrail|越权|审批|审计|audit|规格违规|红队|red[- ]?team|攻击|注入|风险认证|risk[- ]?controlled|确定答案|certmem|盲区|approval|兜底|治理|governance)/i.test(
      headingText,
    )
  ) {
    chapterId = 'governance';
  } else if (
    /(记忆|memory|memap|memorax|zep|a-mem|上下文|context|压缩|compression|rag|检索增强|知识图谱|长周期|plan-and-act|规划|工作流|workflow|架构与控制|persistence|checkpoint|遗忘)/i.test(
      headingText,
    )
  ) {
    chapterId = 'architecture';
  } else if (
    /(工具|tool|function calling|mcp|技能|skill|推理|思维链|cot|react|反思|reflexion|self[- ]?refine|搜索|深度研究|search|deep research|快决策|单次前向)/i.test(
      headingText,
    )
  ) {
    chapterId = 'thinking';
  } else if (
    /(基准|bench|评测|评估|eval|验证器|verifier|校准|rsi|自进化|自改进|harness|脚手架|强化学习|rl|奖励|reward|泛化|regression|回归)/i.test(
      headingText,
    )
  ) {
    chapterId = 'business';
  } else if (
    /(浏览器|browser|website|网页|gui|computer[- ]?use|客服|电商|售后|terminal|终端|coding agent|代码|软件工程|swe|游戏|具身|robot|multimodal agent|多模态智能体)/i.test(
      headingText,
    )
  ) {
    chapterId = 'service';
  } else if (/(multi[- ]?agent|多智能体)/i.test(text)) {
    chapterId = 'collaboration';
  } else if (/(memory|记忆|context|上下文|rag)/i.test(text)) {
    chapterId = 'architecture';
  } else if (/(bench|eval|评测|验证)/i.test(text)) {
    chapterId = 'business';
  } else if (/(tool|mcp|function|reasoning|推理)/i.test(text)) {
    chapterId = 'thinking';
  }

  let labId = CHAPTER_META[chapterId].primaryLabId;
  if (/(cot|react|反思|reflexion|思维链|推理长度|快决策)/i.test(headingText)) {
    labId = 'reasoning';
  } else if (/(循环|熔断|预算|budget|重试|幂等|timeout|超时)/i.test(headingText)) {
    labId = 'circuit-breaker';
  } else if (/(tool|function calling|mcp|技能|skill)/i.test(headingText)) {
    labId = 'function-calling';
  } else if (/(记忆|memory|上下文|context|压缩|rag|遗忘)/i.test(headingText)) {
    labId = 'context-memory';
  } else if (/(多智能体|multi[- ]?agent|回声|评审团|协作|协同)/i.test(headingText)) {
    labId = 'multi-agent';
  } else if (/(控制平面|焦耳|全双工|并发|延迟|kv|异步|调度)/i.test(headingText)) {
    labId = 'peak-schedule-cas';
  } else if (/(状态|审批|兜底|客服|审计|安全|交接)/i.test(headingText)) {
    labId = 'state-machine-handoff';
  }

  const normalizedTags = [...new Set([topic, ...(tags || [])].map(sanitizeText).filter(Boolean))].slice(
    0,
    5,
  );

  return { chapterId, labId, normalizedTags };
}

export function buildMulanSiteUrl(relPath) {
  const noExt = relPath.replace(/\.md$/i, '');
  const encodedPath = noExt
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `${UPSTREAM_SOURCES.mulan.siteUrl}${encodedPath}/`;
}

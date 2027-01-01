export type SourceType = '原始论文' | '研究论文' | '官方文档' | '工程资料';

export interface GuideSource {
  id: string;
  title: string;
  url: string;
  type: SourceType;
  note: string;
}

export type LabId =
  | 'reasoning'
  | 'function-calling'
  | 'circuit-breaker'
  | 'context-memory'
  | 'architecture-decision'
  | 'multi-agent'
  | 'peak-schedule-cas'
  | 'state-machine-handoff';

export interface LabMeta {
  id: LabId;
  shortTitle: string;
  title: string;
  summary: string;
  questionIds: string[];
}

export interface GuideChapter {
  id: string;
  name: string;
  description: string;
  layerTag: string;
  layerConstraint: string;
  layerRole: string;
  primaryLabId: LabId;
  ids: string[];
}

export interface RichRun {
  text: string;
  bold?: boolean;
  code?: boolean;
}

export type ContentBlock =
  | { kind: 'paragraph'; runs: RichRun[] }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'flow'; steps: string[] }
  | { kind: 'orderedList'; items: { lead: string; text: string }[] }
  | { kind: 'code'; code: string; caption?: string }
  | { kind: 'callout'; label: string; text: string };

export interface QuestionSection {
  title: string;
  blocks: ContentBlock[];
}

export interface FollowupItem {
  q: string;
  a: string;
}

export interface GuideQuestion {
  id: string;
  number: string;
  round: string;
  roundGroup: 'round1' | 'round2' | 'paper';
  chapterId: string;
  title: string;
  original: string;
  thesis: string;
  sections: QuestionSection[];
  speech: string;
  pitfall: string;
  followups: FollowupItem[];
  refs: string[];
  relatedIds: string[];
  labId: LabId;
  labTab?: string;
  origin?: 'core' | 'paper';
  sourcePaperId?: string;
  sourcePaperTitle?: string;
  sourcePaperUrl?: string;
  extractedDate?: string;
  direction?: string;
}

export type MasteryStatus = 'unseen' | 'review' | 'mastered';

export type ThemeMode = 'light' | 'dark';

export interface StudyState {
  mastery: Record<string, MasteryStatus>;
  notes: Record<string, string>;
  theme: ThemeMode;
}

export type RouteView =
  | { page: 'overview' }
  | { page: 'daily'; date?: string }
  | { page: 'papers'; paperId?: string }
  | { page: 'question'; questionId: string }
  | { page: 'labs'; labId: LabId }
  | { page: 'drill' }
  | { page: 'sources' };

export type PaperSourceId = 'mulan-analysis' | 'daily-arxiv-enhanced' | 'ai-paper-daily';

export interface PaperSourceRef {
  sourceId: PaperSourceId;
  sourceName: string;
  repo: string;
  siteUrl: string;
  kind: 'deep-article' | 'structured-summary' | 'daily-pick';
}

export type PaperInlineRun =
  | { type: 'text' | 'bold' | 'italic' | 'code' | 'math'; text: string }
  | { type: 'link'; text: string; href: string };

export type PaperContentBlock =
  | { kind: 'heading'; level: 2 | 3; text: string; id: string }
  | { kind: 'paragraph'; runs: PaperInlineRun[] }
  | { kind: 'blockquote'; runs: PaperInlineRun[] }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'list'; ordered: boolean; items: PaperInlineRun[][] }
  | { kind: 'code'; lang?: string; code: string }
  | { kind: 'image'; src: string; alt: string; caption?: string }
  | { kind: 'hr' };

export interface PaperIndexItem {
  id: string;
  arxivId?: string;
  arxivUrl?: string;
  date: string;
  title: string;
  englishTitle: string;
  authors: string[];
  affiliation?: string;
  chapterId: string;
  topic: string;
  tags: string[];
  depth: 'deep' | 'structured';
  summary: string;
  heatScore?: number;
  githubStars?: number;
  hfUpvotes?: number;
  codeRepos: string[];
  projectPages: string[];
  sources: PaperSourceRef[];
  detailPath: string;
  derivedQuestionId?: string;
}

export interface PaperStructuredBrief {
  tldr?: string;
  motivation?: string;
  method?: string;
  result?: string;
  conclusion?: string;
}

export interface PaperDetail extends PaperIndexItem {
  structuredBrief?: PaperStructuredBrief;
  blocks: PaperContentBlock[];
  relatedQuestionIds: string[];
}

export interface PaperSourceStat {
  sourceId: string;
  sourceName: string;
  siteUrl: string;
  repo: string;
  count: number;
  lastFetchedAt: string;
  status: 'ok' | 'degraded';
}

export interface PapersIndexFile {
  updatedAt: string;
  sourceStats: PaperSourceStat[];
  papers: PaperIndexItem[];
}

export interface ExtraQuestionsFile {
  updatedAt: string;
  questions: GuideQuestion[];
}

export interface DailyQuestionEntry {
  date: string;
  questionId: string;
  mode: 'paper-extracted' | 'stock-fallback';
  direction: string;
  chapterId: string;
  paperId?: string;
  paperTitle?: string;
  decisionReason: string;
  evaluatedPaperIds: string[];
}

export interface DailyQuestionsFile {
  updatedAt: string;
  latestDate: string;
  entries: DailyQuestionEntry[];
}

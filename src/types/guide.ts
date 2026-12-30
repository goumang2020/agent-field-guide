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
  roundGroup: 'round1' | 'round2';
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
  | { page: 'question'; questionId: string }
  | { page: 'labs'; labId: LabId }
  | { page: 'drill' }
  | { page: 'sources' };

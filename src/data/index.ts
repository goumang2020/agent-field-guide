import { CHAPTERS } from './chapters';
import { LABS, LAB_BY_ID } from './labs';
import { QUESTIONS_ROUND_1 } from './questions-round1';
import { QUESTIONS_ROUND_2 } from './questions-round2';
import { SOURCES, SOURCE_LIST } from './sources';
import type { GuideChapter, GuideQuestion, LabId } from '../types/guide';

export const QUESTIONS: GuideQuestion[] = [...QUESTIONS_ROUND_1, ...QUESTIONS_ROUND_2];

export const QUESTION_BY_ID: Record<string, GuideQuestion> = QUESTIONS.reduce(
  (acc, question) => {
    acc[question.id] = question;
    return acc;
  },
  {} as Record<string, GuideQuestion>,
);

export const CHAPTER_BY_ID: Record<string, GuideChapter> = CHAPTERS.reduce(
  (acc, chapter) => {
    acc[chapter.id] = chapter;
    return acc;
  },
  {} as Record<string, GuideChapter>,
);

export function getQuestionsBySource(sourceId: string): GuideQuestion[] {
  return QUESTIONS.filter((q) => q.refs.includes(sourceId));
}

export function getQuestionIndex(questionId: string): number {
  return QUESTIONS.findIndex((q) => q.id === questionId);
}

export function getLabQuestionLinks(labId: LabId): GuideQuestion[] {
  const meta = LAB_BY_ID[labId];
  return meta ? meta.questionIds.map((id) => QUESTION_BY_ID[id]).filter(Boolean) : [];
}

export { CHAPTERS, LABS, LAB_BY_ID, SOURCES, SOURCE_LIST };

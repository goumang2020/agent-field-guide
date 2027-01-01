import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CHAPTER_BY_ID, QUESTIONS } from '../data';
import type {
  DailyQuestionEntry,
  DailyQuestionsFile,
  ExtraQuestionsFile,
  GuideQuestion,
  PaperDetail,
  PaperIndexItem,
  PaperSourceStat,
  PapersIndexFile,
} from '../types/guide';

interface CatalogContextValue {
  allQuestions: GuideQuestion[];
  extraQuestions: GuideQuestion[];
  questionById: Record<string, GuideQuestion>;
  getQuestionIndex: (questionId: string) => number;
  getChapterQuestionIds: (chapterId: string) => string[];
  papers: PaperIndexItem[];
  paperById: Record<string, PaperIndexItem>;
  sourceStats: PaperSourceStat[];
  papersUpdatedAt: string;
  dailyEntries: DailyQuestionEntry[];
  latestDaily: DailyQuestionEntry | null;
  dailyUpdatedAt: string;
  loadPaperDetail: (paperId: string) => Promise<PaperDetail | null>;
  loading: boolean;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

async function fetchJsonSafe<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [papersFile, setPapersFile] = useState<PapersIndexFile | null>(null);
  const [extraFile, setExtraFile] = useState<ExtraQuestionsFile | null>(null);
  const [dailyFile, setDailyFile] = useState<DailyQuestionsFile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const detailCacheRef = useRef<Map<string, PaperDetail>>(new Map());

  useEffect(() => {
    let active = true;
    (async () => {
      const [papersData, extraData, dailyData] = await Promise.all([
        fetchJsonSafe<PapersIndexFile>('./data/papers/index.json'),
        fetchJsonSafe<ExtraQuestionsFile>('./data/extra-questions.json'),
        fetchJsonSafe<DailyQuestionsFile>('./data/daily-questions.json'),
      ]);
      if (!active) return;
      if (papersData && Array.isArray(papersData.papers)) {
        setPapersFile(papersData);
      }
      if (extraData && Array.isArray(extraData.questions)) {
        setExtraFile(extraData);
      }
      if (dailyData && Array.isArray(dailyData.entries)) {
        setDailyFile(dailyData);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  const extraQuestions = useMemo<GuideQuestion[]>(
    () => (extraFile?.questions ?? []).map((q) => ({ ...q, origin: q.origin ?? 'paper' })),
    [extraFile],
  );

  const allQuestions = useMemo<GuideQuestion[]>(
    () => [...QUESTIONS, ...extraQuestions],
    [extraQuestions],
  );

  const questionById = useMemo<Record<string, GuideQuestion>>(() => {
    const map: Record<string, GuideQuestion> = {};
    for (const q of allQuestions) {
      map[q.id] = q;
    }
    return map;
  }, [allQuestions]);

  const getQuestionIndex = useCallback(
    (questionId: string) => allQuestions.findIndex((q) => q.id === questionId),
    [allQuestions],
  );

  const getChapterQuestionIds = useCallback(
    (chapterId: string) => {
      const chapter = CHAPTER_BY_ID[chapterId];
      const baseIds = chapter ? [...chapter.ids] : [];
      const extraIds = extraQuestions.filter((q) => q.chapterId === chapterId).map((q) => q.id);
      return [...baseIds, ...extraIds];
    },
    [extraQuestions],
  );

  const papers = useMemo<PaperIndexItem[]>(() => papersFile?.papers ?? [], [papersFile]);

  const paperById = useMemo<Record<string, PaperIndexItem>>(() => {
    const map: Record<string, PaperIndexItem> = {};
    for (const p of papers) {
      map[p.id] = p;
    }
    return map;
  }, [papers]);

  const sourceStats = useMemo<PaperSourceStat[]>(
    () => papersFile?.sourceStats ?? [],
    [papersFile],
  );

  const dailyEntries = useMemo<DailyQuestionEntry[]>(() => dailyFile?.entries ?? [], [dailyFile]);

  const latestDaily = useMemo<DailyQuestionEntry | null>(() => {
    if (dailyEntries.length === 0) return null;
    if (dailyFile?.latestDate) {
      return dailyEntries.find((e) => e.date === dailyFile.latestDate) ?? dailyEntries[0];
    }
    return dailyEntries[0];
  }, [dailyEntries, dailyFile]);

  const loadPaperDetail = useCallback(
    async (paperId: string): Promise<PaperDetail | null> => {
      const cached = detailCacheRef.current.get(paperId);
      if (cached) return cached;

      const meta = paperById[paperId];
      const rawPath = meta?.detailPath ?? `data/papers/items/${encodeURIComponent(paperId)}.json`;
      const normalized = rawPath.startsWith('./') ? rawPath : `./${rawPath.replace(/^\/+/, '')}`;
      const detail = await fetchJsonSafe<PaperDetail>(normalized);
      if (detail) {
        detailCacheRef.current.set(paperId, detail);
      }
      return detail;
    },
    [paperById],
  );

  const value = useMemo<CatalogContextValue>(
    () => ({
      allQuestions,
      extraQuestions,
      questionById,
      getQuestionIndex,
      getChapterQuestionIds,
      papers,
      paperById,
      sourceStats,
      papersUpdatedAt: papersFile?.updatedAt ?? '',
      dailyEntries,
      latestDaily,
      dailyUpdatedAt: dailyFile?.updatedAt ?? '',
      loadPaperDetail,
      loading,
    }),
    [
      allQuestions,
      extraQuestions,
      questionById,
      getQuestionIndex,
      getChapterQuestionIds,
      papers,
      paperById,
      sourceStats,
      papersFile?.updatedAt,
      dailyEntries,
      latestDaily,
      dailyFile?.updatedAt,
      loadPaperDetail,
      loading,
    ],
  );

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error('useCatalog must be used within a CatalogProvider');
  }
  return ctx;
}

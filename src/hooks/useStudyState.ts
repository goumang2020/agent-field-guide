import { useCallback, useEffect, useState } from 'react';
import type { MasteryStatus, StudyState, ThemeMode } from '../types/guide';

const STORAGE_KEY = 'agent-field-guide:v2:state';

const DEFAULT_STATE: StudyState = {
  mastery: {},
  notes: {},
  theme: 'light',
};

function loadInitialState(): StudyState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<StudyState>;
    return {
      mastery: parsed.mastery && typeof parsed.mastery === 'object' ? parsed.mastery : {},
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      theme: parsed.theme === 'dark' ? 'dark' : 'light',
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useStudyState() {
  const [state, setState] = useState<StudyState>(loadInitialState);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', state.theme === 'dark' ? '#0B1120' : '#F6F7FA');
    }
  }, [state.theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [state]);

  const setMastery = useCallback((questionId: string, status: MasteryStatus) => {
    setState((prev) => ({
      ...prev,
      mastery: { ...prev.mastery, [questionId]: status },
    }));
  }, []);

  const setNote = useCallback((questionId: string, content: string) => {
    setState((prev) => ({
      ...prev,
      notes: { ...prev.notes, [questionId]: content },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: (prev.theme === 'light' ? 'dark' : 'light') as ThemeMode,
    }));
  }, []);

  const exportJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'agent-field-guide-progress.json';
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const importJson = useCallback((text: string): boolean => {
    try {
      const parsed = JSON.parse(text) as Partial<StudyState>;
      if (!parsed || typeof parsed !== 'object') return false;
      setState({
        mastery: parsed.mastery && typeof parsed.mastery === 'object' ? parsed.mastery : {},
        notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
      });
      return true;
    } catch {
      return false;
    }
  }, []);

  return { state, setMastery, setNote, toggleTheme, exportJson, importJson };
}

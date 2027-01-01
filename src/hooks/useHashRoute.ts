import { useCallback, useEffect, useState } from 'react';
import { LAB_BY_ID, QUESTION_BY_ID } from '../data';
import type { LabId, RouteView } from '../types/guide';

function parseHash(hash: string): RouteView {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned || cleaned === 'overview') {
    return { page: 'overview' };
  }
  if (cleaned === 'daily') {
    return { page: 'daily' };
  }
  if (cleaned.startsWith('daily/')) {
    const date = cleaned.slice('daily/'.length).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return { page: 'daily', date };
    }
    return { page: 'daily' };
  }
  if (cleaned === 'papers') {
    return { page: 'papers' };
  }
  if (cleaned.startsWith('papers/')) {
    const rawId = cleaned.slice('papers/'.length).trim();
    if (rawId) {
      try {
        return { page: 'papers', paperId: decodeURIComponent(rawId) };
      } catch {
        return { page: 'papers', paperId: rawId };
      }
    }
    return { page: 'papers' };
  }
  if (cleaned === 'sources') {
    return { page: 'sources' };
  }
  if (cleaned === 'drill') {
    return { page: 'drill' };
  }
  if (cleaned === 'labs') {
    return { page: 'labs', labId: 'reasoning' };
  }
  if (cleaned.startsWith('labs/')) {
    const labId = cleaned.slice('labs/'.length) as LabId;
    if (labId in LAB_BY_ID) {
      return { page: 'labs', labId };
    }
    return { page: 'labs', labId: 'reasoning' };
  }
  if (cleaned.startsWith('q/')) {
    const qId = cleaned.slice(2);
    if (qId in QUESTION_BY_ID || /^pq\d+$/i.test(qId)) {
      return { page: 'question', questionId: qId };
    }
  }
  if (cleaned in QUESTION_BY_ID || /^pq\d+$/i.test(cleaned)) {
    return { page: 'question', questionId: cleaned };
  }
  return { page: 'overview' };
}

export function routeToHash(route: RouteView): string {
  switch (route.page) {
    case 'overview':
      return '#/overview';
    case 'daily':
      return route.date ? `#/daily/${route.date}` : '#/daily';
    case 'papers':
      return route.paperId ? `#/papers/${encodeURIComponent(route.paperId)}` : '#/papers';
    case 'question':
      return `#/q/${route.questionId}`;
    case 'labs':
      return `#/labs/${route.labId}`;
    case 'drill':
      return '#/drill';
    case 'sources':
      return '#/sources';
  }
}

export function useHashRoute() {
  const [route, setRoute] = useState<RouteView>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onHashChange = () => {
      setRoute(parseHash(window.location.hash));
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: RouteView) => {
    const targetHash = routeToHash(next);
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
  }, []);

  return { route, navigate };
}

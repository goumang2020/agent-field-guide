import { useCallback, useEffect, useState } from 'react';
import { LAB_BY_ID, QUESTION_BY_ID } from '../data';
import type { LabId, RouteView } from '../types/guide';

function parseHash(hash: string): RouteView {
  const cleaned = hash.replace(/^#\/?/, '').trim();
  if (!cleaned || cleaned === 'overview') {
    return { page: 'overview' };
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
    if (qId in QUESTION_BY_ID) {
      return { page: 'question', questionId: qId };
    }
  }
  if (cleaned in QUESTION_BY_ID) {
    return { page: 'question', questionId: cleaned };
  }
  return { page: 'overview' };
}

export function routeToHash(route: RouteView): string {
  switch (route.page) {
    case 'overview':
      return '#/overview';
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
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setRoute(next);
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, []);

  return { route, navigate };
}

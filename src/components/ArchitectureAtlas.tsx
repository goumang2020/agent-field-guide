import { useState } from 'react';
import { ArrowRight, FlaskConical } from 'lucide-react';
import { useCatalog } from '../context/CatalogContext';
import { CHAPTERS, LAB_BY_ID } from '../data';
import { routeToHash } from '../hooks/useHashRoute';
import type { MasteryStatus, RouteView } from '../types/guide';

interface ArchitectureAtlasProps {
  mastery: Record<string, MasteryStatus>;
  onNavigate: (route: RouteView) => void;
}

export function ArchitectureAtlas({ mastery, onNavigate }: ArchitectureAtlasProps) {
  const { getChapterQuestionIds, questionById } = useCatalog();
  const [selectedId, setSelectedId] = useState<string>(CHAPTERS[0].id);
  const active = CHAPTERS.find((c) => c.id === selectedId) ?? CHAPTERS[0];
  const lab = LAB_BY_ID[active.primaryLabId];
  const activeIds = getChapterQuestionIds(active.id);

  return (
    <section className="atlas-shell" aria-label="Agent 工程七层全景架构图">
      <div className="atlas-grid">
        <div className="atlas-layers" role="tablist" aria-label="选择系统层级">
          {CHAPTERS.map((chapter) => {
            const ids = getChapterQuestionIds(chapter.id);
            const done = ids.filter((id) => mastery[id] === 'mastered').length;
            const isSelected = chapter.id === active.id;
            return (
              <button
                key={chapter.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`atlas-layer-btn ${isSelected ? 'active' : ''}`}
                onClick={() => setSelectedId(chapter.id)}
              >
                <span className="atlas-layer-tag">{chapter.layerTag}</span>
                <span className="atlas-layer-name">{chapter.name}</span>
                <span className="atlas-layer-count tabular">
                  {done}/{ids.length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="atlas-detail" role="tabpanel">
          <div className="atlas-detail-body">
            <h2 className="section-heading">{active.name}</h2>
            <p className="prose">{active.layerRole}</p>
            <div className="atlas-constraint">
              <strong>核心工程约束：</strong>
              {active.layerConstraint}
            </div>
            <div className="atlas-q-list">
              {activeIds.map((qId) => {
                const q = questionById[qId];
                if (!q) return null;
                const status = mastery[qId] ?? 'unseen';
                return (
                  <a
                    key={qId}
                    href={routeToHash({ page: 'question', questionId: qId })}
                    className="atlas-q-link"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate({ page: 'question', questionId: qId });
                    }}
                  >
                    <span>
                      <span
                        className={`atlas-q-num tabular ${q.roundGroup === 'paper' ? 'paper-num' : ''}`}
                      >
                        {q.number}
                      </span>
                      {q.title}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                      <span
                        className={`status-dot ${status}`}
                        aria-label={
                          status === 'mastered' ? '已掌握' : status === 'review' ? '待强化' : '未学'
                        }
                      />
                      <ArrowRight size={14} />
                    </span>
                  </a>
                );
              })}
            </div>
          </div>

          <a
            href={routeToHash({ page: 'labs', labId: lab.id })}
            className="btn-secondary"
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'labs', labId: lab.id });
            }}
          >
            <FlaskConical size={15} />
            打开配套实验室：{lab.shortTitle}
          </a>
        </div>
      </div>
    </section>
  );
}

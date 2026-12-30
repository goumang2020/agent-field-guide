import { Maximize2 } from 'lucide-react';
import { routeToHash } from '../hooks/useHashRoute';
import type { LabId, RouteView } from '../types/guide';

interface LabFrameProps {
  labId: LabId;
  title: string;
  description: string;
  embedded?: boolean;
  onNavigate?: (route: RouteView) => void;
  children: React.ReactNode;
}

export function LabFrame({
  labId,
  title,
  description,
  embedded = false,
  onNavigate,
  children,
}: LabFrameProps) {
  return (
    <div className="lab-shell">
      <div className="lab-header">
        <div className="lab-header-text">
          <h3 className="sub-heading">{title}</h3>
          <span className="lab-header-desc">{description}</span>
        </div>
        {embedded && onNavigate && (
          <a
            className="text-action-btn"
            href={routeToHash({ page: 'labs', labId })}
            onClick={(e) => {
              e.preventDefault();
              onNavigate({ page: 'labs', labId });
            }}
          >
            <Maximize2 size={14} />
            在实验室全屏打开
          </a>
        )}
      </div>
      <div className="lab-body">{children}</div>
    </div>
  );
}

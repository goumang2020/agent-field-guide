import type { LabId, RouteView } from '../../types/guide';
import { ArchitectureDecisionLab } from './ArchitectureDecisionLab';
import { CircuitBreakerLab } from './CircuitBreakerLab';
import { ContextMemoryLab } from './ContextMemoryLab';
import { FunctionCallingGateLab } from './FunctionCallingGateLab';
import { MultiAgentTopologyLab } from './MultiAgentTopologyLab';
import { PeakScheduleCasLab } from './PeakScheduleCasLab';
import { ReasoningStepperLab } from './ReasoningStepperLab';
import { StateMachineHandoffLab } from './StateMachineHandoffLab';

interface LabRendererProps {
  labId: LabId;
  embedded?: boolean;
  defaultTab?: string;
  onNavigate?: (route: RouteView) => void;
}

export function LabRenderer({ labId, embedded, defaultTab, onNavigate }: LabRendererProps) {
  switch (labId) {
    case 'reasoning':
      return <ReasoningStepperLab embedded={embedded} onNavigate={onNavigate} />;
    case 'function-calling':
      return <FunctionCallingGateLab embedded={embedded} defaultTab={defaultTab} onNavigate={onNavigate} />;
    case 'circuit-breaker':
      return <CircuitBreakerLab embedded={embedded} onNavigate={onNavigate} />;
    case 'context-memory':
      return <ContextMemoryLab embedded={embedded} onNavigate={onNavigate} />;
    case 'architecture-decision':
      return <ArchitectureDecisionLab embedded={embedded} onNavigate={onNavigate} />;
    case 'multi-agent':
      return <MultiAgentTopologyLab embedded={embedded} onNavigate={onNavigate} />;
    case 'peak-schedule-cas':
      return <PeakScheduleCasLab embedded={embedded} defaultTab={defaultTab} onNavigate={onNavigate} />;
    case 'state-machine-handoff':
      return <StateMachineHandoffLab embedded={embedded} onNavigate={onNavigate} />;
  }
}

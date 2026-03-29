export type AgentStatus = 'idle' | 'running' | 'completed' | 'failed' | 'pending' | 'queued';

export interface Agent {
  id: string;
  name: string;
  type: 'search' | 'extraction' | 'verification' | 'negotiation' | 'report' | 'visual';
  status: AgentStatus;
  currentStep: string;
  progress: number;
  executionTime: number;
  metadata?: Record<string, string>;
  logs: LogEntry[];
}

export interface LogEntry {
  timestamp: string;
  message: string;
  level: 'info' | 'warning' | 'error' | 'success';
  agent?: string;
  metadata?: Record<string, string>;
}

export interface Workflow {
  id: string;
  goal: string;
  status: 'idle' | 'running' | 'completed' | 'failed' | 'stopped';
  agents: Agent[];
  logs: LogEntry[];
  startedAt?: string;
  completedAt?: string;
  executionTime?: number;
  report?: Report;
}

export interface Report {
  id: string;
  workflowId: string;
  vendorName: string;
  website: string;
  registrationStatus: 'verified' | 'unverified' | 'pending' | 'not_verified' | 'partially_verified' | 'unknown';
  complianceScore: number;
  riskScore: number;
  details: Record<string, unknown>;
  unified_intelligence?: {
    news_summary: string;
    sentiment: string;
    p_count: number;
    n_count: number;
    linkedin_snippet: string;
  };
  generatedAt: string;
}

export interface WorkflowNode {
  id: string;
  label: string;
  status: AgentStatus;
  agentType: Agent['type'];
}

export interface WorkflowEdge {
  source: string;
  target: string;
}

export interface MemoryNode {
  id: string;
  type: 'website' | 'page' | 'ui_element' | 'action' | 'outcome';
  label: string;
  connections: string[];
}

export interface Evidence {
  url: string;
  timestamp: string;
  screenshot: string; // base64
  box: {
    x: number;
    y: number;
    w: number;
    h: number;
  };
}

export interface EvidenceValue<T = string> {
  value: T;
  evidence: Evidence | null;
}

// WebSocket message types
export interface WsAgentUpdate {
  type: 'agent_update';
  workflow_id: string;
  agent_id: string;
  agent_name: string;
  agent_type: string;
  status: AgentStatus;
  current_step: string;
  progress_percentage: number;
  execution_time: number;
  metadata?: Record<string, string>;
}

export interface WsWorkflowUpdate {
  type: 'workflow_update';
  workflow_id: string;
  status: string;
  execution_time?: number;
  error?: string;
}

export interface WsMarketplaceBid {
  type: 'marketplace_bid';
  agent_type: string;
  score: number;
  success_rate: number;
  avg_time: number;
  message: string;
  metadata?: any;
}

export interface WsConnectionMessage {
  type: 'connection' | 'heartbeat' | 'pong' | 'ack' | 'subscribed';
  status?: string;
  message?: string;
  workflow_id?: string;
  data?: string;
}

export type WsMessage = WsAgentUpdate | WsWorkflowUpdate | WsConnectionMessage | WsMarketplaceBid;

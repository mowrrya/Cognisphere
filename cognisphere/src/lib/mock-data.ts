import { Agent, Workflow, Report, LogEntry } from './types';

/**
 * Initial empty states — used as defaults before real API data arrives.
 * No fake/mock data.
 */

export const initialAgents: Agent[] = [];

export const initialLogs: LogEntry[] = [];

export const initialReport: Report = {
    id: '',
    workflowId: '',
    vendorName: '',
    website: '',
    registrationStatus: 'pending',
    complianceScore: 0,
    riskScore: 0,
    details: {},
    generatedAt: '',
};

export const initialWorkflow: Workflow = {
    id: '',
    goal: '',
    status: 'idle',
    agents: [],
    logs: [],
};

// API base URL
export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000/ws';

// Keep old export names for backwards compatibility
export const mockAgents = initialAgents;
export const mockLogs = initialLogs;
export const mockReport = initialReport;
export const mockWorkflow = initialWorkflow;

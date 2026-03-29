'use client';
import { useState } from 'react';
import { motion } from 'framer-motion';
import AppLayout from '@/components/layout/AppLayout';
import {
    BookOpen, Cpu, Bot, Globe, GitBranch, Brain,
    Zap, Eye, Shield, ChevronRight, Server, Database
} from 'lucide-react';

interface DocSection {
    id: string;
    title: string;
    icon: React.ElementType;
    content: string[];
}

const docs: DocSection[] = [
    {
        id: 'overview',
        title: 'Architecture Overview',
        icon: Cpu,
        content: [
            'Cognisphere implements a layered architecture designed for autonomous web task execution. The system follows a pipeline pattern: User Intent → Goal Parsing → Task Planning → Agent Execution → Data Processing → Report Generation.',
            'The frontend is built with Next.js and React, providing a responsive SaaS dashboard experience. The backend uses FastAPI for high-performance async API handling, WebSocket support for real-time updates, and PostgreSQL for persistent storage.',
            'The orchestrator engine converts natural language goals into structured Directed Acyclic Graph (DAG) workflows. Each node in the DAG represents a task assigned to a specialized agent. The engine manages dependencies, monitors execution, and handles error recovery.',
        ],
    },
    {
        id: 'agents',
        title: 'Agent System',
        icon: Bot,
        content: [
            'Cognisphere deploys five specialized agents, each designed for a specific phase of web task execution:',
            '• Search Agent — Navigates search engines and directories to locate target websites and resources. Uses TinyFish for live web navigation.',
            '• Extraction Agent — Visits identified web pages and extracts structured data. Handles dynamic content, pagination, and multi-page data gathering.',
            '• Verification Agent — Cross-references extracted data against official databases and registries to validate authenticity and compliance status.',
            '• Negotiation Agent — Manages complex web interactions including login flows, multi-step forms, CAPTCHA handling, and session management.',
            '• Report Agent — Compiles data from all other agents into structured reports with compliance scores, risk assessments, and detailed findings.',
            'Each agent is modular and reusable. Agents communicate through the Agent Manager, which handles lifecycle events, state transitions, and inter-agent data passing.',
        ],
    },
    {
        id: 'tinyfish',
        title: 'TinyFish Integration',
        icon: Globe,
        content: [
            'TinyFish Web Agent API provides the browser automation layer for Cognisphere. It enables agents to interact with real websites programmatically.',
            'Core capabilities include: URL navigation, element clicking, form filling, pagination handling, popup management, session persistence, and data extraction from dynamic pages.',
            'The TinyFish client wraps the API with retry logic, session pooling, and error handling. Each agent gets an isolated browser session to prevent interference.',
            'For enhanced reliability, the system implements a screenshot-based visual navigation pipeline. When DOM selectors fail, the vision model identifies UI elements from screenshots and provides coordinates for TinyFish click actions.',
        ],
    },
    {
        id: 'workflows',
        title: 'Workflow Engine',
        icon: GitBranch,
        content: [
            'Workflows are represented as Directed Acyclic Graphs (DAGs) where each node is a task and edges define execution dependencies.',
            'The orchestrator converts natural language goals into DAGs through: (1) NLP goal parsing, (2) task decomposition, (3) dependency resolution, and (4) agent assignment.',
            'Example: The goal "Verify vendor ABC Pvt Ltd" generates a DAG with nodes: Search Vendor → Extract Data → Verify Registration → Generate Report.',
            'The engine supports parallel execution of independent tasks and implements waterfall execution for dependent tasks. Real-time progress is streamed to the frontend via WebSockets.',
        ],
    },
    {
        id: 'memory',
        title: 'Memory Graph',
        icon: Brain,
        content: [
            'The Memory Graph is a self-learning knowledge structure that improves agent performance over time.',
            'Graph nodes represent: Websites, Pages, UI Elements, Actions, and Outcomes. Edges encode relationships like "contains", "navigates_to", and "results_in".',
            'When an agent navigates a website, its path through pages and actions is recorded. Future executions on the same or similar websites can leverage this knowledge for faster, more reliable navigation.',
            'The graph supports pattern matching: if an agent encounters a page structure similar to one previously visited, it can predict the optimal action sequence without exploratory navigation.',
        ],
    },
    {
        id: 'speculative',
        title: 'Speculative Execution',
        icon: Zap,
        content: [
            'When UI navigation paths are uncertain, Cognisphere employs speculative execution — spawning multiple parallel agents to explore different possibilities.',
            'Example: Agent A clicks "Vendor Portal", Agent B clicks "Login", Agent C clicks "Suppliers". The first agent to reach useful content continues, while others are terminated.',
            'This dramatically reduces navigation time in unfamiliar websites. Combined with the Memory Graph, successful paths are recorded for future reuse.',
        ],
    },
    {
        id: 'visual',
        title: 'Visual Navigation',
        icon: Eye,
        content: [
            'Traditional web scrapers rely on CSS selectors and XPath, which break when websites update their DOM structure.',
            'Cognisphere implements visual navigation: the system captures screenshots, passes them to a vision model, which identifies UI elements and returns their coordinates.',
            'Pipeline: Screenshot → Vision Model → Element Detection → Coordinate Mapping → TinyFish Click/Type Action.',
            'This approach works on any website regardless of its DOM structure, making the system resilient to website updates and redesigns.',
        ],
    },
    {
        id: 'api',
        title: 'API Reference',
        icon: Server,
        content: [
            'POST /workflow/start — Start a new workflow execution. Body: { goal: string }. Returns: { workflow_id: string, status: string }',
            'POST /workflow/stop — Stop a running workflow. Body: { workflow_id: string }. Returns: { status: string }',
            'GET /workflow/status — Get status of all active workflows. Returns: { workflows: Workflow[] }',
            'GET /workflow/{id} — Get details of a specific workflow. Returns: { workflow: Workflow }',
            'GET /report/{workflow_id} — Get the generated report for a completed workflow. Returns: { report: Report }',
            'WebSocket /ws — Real-time agent status updates. Messages: { agent_id: string, status: string, step: string, progress: number }',
        ],
    },
    {
        id: 'database',
        title: 'Database Schema',
        icon: Database,
        content: [
            'The system uses PostgreSQL with the following tables:',
            '• Users — id, email, name, created_at',
            '• Workflows — id, user_id, goal, status, started_at, completed_at',
            '• Agents — id, workflow_id, type, name, status, current_step, progress',
            '• ExecutionLogs — id, workflow_id, agent_id, timestamp, message, level',
            '• Reports — id, workflow_id, vendor_name, compliance_score, risk_score, details (JSONB)',
            '• MemoryGraph — id, node_type, label, data (JSONB), connections (JSONB[])',
        ],
    },
];

export default function DocsPage() {
    const [activeSection, setActiveSection] = useState('overview');
    const current = docs.find(d => d.id === activeSection) || docs[0];

    return (
        <AppLayout title="Documentation">
            <div className="max-w-7xl mx-auto flex gap-6">
                {/* Doc Nav */}
                <motion.div
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className="w-56 flex-shrink-0 hidden md:block"
                >
                    <div className="sticky top-24 space-y-1">
                        <div className="text-xs font-semibold uppercase tracking-wider mb-3 px-3" style={{ color: 'var(--text-tertiary)' }}>
                            Documentation
                        </div>
                        {docs.map(doc => (
                            <button
                                key={doc.id}
                                onClick={() => setActiveSection(doc.id)}
                                className={`flex items-center gap-2 w-full px-3 py-2 rounded-xl text-xs font-medium transition-all ${doc.id === activeSection ? 'text-white' : ''
                                    }`}
                                style={{
                                    background: doc.id === activeSection ? 'linear-gradient(135deg, #6366f1, #8b5cf6)' : 'transparent',
                                    color: doc.id === activeSection ? '#fff' : 'var(--text-secondary)',
                                }}
                            >
                                <doc.icon className="w-4 h-4" />
                                {doc.title}
                            </button>
                        ))}
                    </div>
                </motion.div>

                {/* Doc Content */}
                <motion.div
                    key={activeSection}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex-1 rounded-2xl p-6 md:p-8 border"
                    style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                >
                    <div className="flex items-center gap-3 mb-6">
                        <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center">
                            <current.icon className="w-5 h-5 text-white" />
                        </div>
                        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{current.title}</h2>
                    </div>
                    <div className="space-y-4">
                        {current.content.map((p, i) => (
                            <p key={i} className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                                {p}
                            </p>
                        ))}
                    </div>
                </motion.div>
            </div>
        </AppLayout>
    );
}

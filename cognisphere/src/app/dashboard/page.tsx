'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AppLayout from '@/components/layout/AppLayout';
import VisualTimeline from '@/components/ui/VisualTimeline';
import { API_URL, WS_URL } from '@/lib/mock-data';

import { Agent, LogEntry, Report, WsMessage } from '@/lib/types';
import {
    Play, Square, Bot, Activity, FileText,
    Clock, CheckCircle2, AlertCircle, Loader2,
    Search, FileCode, Shield, BarChart3, Zap, Timer, ChevronRight, Link as LinkIcon, Database, Workflow as WorkflowIcon, Globe, MapPin, Mail, Phone, ExternalLink, RefreshCw, Layers
} from 'lucide-react';

const agentIcons: Record<string, React.ElementType> = {
    search: Search,
    extraction: FileCode,
    verification: Shield,
    negotiation: Zap,
    report: BarChart3,
};

const statusColors: Record<string, string> = {
    completed: '#22c55e',
    running: '#6366f1',
    pending: '#f59e0b',
    failed: '#ef4444',
    idle: '#94a3b8',
    queued: '#8b5cf6',
};

export default function DashboardPage() {
    const [goal, setGoal] = useState('Verify vendor: Infosys Limited');
    const [isRunning, setIsRunning] = useState(false);
    const [workflowId, setWorkflowId] = useState<string | null>(null);
    const [agents, setAgents] = useState<Agent[]>([]);
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [templates, setTemplates] = useState<any[]>([]);
    const [report, setReport] = useState<Report | null>(null);

    const iconMap: any = {
        ShieldCheck: Shield,
        Search: Search,
        Activity: Activity,
        BarChart3: BarChart3
    };

    useEffect(() => {
        const fetchTemplates = async () => {
            try {
                const res = await fetch('http://localhost:8000/workflow/templates');
                const data = await res.json();
                setTemplates(Array.isArray(data) ? data : []);
            } catch (err) {
                console.error("Failed to fetch templates", err);
            }
        };
        fetchTemplates();
    }, []);
    const [progress, setProgress] = useState(0);
    const [workflowStatus, setWorkflowStatus] = useState<string>('idle');
    const [executionTime, setExecutionTime] = useState(0);
    const [bids, setBids] = useState<any[]>([]);
    const wsRef = useRef<WebSocket | null>(null);
    const logsEndRef = useRef<HTMLDivElement>(null);

    // Auto-scroll logs
    useEffect(() => {
        logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [logs]);

    // WebSocket connection
    const connectWs = useCallback((wfId: string) => {
        if (wsRef.current) {
            wsRef.current.close();
        }

        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
            // Subscribe to this workflow
            ws.send(JSON.stringify({ type: 'subscribe', workflow_id: wfId }));
        };

        ws.onmessage = (event) => {
            try {
                const msg: WsMessage = JSON.parse(event.data);

                if (msg.type === 'agent_update') {
                    const update = msg as WsAgentUpdate;

                    // Update or add agent in list
                    setAgents(prev => {
                        const idx = prev.findIndex(a => a.id === update.agent_id);
                        const agentData: Agent = {
                            id: update.agent_id,
                            name: update.agent_name,
                            type: update.agent_type as Agent['type'],
                            status: update.status as Agent['status'],
                            currentStep: update.current_step,
                            progress: update.progress_percentage,
                            executionTime: update.execution_time,
                            metadata: update.metadata,
                            logs: [],
                        };
                        if (idx >= 0) {
                            const updated = [...prev];
                            updated[idx] = agentData;
                            return updated;
                        }
                        return [...prev, agentData];
                    });

                    // Add to logs
                    setLogs(prev => [
                        ...prev,
                        {
                            timestamp: new Date().toLocaleTimeString(),
                            message: update.current_step,
                            level: update.status === 'completed' ? 'success' :
                                update.status === 'failed' ? 'error' : 'info',
                            agent: update.agent_name,
                            metadata: update.metadata,
                        }
                    ]);

                    // Update overall progress
                    setAgents(prev => {
                        const total = prev.length;
                        if (total === 0) return prev;
                        const avgProgress = prev.reduce((sum, a) => sum + a.progress, 0) / total;
                        setProgress(avgProgress);
                        return prev;
                    });
                }

                if (msg.type === 'marketplace_bid') {
                    const bid = msg as any;
                    setBids(prev => {
                        // Keep only recent bids
                        const newBids = [bid, ...prev];
                        return newBids.slice(0, 10);
                    });
                    
                    setLogs(prev => [
                        ...prev,
                        {
                            timestamp: new Date().toLocaleTimeString(),
                            message: `Marketplace: ${bid.message}`,
                            level: 'info',
                            metadata: { score: bid.score }
                        }
                    ]);
                }

                if (msg.type === 'workflow_update') {
                    const update = msg as { status: string; execution_time?: number; error?: string };
                    setWorkflowStatus(update.status);
                    if (update.execution_time) {
                        setExecutionTime(update.execution_time);
                    }
                    if (update.status === 'completed' || update.status === 'failed') {
                        setIsRunning(false);
                        setProgress(update.status === 'completed' ? 100 : progress);

                        // Fetch report
                        if (update.status === 'completed' && wfId) {
                            fetchReport(wfId);
                        }
                    }
                }
            } catch {
                // ignore parse errors
            }
        };

        ws.onerror = () => {
            console.warn('WebSocket error');
        };

        ws.onclose = () => {
            wsRef.current = null;
        };
    }, []);

    // Fetch report from API
    const fetchReport = async (wfId: string) => {
        try {
            const res = await fetch(`${API_URL}/report/${wfId}`);
            if (res.ok) {
                const data = await res.json();
                setReport({
                    id: data.id,
                    workflowId: data.workflow_id,
                    vendorName: data.vendor_name || '',
                    website: data.website || '',
                    registrationStatus: data.registration_status || 'unknown',
                    complianceScore: data.compliance_score || 0,
                    riskScore: data.risk_score || 100,
                    details: data.details || {},
                    unified_intelligence: data.unified_intelligence,
                    generatedAt: data.generated_at || '',
                });
            }
        } catch (e) {
            console.warn('Failed to fetch report:', e);
        }
    };

    // Start workflow
    const handleStart = async () => {
        setIsRunning(true);
        setAgents([]);
        setLogs([]);
        setProgress(0);
        setReport(null);
        setBids([]);
        setWorkflowStatus('running');
        setExecutionTime(0);

        try {
            const res = await fetch(`${API_URL}/workflow/start`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ goal }),
            });
            const data = await res.json();
            const wfId = data.workflow_id;
            setWorkflowId(wfId);

            setLogs([{
                timestamp: new Date().toLocaleTimeString(),
                message: `Workflow started — Goal: ${goal}`,
                level: 'info',
            }]);

            // Connect WebSocket for live updates
            connectWs(wfId);
        } catch (e) {
            setIsRunning(false);
            setWorkflowStatus('failed');
            setLogs([{
                timestamp: new Date().toLocaleTimeString(),
                message: `Failed to start workflow: ${e}`,
                level: 'error',
            }]);
        }
    };

    // Stop workflow
    const handleStop = async () => {
        if (workflowId) {
            try {
                await fetch(`${API_URL}/workflow/stop`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ workflow_id: workflowId }),
                });
            } catch (e) {
                console.warn('Failed to stop workflow:', e);
            }
        }
        setIsRunning(false);
        setWorkflowStatus('stopped');
        if (wsRef.current) {
            wsRef.current.close();
        }
    };

    // Cleanup WS on unmount
    useEffect(() => {
        return () => {
            if (wsRef.current) {
                wsRef.current.close();
            }
        };
    }, []);

    // Derive pipeline steps from agents
    const pipelineSteps = [
        { label: 'User Goal', status: workflowStatus === 'idle' ? 'idle' : 'completed' },
        ...agents.map(a => ({ label: a.name, status: a.status })),
    ];
    if (pipelineSteps.length === 1) {
        // No agents yet — show expected pipeline
        pipelineSteps.push(
            { label: 'Search Vendor', status: 'pending' },
            { label: 'Extract Data', status: 'pending' },
            { label: 'Verify Registration', status: 'pending' },
            { label: 'Generate Report', status: 'pending' },
        );
    }

    return (
        <AppLayout title="Dashboard">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Dynamic Workflow Templates */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {templates.map((t, i) => {
                        const Icon = iconMap[t.icon] || WorkflowIcon;
                        return (
                            <motion.button
                                key={t.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.1 }}
                                onClick={() => {
                                    setGoal(t.goal_prefix);
                                }}
                                className="text-left rounded-2xl p-4 border transition-all hover:border-primary-500 group relative overflow-hidden"
                                style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                            >
                                <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-20 transition">
                                    <Icon className="w-12 h-12" />
                                </div>
                                <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center mb-3 group-hover:scale-110 transition">
                                    <Icon className="w-5 h-5 text-white" />
                                </div>
                                <h3 className="font-bold text-sm mb-1" style={{ color: 'var(--text-primary)' }}>{t.name}</h3>
                                <p className="text-[10px] leading-relaxed mb-2" style={{ color: 'var(--text-secondary)' }}>{t.description}</p>
                                <div className="flex items-center gap-2 mt-auto">
                                    <Clock className="w-3 h-3" style={{ color: 'var(--text-tertiary)' }} />
                                    <span className="text-[10px] font-medium" style={{ color: 'var(--text-tertiary)' }}>{t.estimated_time}</span>
                                </div>
                            </motion.button>
                        );
                    })}
                </div>

                {/* Goal Input */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl p-5 border"
                    style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                >
                    <label className="text-xs font-semibold uppercase tracking-wider mb-2 block" style={{ color: 'var(--text-tertiary)' }}>
                        Agent Goal
                    </label>
                    <div className="flex gap-3">
                        <input
                            type="text"
                            value={goal}
                            onChange={e => setGoal(e.target.value)}
                            placeholder="Enter a natural language goal..."
                            className="flex-1 px-4 py-3 rounded-xl text-sm border outline-none transition focus:border-primary-500"
                            style={{
                                background: 'var(--bg-tertiary)',
                                borderColor: 'var(--border-color)',
                                color: 'var(--text-primary)',
                            }}
                            disabled={isRunning}
                        />
                        {!isRunning ? (
                            <button
                                onClick={handleStart}
                                className="gradient-bg text-white px-6 py-3 rounded-xl text-sm font-semibold flex items-center gap-2 hover:opacity-90 transition"
                            >
                                <Play className="w-4 h-4" /> Run Workflow
                            </button>
                        ) : (
                            <button
                                onClick={handleStop}
                                className="px-6 py-3 rounded-xl text-sm font-semibold flex items-center gap-2 transition border"
                                style={{ borderColor: '#ef4444', color: '#ef4444' }}
                            >
                                <Square className="w-4 h-4" /> Stop
                            </button>
                        )}
                    </div>

                    {/* Progress Bar */}
                    {(isRunning || workflowStatus === 'completed') && (
                        <div className="mt-4">
                            <div className="flex justify-between text-xs mb-1" style={{ color: 'var(--text-tertiary)' }}>
                                <span className="flex items-center gap-1">
                                    Workflow Progress
                                    {executionTime > 0 && (
                                        <span className="flex items-center gap-1 ml-2">
                                            <Timer className="w-3 h-3" />
                                            {executionTime.toFixed(1)}s
                                        </span>
                                    )}
                                </span>
                                <span>{Math.round(progress)}%</span>
                            </div>
                            <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-tertiary)' }}>
                                <motion.div
                                    className="h-full rounded-full gradient-bg"
                                    animate={{ width: `${progress}%` }}
                                    transition={{ duration: 0.3 }}
                                />
                            </div>
                        </div>
                    )}
                </motion.div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Active Agents Panel */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="rounded-2xl p-5 border"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <div className="flex items-center gap-2 mb-4">
                            <Bot className="w-4 h-4" style={{ color: 'var(--text-tertiary)' }} />
                            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Active Agents</h3>
                            {isRunning && (
                                <div className="ml-auto flex items-center gap-1">
                                    <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                                    <span className="text-xs" style={{ color: '#22c55e' }}>Live</span>
                                </div>
                            )}
                        </div>
                        <div className="space-y-3">
                            {agents.length === 0 && (
                                <div className="text-xs text-center py-4" style={{ color: 'var(--text-tertiary)' }}>
                                    No agents running. Start a workflow to see live agents.
                                </div>
                            )}
                            {agents.map(agent => {
                                const Icon = agentIcons[agent.type] || Bot;
                                return (
                                    <div key={agent.id} className="rounded-xl p-3 border" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-tertiary)' }}>
                                        <div className="flex items-center gap-2 mb-2">
                                            <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                                                style={{ background: `${statusColors[agent.status] || '#94a3b8'}15` }}>
                                                <Icon className="w-4 h-4" style={{ color: statusColors[agent.status] || '#94a3b8' }} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{agent.name}</div>
                                                <div className="flex items-center gap-1.5">
                                                    <div className={`status-dot ${agent.status}`} />
                                                    <span className="text-xs capitalize" style={{ color: statusColors[agent.status] || '#94a3b8' }}>{agent.status}</span>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-xs font-mono" style={{ color: 'var(--text-tertiary)' }}>
                                                    {agent.executionTime > 0 ? `${agent.executionTime.toFixed(1)}s` : '—'}
                                                </div>
                                            </div>
                                        </div>
                                        <div className="text-xs mb-2 truncate" style={{ color: 'var(--text-secondary)' }}>{agent.currentStep}</div>
                                        <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-secondary)' }}>
                                            <motion.div
                                                className="h-full rounded-full transition-all duration-500"
                                                style={{ width: `${agent.progress}%`, background: statusColors[agent.status] || '#94a3b8' }}
                                                animate={{ width: `${agent.progress}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </motion.div>
                </div>

                {/* Execution Logs & Visual Timeline Panel */}
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2 }}
                className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6"
            >
                {/* Native Text Logs */}
                <div className="rounded-2xl p-5 border flex flex-col h-[400px]" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
                    <div className="flex items-center gap-2 mb-4 shrink-0">
                        <Activity className="w-4 h-4" style={{ color: 'var(--text-tertiary)' }} />
                        <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Execution Logs</h3>
                        <span className="ml-auto text-xs" style={{ color: 'var(--text-tertiary)' }}>{logs.length} events</span>
                    </div>
                    <div className="space-y-1 overflow-y-auto pr-2 flex-1">
                        <AnimatePresence>
                            {logs.map((log, i) => {
                                const levelColor = {
                                    info: 'var(--text-secondary)', warning: '#f59e0b', error: '#ef4444', success: '#22c55e',
                                }[log.level];
                                const LevelIcon = {
                                    info: Clock, warning: AlertCircle, error: AlertCircle, success: CheckCircle2,
                                }[log.level];
                                return (
                                    <motion.div
                                        key={i}
                                        initial={{ opacity: 0, x: -10 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        className="flex items-start gap-3 py-2 px-3 rounded-lg hover:bg-[var(--bg-tertiary)] transition"
                                    >
                                        <span className="text-xs font-mono whitespace-nowrap pt-0.5" style={{ color: 'var(--text-tertiary)' }}>
                                            {log.timestamp}
                                        </span>
                                        <LevelIcon className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" style={{ color: levelColor }} />
                                        <div className="flex-1 min-w-0">
                                            <span className="text-xs" style={{ color: 'var(--text-primary)' }}>{log.message}</span>
                                            {log.agent && (
                                                <span className="ml-2 text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-tertiary)' }}>
                                                    {log.agent}
                                                </span>
                                            )}
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </AnimatePresence>
                        {isRunning && (
                            <div className="flex items-center gap-2 py-2 px-3">
                                <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: '#6366f1' }} />
                                <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>Waiting for next event...</span>
                            </div>
                        )}
                        <div ref={logsEndRef} />
                    </div>
                </div>

                {/* Interactive Visual Timeline Panel */}
                <div className="h-[400px] overflow-y-auto pr-2">
                    <VisualTimeline agents={agents} logs={logs} />
                </div>
            </motion.div>

            {/* Agent Marketplace Panel */}
            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="rounded-2xl p-5 border border-primary-500/30 bg-primary-500/5"
            >
                <div className="flex items-center gap-2 mb-4">
                    <Zap className="w-4 h-4 text-primary-500" />
                    <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Agent Marketplace Bids</h3>
                    <div className="ml-auto text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary-500/10 text-primary-500">
                        Competitive Auction
                    </div>
                </div>
                
                <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                    {bids.length === 0 && (
                        <div className="text-xs text-center py-8 opacity-50" style={{ color: 'var(--text-tertiary)' }}>
                            Waiting for marketplace activity...
                        </div>
                    )}
                    <AnimatePresence>
                        {bids.map((bid, i) => (
                            <motion.div
                                key={`${bid.agent_type}-${i}`}
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, scale: 0.9 }}
                                className="flex items-center gap-3 p-3 rounded-xl border border-white/5 bg-white/5"
                            >
                                <div className="w-8 h-8 rounded-lg gradient-bg flex items-center justify-center text-[10px] font-bold text-white">
                                    {bid.score}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>{bid.agent_type}</div>
                                    <div className="flex items-center gap-2 mt-1">
                                        <div className="flex items-center gap-1 text-[10px] opacity-60">
                                            <CheckCircle2 className="w-2.5 h-2.5" />
                                            {bid.success_rate}% Success
                                        </div>
                                        <div className="flex items-center gap-1 text-[10px] opacity-60">
                                            <Timer className="w-2.5 h-2.5" />
                                            {bid.avg_time}s Avg
                                        </div>
                                    </div>
                                </div>
                                {i === 0 && (
                                    <motion.div 
                                        animate={{ scale: [1, 1.1, 1] }}
                                        transition={{ repeat: Infinity, duration: 2 }}
                                        className="text-[10px] font-bold text-primary-400"
                                    >
                                        TOP BID
                                    </motion.div>
                                )}
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            </motion.div>

            {/* Workflow Graph + Report Preview */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Workflow Pipeline */}
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="rounded-2xl p-5 border"
            style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
        >
            <h3 className="font-semibold text-sm mb-4" style={{ color: 'var(--text-primary)' }}>Workflow Pipeline</h3>
            <div className="flex flex-col items-center gap-1">
                {pipelineSteps.map((step, i, arr) => (
                    <div key={step.label + i} className="flex flex-col items-center">
                        <motion.div
                            className="rounded-xl px-6 py-2.5 border text-xs font-medium flex items-center gap-2"
                            style={{
                                borderColor: step.status === 'running' ? '#6366f1' : 'var(--border-color)',
                                background: step.status === 'completed' ? '#6366f120' : step.status === 'running' ? '#6366f110' : 'var(--bg-tertiary)',
                                color: 'var(--text-primary)',
                            }}
                            animate={step.status === 'running' ? { boxShadow: ['0 0 0 0 rgba(99,102,241,0)', '0 0 0 4px rgba(99,102,241,0.2)', '0 0 0 0 rgba(99,102,241,0)'] } : {}}
                            transition={step.status === 'running' ? { duration: 2, repeat: Infinity } : {}}
                        >
                            <div className={`status-dot ${step.status}`} />
                            {step.label}
                            {step.status === 'running' && <Loader2 className="w-3 h-3 animate-spin ml-1" style={{ color: '#6366f1' }} />}
                        </motion.div>
                        {i < arr.length - 1 && (
                            <div className="w-0.5 h-3 my-0.5" style={{ background: step.status === 'completed' ? '#6366f1' : 'var(--border-color)' }} />
                        )}
                    </div>
                ))}
            </div>
        </motion.div>

        {/* Report Preview */}
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="rounded-2xl p-5 border"
            style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
        >
            <div className="flex items-center gap-2 mb-4">
                <FileText className="w-4 h-4" style={{ color: 'var(--text-tertiary)' }} />
                <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Report Preview</h3>
            </div>

            {!report && workflowStatus !== 'completed' ? (
                <div className="text-xs text-center py-8" style={{ color: 'var(--text-tertiary)' }}>
                    {isRunning ? (
                        <div className="flex flex-col items-center gap-2">
                            <Loader2 className="w-5 h-5 animate-spin" style={{ color: '#6366f1' }} />
                            Report will appear when workflow completes
                        </div>
                    ) : (
                        'Run a workflow to generate a report'
                    )}
                </div>
            ) : report ? (
                <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl p-3" style={{ background: 'var(--bg-tertiary)' }}>
                            <div className="text-xs mb-1" style={{ color: 'var(--text-tertiary)' }}>Compliance Score</div>
                            <div className="text-2xl font-bold" style={{ color: report.complianceScore >= 60 ? '#22c55e' : report.complianceScore >= 30 ? '#f59e0b' : '#ef4444' }}>
                                {report.complianceScore}%
                            </div>
                        </div>
                        <div className="rounded-xl p-3" style={{ background: 'var(--bg-tertiary)' }}>
                            <div className="text-xs mb-1" style={{ color: 'var(--text-tertiary)' }}>Risk Score</div>
                            <div className="text-2xl font-bold" style={{ color: report.riskScore <= 30 ? '#22c55e' : report.riskScore <= 60 ? '#f59e0b' : '#ef4444' }}>
                                {report.riskScore}%
                            </div>
                        </div>
                    </div>
                    {[
                        ['Vendor', report.vendorName || '—'],
                        ['Website', report.website || '—'],
                        ['Status', report.registrationStatus || '—'],
                    ].map(([k, v]) => (
                        <div key={k} className="flex justify-between items-center py-1.5 border-b" style={{ borderColor: 'var(--border-color)' }}>
                            <span className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{k}</span>
                            <span className="text-xs font-medium truncate ml-2" style={{ color: 'var(--text-primary)', maxWidth: '60%' }}>{v}</span>
                        </div>
                    ))}

                    {report.unified_intelligence && (
                        <div className="mt-4 pt-3 border-t" style={{ borderColor: 'var(--border-color)' }}>
                            <div className="text-[10px] font-bold uppercase mb-2" style={{ color: 'var(--text-tertiary)' }}>Unified Intelligence</div>
                            {report.unified_intelligence.news_summary && (
                                <div className="mb-2 p-2 rounded-lg bg-indigo-500/5 border border-indigo-500/10">
                                    <div className="flex justify-between items-center mb-1">
                                        <span className="text-[10px] font-semibold text-indigo-400">Latest News</span>
                                        <span className={`text-[10px] uppercase font-bold ${report.unified_intelligence.sentiment === 'positive' ? 'text-green-500' : 'text-red-500'}`}>
                                            {report.unified_intelligence.sentiment}
                                        </span>
                                    </div>
                                    <p className="text-[10px] line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                                        {report.unified_intelligence.news_summary}
                                    </p>
                                </div>
                            )}
                            {report.unified_intelligence.linkedin_snippet && (
                                <div className="p-2 rounded-lg bg-blue-500/5 border border-blue-500/10">
                                    <span className="text-[10px] font-semibold text-blue-400 block mb-1">LinkedIn Insight</span>
                                    <p className="text-[10px] line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                                        {report.unified_intelligence.linkedin_snippet}
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            ) : null}
        </motion.div>
    </div>
            </div>
        </AppLayout>
    );
}

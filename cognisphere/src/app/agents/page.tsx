'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';
import AppLayout from '@/components/layout/AppLayout';
import { API_URL, WS_URL } from '@/lib/mock-data';
import { Agent, WsMessage } from '@/lib/types';
import {
    Search, FileCode, Shield, Zap, BarChart3, Bot,
    Activity, Clock, Wifi, Timer, Loader2, WifiOff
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

const agentDescriptions: Record<string, string> = {
    search: 'Searches the web for vendor information, company websites, and registration portals using real browser sessions.',
    extraction: 'Extracts structured data from real web pages including company details, emails, phones, and addresses.',
    verification: 'Cross-references company data against SEC EDGAR and OpenCorporates to verify authenticity.',
    negotiation: 'Handles dynamic web interactions including login flows, multi-step forms, and navigation.',
    report: 'Compiles all gathered and verified data into structured compliance reports with risk scoring.',
};

export default function AgentsPage() {
    const [agents, setAgents] = useState<Agent[]>([]);
    const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
    const [wsConnected, setWsConnected] = useState(false);
    const wsRef = useRef<WebSocket | null>(null);

    // Fetch initial agent state from API
    const fetchAgents = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/workflow/status`);
            if (res.ok) {
                const data = await res.json();
                const allAgents: Agent[] = [];
                for (const wf of data.workflows || []) {
                    for (const a of wf.agents || []) {
                        allAgents.push({
                            id: a.id,
                            name: a.name,
                            type: a.type,
                            status: a.status,
                            currentStep: a.current_step || a.currentStep || '',
                            progress: a.progress || 0,
                            executionTime: a.execution_time || a.executionTime || 0,
                            logs: [],
                        });
                    }
                }
                setAgents(allAgents);
            }
        } catch {
            // Silently fail — agents will appear from WS when workflows start
        }
    }, []);

    // Connect WebSocket for real-time updates
    useEffect(() => {
        fetchAgents();

        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
            setWsConnected(true);
        };

        ws.onmessage = (event) => {
            try {
                const msg: WsMessage = JSON.parse(event.data);

                if (msg.type === 'agent_update') {
                    const update = msg as {
                        agent_id: string;
                        agent_name: string;
                        agent_type: string;
                        status: string;
                        current_step: string;
                        progress_percentage: number;
                        execution_time: number;
                    };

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
                            logs: [],
                        };
                        if (idx >= 0) {
                            const updated = [...prev];
                            updated[idx] = agentData;
                            return updated;
                        }
                        return [...prev, agentData];
                    });
                }
            } catch {
                // ignore
            }
        };

        ws.onclose = () => {
            setWsConnected(false);
            wsRef.current = null;
        };

        ws.onerror = () => {
            setWsConnected(false);
        };

        return () => {
            if (wsRef.current) {
                wsRef.current.close();
            }
        };
    }, [fetchAgents]);

    const runningCount = agents.filter(a => a.status === 'running').length;
    const completedCount = agents.filter(a => a.status === 'completed').length;
    const failedCount = agents.filter(a => a.status === 'failed').length;

    return (
        <AppLayout title="Agent Monitor">
            <div className="max-w-7xl mx-auto">
                {/* Stats Bar */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6"
                >
                    {[
                        { label: 'Total Agents', value: agents.length, icon: Bot, color: '#6366f1' },
                        { label: 'Running', value: runningCount, icon: Activity, color: '#22c55e' },
                        { label: 'Completed', value: completedCount, icon: Clock, color: '#f59e0b' },
                        { label: 'WebSocket', value: wsConnected ? 'Connected' : 'Disconnected', icon: wsConnected ? Wifi : WifiOff, color: wsConnected ? '#06b6d4' : '#ef4444' },
                    ].map(stat => (
                        <div key={stat.label} className="rounded-2xl p-4 border" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${stat.color}15` }}>
                                    <stat.icon className="w-5 h-5" style={{ color: stat.color }} />
                                </div>
                                <div>
                                    <div className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{stat.value}</div>
                                    <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{stat.label}</div>
                                </div>
                            </div>
                        </div>
                    ))}
                </motion.div>

                {/* Agent Cards Grid */}
                {agents.length === 0 && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="text-center py-12 rounded-2xl border"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <Bot className="w-12 h-12 mx-auto mb-3" style={{ color: 'var(--text-tertiary)' }} />
                        <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
                            No agents activated yet. Start a workflow from the Dashboard to see agents here.
                        </p>
                    </motion.div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {agents.map((agent, i) => {
                        const Icon = agentIcons[agent.type] || Bot;
                        return (
                            <motion.div
                                key={agent.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: i * 0.1 }}
                                whileHover={{ y: -2 }}
                                onClick={() => setSelectedAgent(agent)}
                                className="rounded-2xl p-5 border cursor-pointer transition-all hover:border-primary-400/50"
                                style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                            >
                                <div className="flex items-center gap-3 mb-4">
                                    <div className="w-12 h-12 rounded-xl flex items-center justify-center"
                                        style={{ background: `${statusColors[agent.status] || '#94a3b8'}15` }}>
                                        {agent.status === 'running' ? (
                                            <Loader2 className="w-6 h-6 animate-spin" style={{ color: statusColors[agent.status] }} />
                                        ) : (
                                            <Icon className="w-6 h-6" style={{ color: statusColors[agent.status] || '#94a3b8' }} />
                                        )}
                                    </div>
                                    <div className="flex-1">
                                        <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{agent.name}</h3>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                            <div className={`status-dot ${agent.status}`} />
                                            <span className="text-xs capitalize" style={{ color: statusColors[agent.status] || '#94a3b8' }}>{agent.status}</span>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <div className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>{Math.round(agent.progress)}%</div>
                                        {agent.executionTime > 0 && (
                                            <div className="text-xs flex items-center gap-1 justify-end" style={{ color: 'var(--text-tertiary)' }}>
                                                <Timer className="w-3 h-3" />
                                                {agent.executionTime.toFixed(1)}s
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
                                    {agentDescriptions[agent.type] || 'Specialized AI agent performing web operations.'}
                                </p>

                                <div className="mb-2">
                                    <div className="text-xs mb-1" style={{ color: 'var(--text-tertiary)' }}>Current Step</div>
                                    <div className="text-xs font-medium px-3 py-1.5 rounded-lg" style={{ background: 'var(--bg-tertiary)', color: 'var(--text-primary)' }}>
                                        {agent.currentStep || 'Waiting...'}
                                    </div>
                                </div>

                                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-tertiary)' }}>
                                    <motion.div
                                        className="h-full rounded-full"
                                        style={{ background: statusColors[agent.status] || '#94a3b8' }}
                                        animate={{ width: `${agent.progress}%` }}
                                        transition={{ duration: 0.5 }}
                                    />
                                </div>

                                {/* Live indicator for running agents */}
                                {agent.status === 'running' && (
                                    <div className="mt-3 flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
                                        <span className="text-xs" style={{ color: '#22c55e' }}>Live — receiving real-time updates</span>
                                    </div>
                                )}
                            </motion.div>
                        );
                    })}
                </div>
            </div>
        </AppLayout>
    );
}

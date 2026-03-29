'use client';
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AppLayout from '@/components/layout/AppLayout';
import { API_URL } from '@/lib/mock-data';
import {
    Clock, CheckCircle2, AlertCircle, XCircle, Timer,
    Bot, Globe, Activity, Brain, ChevronDown, ChevronUp,
    Search, FileCode, Shield, BarChart3, Zap, Loader2, RotateCcw,
    TrendingUp, Award, Eye, Play
} from 'lucide-react';
import EvidenceModal from '@/components/ui/EvidenceModal';
import ReplayModal from '@/components/ui/ReplayModal';
import { Evidence } from '@/lib/types';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    LineChart, Line, Cell, PieChart, Pie
} from 'recharts';
import { useRouter } from 'next/navigation';

const statusColors: Record<string, string> = {
    completed: '#22c55e',
    running: '#6366f1',
    failed: '#ef4444',
    stopped: '#94a3b8',
};

const statusIcons: Record<string, React.ElementType> = {
    completed: CheckCircle2,
    running: Loader2,
    failed: XCircle,
    stopped: AlertCircle,
};

const agentIcons: Record<string, React.ElementType> = {
    search: Search,
    extraction: FileCode,
    verification: Shield,
    negotiation: Zap,
    report: BarChart3,
};

interface HistoryWorkflow {
    id: string;
    goal: string;
    status: string;
    agents_used: string[];
    websites_visited: string[];
    success_rate: number;
    execution_time: number;
    created_at: string;
    completed_at: string | null;
}

interface HistoryDetail {
    id: string;
    goal: string;
    status: string;
    agents_used: string[];
    websites_visited: string[];
    actions_performed: unknown[];
    success_rate: number;
    execution_time: number;
    report_data: Record<string, unknown>;
    created_at: string;
    completed_at: string | null;
    agents: {
        id: string;
        agent_type: string;
        name: string;
        status: string;
        execution_time: number;
        steps_performed: string[];
        result_summary: string | null;
    }[];
    logs: {
        agent_name: string;
        timestamp: string;
        message: string;
        level: string;
    }[];
}

interface MemoryStats {
    total_nodes: number;
    type_counts: Record<string, number>;
    domains_known: number;
}

interface HistoryStats {
    total_workflows: number;
    completed_workflows: number;
    failed_workflows: number;
    avg_execution_time: number;
    avg_success_rate: number;
    memory_graph: MemoryStats;
}

export default function HistoryPage() {
    const router = useRouter();
    const [workflows, setWorkflows] = useState<HistoryWorkflow[]>([]);
    const [stats, setStats] = useState<HistoryStats | null>(null);
    const [agentAnalytics, setAgentAnalytics] = useState<any[]>([]);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [detail, setDetail] = useState<HistoryDetail | null>(null);
    const [loading, setLoading] = useState(true);
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [rerunning, setRerunning] = useState<string | null>(null);
    const [selectedEvidence, setSelectedEvidence] = useState<{ evidence: Evidence, label: string } | null>(null);
    const [selectedReplay, setSelectedReplay] = useState<{ actions: any[], goal: string } | null>(null);

    const fetchHistory = useCallback(async () => {
        try {
            const params = new URLSearchParams();
            if (statusFilter) params.set('status', statusFilter);
            const res = await fetch(`${API_URL}/history/?${params}`);
            if (res.ok) {
                const data = await res.json();
                setWorkflows(data.workflows || []);
            }
        } catch {
            // API not available
        }
        setLoading(false);
    }, [statusFilter]);

    const fetchStats = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/history/stats`);
            if (res.ok) {
                setStats(await res.json());
            }
        } catch (err) {
            console.error("Stats error", err);
        }
    }, []);

    const fetchAgentAnalytics = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/history/analytics/agents`);
            if (res.ok) {
                const data = await res.json();
                setAgentAnalytics(data.agents || []);
            }
        } catch {}
    }, []);

    const fetchDetail = async (id: string) => {
        if (expandedId === id) {
            setExpandedId(null);
            setDetail(null);
            return;
        }
        try {
            const res = await fetch(`${API_URL}/history/${id}`);
            if (res.ok) {
                setDetail(await res.json());
                setExpandedId(id);
            }
        } catch {
            // Failed to fetch detail
        }
    };

    const handleRerun = async (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        setRerunning(id);
        try {
            const res = await fetch(`${API_URL}/history/rerun/${id}`, { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                // Redirect to dashboard with the goal
                router.push(`/?goal=${encodeURIComponent(data.goal)}`);
            }
        } catch (err) {
            console.error("Rerun failed", err);
        } finally {
            setRerunning(null);
        }
    };

    useEffect(() => {
        fetchHistory();
        fetchStats();
        fetchAgentAnalytics();
    }, [fetchHistory, fetchStats, fetchAgentAnalytics]);

    const formatDate = (d: string | null) => {
        if (!d) return '—';
        return new Date(d).toLocaleString();
    };

    return (
        <AppLayout title="Workflow History">
            <div className="max-w-7xl mx-auto space-y-6">
                {/* Stats Cards */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="grid grid-cols-2 md:grid-cols-5 gap-4"
                >
                    {[
                        { label: 'Total Workflows', value: stats?.total_workflows ?? 0, icon: Activity, color: '#6366f1' },
                        { label: 'Completed', value: stats?.completed_workflows ?? 0, icon: CheckCircle2, color: '#22c55e' },
                        { label: 'Failed', value: stats?.failed_workflows ?? 0, icon: XCircle, color: '#ef4444' },
                        { label: 'Avg Time', value: `${(stats?.avg_execution_time ?? 0).toFixed(1)}s`, icon: Timer, color: '#f59e0b' },
                        { label: 'Domains Known', value: stats?.memory_graph?.domains_known ?? 0, icon: Brain, color: '#8b5cf6' },
                    ].map(stat => (
                        <div key={stat.label} className="rounded-2xl p-4 border" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${stat.color}15` }}>
                                    <stat.icon className="w-5 h-5" style={{ color: stat.color }} />
                                </div>
                                <div>
                                    <div className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{stat.value}</div>
                                    <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{stat.label}</div>
                                </div>
                            </div>
                        </div>
                    ))}
                </motion.div>

                {/* Performance Charts */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 }}
                        className="rounded-2xl p-5 border"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <div className="flex items-center gap-2 mb-6">
                            <TrendingUp className="w-4 h-4 text-indigo-500" />
                            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Agent Success Rates</h3>
                        </div>
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={agentAnalytics}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" opacity={0.5} />
                                    <XAxis dataKey="type" stroke="var(--text-tertiary)" fontSize={10} tickLine={false} axisLine={false} />
                                    <YAxis stroke="var(--text-tertiary)" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} />
                                    <Tooltip 
                                        contentStyle={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)', borderRadius: '12px', fontSize: '12px' }}
                                        itemStyle={{ color: 'var(--text-primary)' }}
                                    />
                                    <Bar dataKey="success_rate" radius={[4, 4, 0, 0]}>
                                        {agentAnalytics.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={entry.success_rate > 0.8 ? '#22c55e' : '#6366f1'} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </motion.div>

                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.1 }}
                        className="rounded-2xl p-5 border"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <div className="flex items-center gap-2 mb-6">
                            <Clock className="w-4 h-4 text-amber-500" />
                            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Avg Execution Time (s)</h3>
                        </div>
                        <div className="h-64 w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={agentAnalytics}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" opacity={0.5} />
                                    <XAxis dataKey="type" stroke="var(--text-tertiary)" fontSize={10} tickLine={false} axisLine={false} />
                                    <YAxis stroke="var(--text-tertiary)" fontSize={10} tickLine={false} axisLine={false} />
                                    <Tooltip 
                                        contentStyle={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)', borderRadius: '12px', fontSize: '12px' }}
                                    />
                                    <Line type="monotone" dataKey="avg_time" stroke="#f59e0b" strokeWidth={3} dot={{ r: 4, fill: '#f59e0b' }} activeDot={{ r: 6 }} />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>
                    </motion.div>
                </div>

                {/* Memory Graph Stats */}
                {stats?.memory_graph && stats.memory_graph.total_nodes > 0 && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="rounded-2xl p-5 border"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Brain className="w-4 h-4 text-purple-500" />
                                <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Agent Memory Graph</h3>
                            </div>
                            <div className="text-[10px] px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-500 border border-purple-500/20">
                                {stats.memory_graph.total_nodes} Total Nodes
                            </div>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {Object.entries(stats.memory_graph.type_counts || {}).map(([type, count]) => (
                                <div key={type} className="rounded-xl p-4 transition hover:bg-[var(--bg-tertiary)] group" style={{ background: 'var(--bg-tertiary)' }}>
                                    <div className="text-[10px] uppercase tracking-tighter mb-1" style={{ color: 'var(--text-tertiary)' }}>{type}</div>
                                    <div className="flex items-center justify-between">
                                        <div className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>{count as number}</div>
                                        <div className="w-6 h-6 rounded-full flex items-center justify-center bg-purple-500/10 group-hover:bg-purple-500/20 transition">
                                            <Award className="w-3 h-3 text-purple-500" />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </motion.div>
                )}

                {/* Filter Bar */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 }}
                    className="flex items-center gap-3"
                >
                    <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>Filter:</span>
                    {['', 'completed', 'failed', 'running'].map(s => (
                        <button
                            key={s}
                            onClick={() => setStatusFilter(s)}
                            className="px-3 py-1.5 rounded-lg text-xs font-medium transition border"
                            style={{
                                borderColor: statusFilter === s ? '#6366f1' : 'var(--border-color)',
                                background: statusFilter === s ? '#6366f115' : 'transparent',
                                color: statusFilter === s ? '#6366f1' : 'var(--text-secondary)',
                            }}
                        >
                            {s || 'All'}
                        </button>
                    ))}
                </motion.div>

                {/* Workflow History Table */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="rounded-2xl border overflow-hidden"
                    style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                >
                    {/* Table Header */}
                    <div className="grid grid-cols-12 gap-2 px-5 py-3 border-b text-xs font-semibold uppercase tracking-wider"
                        style={{ borderColor: 'var(--border-color)', color: 'var(--text-tertiary)' }}>
                        <div className="col-span-4">Goal</div>
                        <div className="col-span-2">Status</div>
                        <div className="col-span-1">Agents</div>
                        <div className="col-span-1">Time</div>
                        <div className="col-span-1">Success</div>
                        <div className="col-span-2">Date</div>
                        <div className="col-span-1">Actions</div>
                    </div>

                    {loading ? (
                        <div className="flex items-center justify-center py-12">
                            <Loader2 className="w-5 h-5 animate-spin" style={{ color: '#6366f1' }} />
                        </div>
                    ) : workflows.length === 0 ? (
                        <div className="text-center py-12">
                            <Clock className="w-10 h-10 mx-auto mb-2" style={{ color: 'var(--text-tertiary)' }} />
                            <p className="text-sm" style={{ color: 'var(--text-tertiary)' }}>
                                No workflow history yet. Run a workflow from the Dashboard to see it here.
                            </p>
                        </div>
                    ) : (
                        <AnimatePresence>
                            {workflows.map((wf) => {
                                const StatusIcon = statusIcons[wf.status] || AlertCircle;
                                const isExpanded = expandedId === wf.id;

                                return (
                                    <motion.div key={wf.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                        {/* Row */}
                                        <div
                                            className="grid grid-cols-12 gap-2 px-5 py-3 border-b cursor-pointer transition hover:bg-[var(--bg-tertiary)]"
                                            style={{ borderColor: 'var(--border-color)' }}
                                        >
                                            <div className="col-span-4 flex items-center gap-2 min-w-0" onClick={() => fetchDetail(wf.id)}>
                                                {isExpanded ? <ChevronUp className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--text-tertiary)' }} /> : <ChevronDown className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--text-tertiary)' }} />}
                                                <span className="text-xs truncate" style={{ color: 'var(--text-primary)' }}>{wf.goal}</span>
                                            </div>
                                            <div className="col-span-2 flex items-center gap-1.5" onClick={() => fetchDetail(wf.id)}>
                                                <StatusIcon className="w-3.5 h-3.5" style={{ color: statusColors[wf.status] || '#94a3b8' }} />
                                                <span className="text-xs font-medium capitalize" style={{ color: statusColors[wf.status] || '#94a3b8' }}>{wf.status}</span>
                                            </div>
                                            <div className="col-span-1 flex items-center gap-1">
                                                <Bot className="w-3 h-3" style={{ color: 'var(--text-tertiary)' }} />
                                                <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{wf.agents_used?.length || 0}</span>
                                            </div>
                                            <div className="col-span-1 flex items-center">
                                                <span className="text-xs font-mono" style={{ color: 'var(--text-secondary)' }}>{wf.execution_time?.toFixed(1)}s</span>
                                            </div>
                                            <div className="col-span-1 flex items-center">
                                                <span className="text-xs font-mono px-1.5 py-0.5 rounded-md" style={{ 
                                                    background: wf.success_rate >= 0.8 ? '#22c55e10' : wf.success_rate >= 0.5 ? '#f59e0b10' : '#ef444410',
                                                    color: wf.success_rate >= 0.8 ? '#22c55e' : wf.success_rate >= 0.5 ? '#f59e0b' : '#ef4444' 
                                                }}>
                                                    {(wf.success_rate * 100).toFixed(0)}%
                                                </span>
                                            </div>
                                            <div className="col-span-2 flex items-center gap-2">
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        if (wf.id) fetchDetail(wf.id).then(() => {
                                                            if (detail?.actions_performed) {
                                                                setSelectedReplay({ actions: detail.actions_performed, goal: wf.goal });
                                                            }
                                                        });
                                                    }}
                                                    className="p-1.5 rounded-lg hover:bg-white/10 text-[var(--text-secondary)] transition flex items-center gap-1.5"
                                                    title="Replay Workflow"
                                                >
                                                    <Play className="w-3.5 h-3.5" />
                                                    <span className="text-[10px] font-bold uppercase">Replay</span>
                                                </button>
                                                <button
                                                    onClick={(e) => handleRerun(e, wf.id)}
                                                    disabled={rerunning === wf.id}
                                                    className="p-1.5 rounded-lg hover:bg-indigo-500/10 text-indigo-500 transition disabled:opacity-50"
                                                    title="Re-run Workflow"
                                                >
                                                    {rerunning === wf.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                                                </button>
                                            </div>
                                        </div>

                                        {/* Expanded Detail */}
                                        {isExpanded && detail && (
                                            <motion.div
                                                initial={{ opacity: 0, height: 0 }}
                                                animate={{ opacity: 1, height: 'auto' }}
                                                exit={{ opacity: 0, height: 0 }}
                                                className="border-b px-5 py-4"
                                                style={{ borderColor: 'var(--border-color)', background: 'var(--bg-tertiary)' }}
                                            >
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    {/* Agents */}
                                                    <div>
                                                        <h4 className="text-xs font-semibold mb-2 uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>Agents</h4>
                                                        <div className="space-y-2">
                                                            {detail.agents.map(agent => {
                                                                const AgentIcon = agentIcons[agent.agent_type] || Bot;
                                                                return (
                                                                    <div key={agent.id} className="rounded-lg p-2.5 border" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
                                                                        <div className="flex items-center gap-2 mb-1">
                                                                            <AgentIcon className="w-3.5 h-3.5" style={{ color: statusColors[agent.status] || '#94a3b8' }} />
                                                                            <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{agent.name}</span>
                                                                            <span className="text-xs capitalize ml-auto" style={{ color: statusColors[agent.status] || '#94a3b8' }}>{agent.status}</span>
                                                                        </div>
                                                                        <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--text-tertiary)' }}>
                                                                            <span className="flex items-center gap-1"><Timer className="w-3 h-3" />{agent.execution_time?.toFixed(1)}s</span>
                                                                            {agent.result_summary && <span className="truncate">{agent.result_summary}</span>}
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </div>

                                                    {/* Websites & Info */}
                                                    <div>
                                                        {detail.websites_visited?.length > 0 && (
                                                            <div className="mb-4">
                                                                <h4 className="text-xs font-semibold mb-2 uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>Websites Visited</h4>
                                                                <div className="space-y-1">
                                                                    {detail.websites_visited.map((url, i) => (
                                                                        <div key={i} className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                                                                            <Globe className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--text-tertiary)' }} />
                                                                            <span className="truncate">{url}</span>
                                                                        </div>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        )}

                                                        <h4 className="text-xs font-semibold mb-2 uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>Recent Logs</h4>
                                                        <div className="space-y-1 max-h-40 overflow-y-auto">
                                                            {detail.logs.slice(-8).map((log, i) => (
                                                                <div key={i} className="flex items-start gap-2 text-xs">
                                                                    <span className="font-mono whitespace-nowrap" style={{ color: 'var(--text-tertiary)' }}>
                                                                        {log.timestamp ? new Date(log.timestamp).toLocaleTimeString() : '—'}
                                                                    </span>
                                                                    <span style={{ color: log.level === 'error' ? '#ef4444' : log.level === 'success' ? '#22c55e' : 'var(--text-secondary)' }}>
                                                                        {log.message}
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Report Data / Evidence */}
                                                {detail.report_data && Object.keys(detail.report_data).length > 0 && (
                                                    <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--border-color)' }}>
                                                        <h4 className="text-xs font-semibold mb-3 uppercase tracking-wider" style={{ color: 'var(--text-tertiary)' }}>Verification Report & Proof</h4>
                                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                                            {Object.entries(detail.report_data).map(([key, value]) => {
                                                                if (typeof value === 'object' && value !== null && 'evidence' in value) {
                                                                    const evValue = value as { value: any, evidence: any };
                                                                    return (
                                                                        <div key={key} className="rounded-xl p-3 border flex items-center justify-between" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
                                                                            <div className="min-w-0 pr-2">
                                                                                <div className="text-[10px] uppercase tracking-tighter truncate" style={{ color: 'var(--text-tertiary)' }}>{key.replace(/_/g, ' ')}</div>
                                                                                <div className="text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{String(evValue.value)}</div>
                                                                            </div>
                                                                            {evValue.evidence && (
                                                                                <button 
                                                                                    onClick={(e) => {
                                                                                        e.stopPropagation();
                                                                                        setSelectedEvidence({ evidence: evValue.evidence, label: key.replace(/_/g, ' ') });
                                                                                    }}
                                                                                    className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-500 hover:bg-indigo-500/20 transition flex items-center gap-1.5 flex-shrink-0"
                                                                                >
                                                                                    <Eye className="w-3 h-3" />
                                                                                    <span className="text-[10px] font-bold">Proof</span>
                                                                                </button>
                                                                            )}
                                                                        </div>
                                                                    );
                                                                }
                                                                return null;
                                                            })}
                                                        </div>
                                                    </div>
                                                )}
                                            </motion.div>
                                        )}
                                    </motion.div>
                                );
                            })}
                        </AnimatePresence>
                    )}
                </motion.div>

                {/* Evidence Modal overlay */}
                {selectedEvidence && (
                    <EvidenceModal 
                        isOpen={!!selectedEvidence} 
                        onClose={() => setSelectedEvidence(null)} 
                        evidence={selectedEvidence.evidence} 
                        label={selectedEvidence.label} 
                    />
                )}

                {/* Action Replay Modal */}
                {selectedReplay && (
                    <ReplayModal 
                        isOpen={!!selectedReplay}
                        onClose={() => setSelectedReplay(null)}
                        actions={selectedReplay.actions}
                        workflowGoal={selectedReplay.goal}
                    />
                )}
            </div>
        </AppLayout>
    );
}

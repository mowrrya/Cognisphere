'use client';

import { useState, useEffect } from 'react';
import AppLayout from '@/components/layout/AppLayout';
import { motion } from 'framer-motion';
import { 
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
    PieChart, Pie, Cell, LineChart, Line, AreaChart, Area
} from 'recharts';
import { 
    Shield, Search, Activity, BarChart3, Clock, 
    CheckCircle2, Globe, TrendingUp, Zap, Server
} from 'lucide-react';

interface SummaryData {
    total_workflows: number;
    success_rate: number;
    avg_execution_time: number;
    total_learned_paths: number;
}

interface AgentData {
    agent_type: string;
    count: number;
    avg_time: number;
    success_rate: number;
}

interface WebsiteData {
    domain: string;
    visits: number;
    reliability: number;
}

const COLORS = ['#6366f1', '#8b5cf6', '#22c55e', '#f59e0b', '#ef4444'];

export default function AnalyticsPage() {
    const [summary, setSummary] = useState<SummaryData | null>(null);
    const [agentStats, setAgentStats] = useState<AgentData[]>([]);
    const [websiteStats, setWebsiteStats] = useState<WebsiteData[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const [summaryRes, agentRes, websiteRes] = await Promise.all([
                    fetch('http://localhost:8000/analytics/summary'),
                    fetch('http://localhost:8000/analytics/agents'),
                    fetch('http://localhost:8000/analytics/websites')
                ]);

                const [summaryData, agentData, websiteData] = await Promise.all([
                    summaryRes.json(),
                    agentRes.json(),
                    websiteRes.json()
                ]);

                setSummary(summaryData);
                setAgentStats(agentData);
                setWebsiteStats(websiteData);
            } catch (err) {
                console.error("Failed to fetch analytics:", err);
            } finally {
                setLoading(false);
            }
        };

        fetchData();

        // WebSocket for Real-time Updates
        const ws = new WebSocket('ws://localhost:8000/ws');
        
        ws.onmessage = (event) => {
            try {
                const msg = JSON.parse(event.data);
                if (msg.type === 'analytics_update') {
                    setSummary(prev => ({
                        ...prev,
                        total_workflows: msg.total_workflows,
                        success_rate: msg.success_rate,
                        avg_execution_time: msg.avg_execution_time,
                        // learned_paths stays the same or we could add it to message
                        total_learned_paths: prev?.total_learned_paths || 0
                    }));
                }
            } catch (e) {
                console.warn("Analytics WS error:", e);
            }
        };

        return () => ws.close();
    }, []);

    if (loading) {
        return (
            <AppLayout title="Analytics">
                <div className="flex items-center justify-center h-[60vh]">
                    <div className="flex flex-col items-center gap-4">
                        <div className="w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin"></div>
                        <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>Aggregating metrics...</p>
                    </div>
                </div>
            </AppLayout>
        );
    }

    return (
        <AppLayout title="Analytics Intelligence">
            <div className="max-w-7xl mx-auto space-y-6 pb-12">
                
                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { label: 'Total Workflows', value: summary?.total_workflows, icon: Zap, suffix: '', trend: '+12%' },
                        { label: 'Success Rate', value: summary?.success_rate, icon: CheckCircle2, suffix: '%', trend: '+5%' },
                        { label: 'Avg Execution', value: summary?.avg_execution_time, icon: Clock, suffix: 's', trend: '-2s' },
                        { label: 'Learned Paths', value: summary?.total_learned_paths, icon: Globe, suffix: '', trend: '+24' },
                    ].map((stat, i) => (
                        <motion.div
                            key={stat.label}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: i * 0.1 }}
                            className="p-5 rounded-2xl border flex flex-col gap-1 relative overflow-hidden"
                            style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                        >
                            <div className="flex justify-between items-start mb-2">
                                <div className="p-2 rounded-lg gradient-bg">
                                    <stat.icon className="w-4 h-4 text-white" />
                                </div>
                                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${stat.trend.startsWith('+') ? 'bg-green-500/10 text-green-500' : 'bg-blue-500/10 text-blue-500'}`}>
                                    {stat.trend}
                                </span>
                            </div>
                            <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>{stat.label}</span>
                            <div className="flex items-baseline gap-1">
                                <span className="text-2xl font-bold font-mono" style={{ color: 'var(--text-primary)' }}>{stat.value}</span>
                                <span className="text-sm font-medium" style={{ color: 'var(--text-tertiary)' }}>{stat.suffix}</span>
                            </div>
                        </motion.div>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    
                    {/* Agent Performance Chart */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="p-6 rounded-3xl border"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <div className="flex items-center justify-between mb-8">
                            <div>
                                <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                                    <Shield className="w-4 h-4 text-primary-500" />
                                    Agent Success Rates
                                </h3>
                                <p className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>Reliability percentage per agent type</p>
                            </div>
                        </div>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={agentStats}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-color)" />
                                    <XAxis 
                                        dataKey="agent_type" 
                                        axisLine={false} 
                                        tickLine={false} 
                                        tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }} 
                                    />
                                    <YAxis 
                                        axisLine={false} 
                                        tickLine={false} 
                                        tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }}
                                        domain={[0, 100]}
                                    />
                                    <Tooltip 
                                        contentStyle={{ 
                                            background: 'var(--bg-tertiary)', 
                                            borderRadius: '12px', 
                                            border: '1px solid var(--border-color)',
                                            fontSize: '12px'
                                        }} 
                                    />
                                    <Bar dataKey="success_rate" radius={[4, 4, 0, 0]}>
                                        {agentStats.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </motion.div>

                    {/* Execution Time Distribution */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="p-6 rounded-3xl border"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <div className="flex items-center justify-between mb-8">
                            <div>
                                <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                                    <Clock className="w-4 h-4 text-purple-500" />
                                    Avg Execution Time
                                </h3>
                                <p className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>Task duration metrics in seconds</p>
                            </div>
                        </div>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={agentStats}>
                                    <defs>
                                        <linearGradient id="colorTime" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3}/>
                                            <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <XAxis 
                                        dataKey="agent_type" 
                                        axisLine={false} 
                                        tickLine={false} 
                                        tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }} 
                                    />
                                    <YAxis hide />
                                    <Tooltip 
                                        contentStyle={{ 
                                            background: 'var(--bg-tertiary)', 
                                            borderRadius: '12px', 
                                            border: '1px solid var(--border-color)',
                                            fontSize: '12px'
                                        }} 
                                    />
                                    <Area type="monotone" dataKey="avg_time" stroke="#8b5cf6" fillOpacity={1} fill="url(#colorTime)" strokeWidth={2} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </motion.div>

                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    
                    {/* Website Leaderboard */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-6 rounded-3xl border md:col-span-2"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <h3 className="text-sm font-bold mb-6 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                            <Globe className="w-4 h-4 text-blue-500" />
                            Most Visited Websites
                        </h3>
                        <div className="space-y-4">
                            {websiteStats.map((site, i) => (
                                <div key={site.domain} className="flex items-center gap-4">
                                    <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-[10px] font-bold text-gray-500">
                                        {i + 1}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between mb-1">
                                            <span className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>{site.domain}</span>
                                            <span className="text-[10px] tabular-nums" style={{ color: 'var(--text-tertiary)' }}>{site.visits} visits</span>
                                        </div>
                                        <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-tertiary)' }}>
                                            <motion.div 
                                                initial={{ width: 0 }}
                                                animate={{ width: `${site.reliability}%` }}
                                                className="h-full gradient-bg"
                                            />
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[10px] font-bold block" style={{ color: 'var(--text-primary)' }}>{site.reliability}%</span>
                                        <span className="text-[8px] uppercase tracking-tighter" style={{ color: 'var(--text-tertiary)' }}>Reliability</span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </motion.div>

                    {/* Agent Usage Pie */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-6 rounded-3xl border"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <h3 className="text-sm font-bold mb-6 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                            <Server className="w-4 h-4 text-orange-500" />
                            Agent Distribution
                        </h3>
                        <div className="h-48">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={agentStats}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={40}
                                        outerRadius={60}
                                        paddingAngle={5}
                                        dataKey="count"
                                    >
                                        {agentStats.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                        <div className="space-y-2 mt-4">
                            {agentStats.map((stat, i) => (
                                <div key={stat.agent_type} className="flex items-center justify-between text-[10px]">
                                    <div className="flex items-center gap-2">
                                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                                        <span style={{ color: 'var(--text-secondary)' }}>{stat.agent_type}</span>
                                    </div>
                                    <span className="font-bold" style={{ color: 'var(--text-primary)' }}>{stat.count}</span>
                                </div>
                            ))}
                        </div>
                    </motion.div>

                </div>

            </div>
        </AppLayout>
    );
}

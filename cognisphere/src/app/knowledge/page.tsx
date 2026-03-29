'use client';
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AppLayout from '@/components/layout/AppLayout';
import { API_URL } from '@/lib/mock-data';
import {
    Brain, Globe, Activity, CheckCircle2, XCircle, Search, 
    ChevronRight, ArrowLeft, MousePointer2, Type, ScrollText,
    TrendingUp, Shield, Zap, Globe2, ExternalLink, Database
} from 'lucide-react';

interface DomainKnowledge {
    domain: string;
    access_count: number;
    success_rate: number;
    pages_visited: number;
    last_used: string;
}

interface Action {
    type: string;
    selector: string;
    value?: string;
    label?: string;
}

interface DomainDetails extends DomainKnowledge {
    known_pages: string[];
    common_actions: any[];
    best_path: Action[];
}

export default function KnowledgePage() {
    const [domains, setDomains] = useState<DomainKnowledge[]>([]);
    const [selectedDomain, setSelectedDomain] = useState<string | null>(null);
    const [details, setDetails] = useState<DomainDetails | null>(null);
    const [loading, setLoading] = useState(true);
    const [detailsLoading, setDetailsLoading] = useState(false);

    const fetchDomains = useCallback(async () => {
        try {
            const res = await fetch(`${API_URL}/knowledge`);
            if (res.ok) {
                const data = await res.json();
                setDomains(data.domains || []);
            }
        } catch (err) {
            console.error("Failed to fetch knowledge:", err);
        } finally {
            setLoading(false);
        }
    }, []);

    const fetchDetails = async (domain: string) => {
        setDetailsLoading(true);
        setSelectedDomain(domain);
        try {
            const res = await fetch(`${API_URL}/knowledge/${domain}`);
            if (res.ok) {
                const data = await res.json();
                setDetails(data.details);
            }
        } catch (err) {
            console.error("Failed to fetch details:", err);
        } finally {
            setDetailsLoading(false);
        }
    };

    useEffect(() => {
        fetchDomains();
    }, [fetchDomains]);

    const getActionIcon = (type: string) => {
        switch (type) {
            case 'click': return MousePointer2;
            case 'fill': return Type;
            case 'scroll': return ScrollText;
            default: return Activity;
        }
    };

    return (
        <AppLayout title="Website Knowledge Base">
            <div className="max-w-7xl mx-auto space-y-6">
                {!selectedDomain ? (
                    <>
                        {/* Summary Header */}
                        <motion.div 
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-indigo-500/20 rounded-3xl p-8 mb-8"
                        >
                            <div className="flex items-center gap-4 mb-4">
                                <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 flex items-center justify-center">
                                    <Brain className="w-6 h-6 text-indigo-500" />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-bold text-white">Autonomous Website Memory</h2>
                                    <p className="text-indigo-300/80 text-sm">Agents learn the most efficient navigation paths for every domain they visit.</p>
                                </div>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-8">
                                <div className="bg-black/20 backdrop-blur-sm rounded-2xl p-4 border border-white/5">
                                    <div className="text-2xl font-bold text-white mb-1">{domains.length}</div>
                                    <div className="text-xs text-indigo-300 uppercase tracking-wider font-semibold">Known Domains</div>
                                </div>
                                <div className="bg-black/20 backdrop-blur-sm rounded-2xl p-4 border border-white/5">
                                    <div className="text-2xl font-bold text-white mb-1">
                                        {(domains.reduce((acc, d) => acc + d.success_rate, 0) / (domains.length || 1) * 100).toFixed(1)}%
                                    </div>
                                    <div className="text-xs text-emerald-400 uppercase tracking-wider font-semibold">Avg Success Rate</div>
                                </div>
                                <div className="bg-black/20 backdrop-blur-sm rounded-2xl p-4 border border-white/5">
                                    <div className="text-2xl font-bold text-white mb-1">
                                        {domains.reduce((acc, d) => acc + d.access_count, 0)}
                                    </div>
                                    <div className="text-xs text-purple-400 uppercase tracking-wider font-semibold">Total Reuses</div>
                                </div>
                            </div>
                        </motion.div>

                        {/* Domain Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {loading ? (
                                Array(8).fill(0).map((_, i) => (
                                    <div key={i} className="h-40 rounded-2xl bg-white/5 animate-pulse border border-white/5" />
                                ))
                            ) : domains.length === 0 ? (
                                <div className="col-span-full py-20 text-center">
                                    <Database className="w-12 h-12 mx-auto mb-4 text-white/20" />
                                    <h3 className="text-white font-semibold">No knowledge yet</h3>
                                    <p className="text-white/40 text-sm">Deploy agents to start building the knowledge base.</p>
                                </div>
                            ) : (
                                domains.map((domain, i) => (
                                    <motion.div
                                        key={domain.domain}
                                        initial={{ opacity: 0, scale: 0.95 }}
                                        animate={{ opacity: 1, scale: 1 }}
                                        transition={{ delay: i * 0.05 }}
                                        onClick={() => fetchDetails(domain.domain)}
                                        className="group cursor-pointer bg-white/5 hover:bg-white/10 border border-white/5 hover:border-indigo-500/30 rounded-2xl p-5 transition-all duration-300"
                                    >
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center group-hover:bg-indigo-500/10 transition-colors">
                                                <Globe2 className="w-5 h-5 text-white/40 group-hover:text-indigo-400" />
                                            </div>
                                            <div className="px-2 py-1 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
                                                {(domain.success_rate * 100).toFixed(0)}% Match
                                            </div>
                                        </div>
                                        <h3 className="text-white font-bold mb-1 truncate">{domain.domain}</h3>
                                        <div className="flex items-center gap-3 text-[10px] text-white/40 uppercase tracking-wider">
                                            <span>{domain.access_count} Visits</span>
                                            <span>•</span>
                                            <span>{domain.pages_visited} Pages</span>
                                        </div>
                                        <div className="mt-4 pt-4 border-t border-white/5 flex items-center justify-between group-hover:text-indigo-400 transition-colors">
                                            <span className="text-[10px] font-semibold uppercase tracking-widest">Inspect Patterns</span>
                                            <ChevronRight className="w-3 h-3 transition-transform group-hover:translate-x-1" />
                                        </div>
                                    </motion.div>
                                ))
                            )}
                        </div>
                    </>
                ) : (
                    <motion.div 
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="space-y-6"
                    >
                        {/* Detail Header */}
                        <div className="flex items-center gap-4 mb-8">
                            <button 
                                onClick={() => setSelectedDomain(null)}
                                className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 text-white/60 hover:text-white transition-all"
                            >
                                <ArrowLeft className="w-5 h-5" />
                            </button>
                            <div>
                                <h2 className="text-2xl font-bold text-white flex items-center gap-3">
                                    {selectedDomain}
                                    <ExternalLink className="w-4 h-4 text-white/20" />
                                </h2>
                                <p className="text-white/40 text-sm">Learned navigation patterns and UI structural memory.</p>
                            </div>
                        </div>

                        {detailsLoading ? (
                            <div className="flex items-center justify-center py-40">
                                <div className="w-12 h-12 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                            </div>
                        ) : details && (
                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                                {/* Left Column: Stats & Pages */}
                                <div className="space-y-6">
                                    <div className="bg-white/5 border border-white/5 rounded-3xl p-6">
                                        <h3 className="text-xs font-bold text-white/30 uppercase tracking-widest mb-4">Success Metrics</h3>
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm text-white/60">Path Reliability</span>
                                                <span className="text-sm font-bold text-emerald-400">{(details.success_rate * 100).toFixed(1)}%</span>
                                            </div>
                                            <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                                                <div className="h-full bg-emerald-500" style={{ width: `${details.success_rate * 100}%` }} />
                                            </div>
                                            <div className="flex items-center justify-between pt-2">
                                                <span className="text-sm text-white/60">Total Knowledge Reuse</span>
                                                <span className="text-sm font-bold text-white">{details.access_count} times</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="bg-white/5 border border-white/5 rounded-3xl p-6">
                                        <h3 className="text-xs font-bold text-white/30 uppercase tracking-widest mb-4">Known Page Segments</h3>
                                        <div className="space-y-2">
                                            {details.known_pages.map((page, i) => (
                                                <div key={i} className="flex items-center gap-3 px-3 py-2 rounded-xl bg-white/5 text-xs text-white/70 border border-white/5">
                                                    <Globe className="w-3 h-3 text-indigo-400" />
                                                    {page}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                {/* Right Column: Best Navigation Path */}
                                <div className="lg:col-span-2 space-y-6">
                                    <div className="bg-gradient-to-b from-indigo-500/10 to-transparent border border-indigo-500/20 rounded-3xl p-6">
                                        <div className="flex items-center justify-between mb-6">
                                            <div className="flex items-center gap-3">
                                                <Zap className="w-5 h-5 text-amber-400 fill-amber-400/20" />
                                                <h3 className="text-sm font-bold text-white">Reconstructed Best Path</h3>
                                            </div>
                                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-white/40 border border-white/10 uppercase tracking-widest">
                                                Optimized Sequence
                                            </span>
                                        </div>
                                        
                                        <div className="space-y-4 relative">
                                            {/* Connector line */}
                                            <div className="absolute left-6 top-6 bottom-6 w-0.5 bg-indigo-500/20" />

                                            {details.best_path && details.best_path.length > 0 ? (
                                                details.best_path.map((step, i) => {
                                                    const Icon = getActionIcon(step.type);
                                                    return (
                                                        <div key={i} className="relative pl-12">
                                                            <div className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-[#0a0a0c] border-2 border-indigo-500 z-10" />
                                                            <div className="bg-white/5 border border-white/5 rounded-2xl p-4 flex items-center justify-between group hover:border-indigo-500/30 transition-colors">
                                                                <div className="flex items-center gap-4">
                                                                    <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center">
                                                                        <Icon className="w-5 h-5 text-indigo-400" />
                                                                    </div>
                                                                    <div>
                                                                        <div className="text-xs text-white/40 uppercase tracking-wider mb-1">Step {i + 1}: {step.type}</div>
                                                                        <div className="text-sm text-white font-medium">{step.label || step.selector}</div>
                                                                    </div>
                                                                </div>
                                                                {step.value && (
                                                                    <div className="px-3 py-1 rounded-lg bg-black/40 border border-white/5 text-[10px] text-white/40 font-mono">
                                                                        "{step.value}"
                                                                    </div>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            ) : (
                                                <div className="text-center py-20 text-white/20 italic text-sm">
                                                    Path reconstruction pending more success data...
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    
                                    {/* Common Actions / UI Elements */}
                                    <div className="bg-white/5 border border-white/5 rounded-3xl p-6">
                                        <h3 className="text-xs font-bold text-white/30 uppercase tracking-widest mb-6">Pinned UI Anchors</h3>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            {details.common_actions.map((action, i) => (
                                                <div key={i} className="p-4 rounded-2xl bg-white/5 border border-white/5">
                                                    <div className="flex items-center justify-between mb-2">
                                                        <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-tighter">{action.node_type}</span>
                                                        <span className="text-[10px] text-emerald-400">{(action.success_rate * 100).toFixed(0)}% success</span>
                                                    </div>
                                                    <div className="text-xs text-white font-mono truncate bg-black/40 p-2 rounded-lg border border-white/5 mb-1">
                                                        {action.data?.selector || action.label}
                                                    </div>
                                                    <div className="text-[10px] text-white/20">{action.access_count} interactions detected</div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </motion.div>
                )}
            </div>
        </AppLayout>
    );
}

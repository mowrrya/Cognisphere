'use client';
import { motion } from 'framer-motion';
import AppLayout from '@/components/layout/AppLayout';
import { mockReport } from '@/lib/mock-data';
import {
    FileText, Download, CheckCircle2, AlertTriangle,
    Globe, Building2, Calendar, Hash, MapPin, Users,
    DollarSign, Factory, Shield
} from 'lucide-react';

const detailIcons: Record<string, React.ElementType> = {
    'Company Name': Building2,
    'Registration Number': Hash,
    'Registration Date': Calendar,
    'Registered Address': MapPin,
    'Company Type': Factory,
    'Industry': Factory,
    'Director': Users,
    'Annual Revenue': DollarSign,
    'Employee Count': Users,
    'GST Status': Shield,
};

function ScoreRing({ score, label, color, size = 100 }: { score: number; label: string; color: string; size?: number }) {
    const r = (size - 12) / 2;
    const c = 2 * Math.PI * r;
    const offset = c - (score / 100) * c;

    return (
        <div className="flex flex-col items-center">
            <svg width={size} height={size} className="-rotate-90">
                <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-tertiary)" strokeWidth="8" />
                <motion.circle
                    cx={size / 2} cy={size / 2} r={r}
                    fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
                    strokeDasharray={c}
                    initial={{ strokeDashoffset: c }}
                    animate={{ strokeDashoffset: offset }}
                    transition={{ duration: 1.5, ease: 'easeOut' }}
                />
            </svg>
            <div className="text-center -mt-16">
                <div className="text-2xl font-bold" style={{ color }}>{score}%</div>
                <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{label}</div>
            </div>
        </div>
    );
}

export default function ReportsPage() {
    const report = mockReport;

    const handleExport = () => {
        window.print();
    };

    return (
        <AppLayout title="Reports">
            <div className="max-w-5xl mx-auto">
                {/* Header */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center justify-between mb-6"
                >
                    <div>
                        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>Vendor Verification Report</h2>
                        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Generated from workflow execution</p>
                    </div>
                    <button
                        onClick={handleExport}
                        className="gradient-bg text-white px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 hover:opacity-90 transition"
                    >
                        <Download className="w-4 h-4" /> Export PDF
                    </button>
                </motion.div>

                {/* Scores */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6"
                >
                    <div className="rounded-2xl p-6 border flex flex-col items-center" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
                        <ScoreRing score={report.complianceScore} label="Compliance" color="#22c55e" />
                    </div>
                    <div className="rounded-2xl p-6 border flex flex-col items-center" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
                        <ScoreRing score={100 - report.riskScore} label="Safety" color="#6366f1" />
                    </div>
                    <div className="rounded-2xl p-6 border flex flex-col items-center justify-center" style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}>
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-3"
                            style={{ background: report.registrationStatus === 'verified' ? '#22c55e20' : '#f59e0b20' }}>
                            {report.registrationStatus === 'verified' ? (
                                <CheckCircle2 className="w-7 h-7 text-green-500" />
                            ) : (
                                <AlertTriangle className="w-7 h-7 text-yellow-500" />
                            )}
                        </div>
                        <div className="text-lg font-bold capitalize" style={{ color: report.registrationStatus === 'verified' ? '#22c55e' : '#f59e0b' }}>
                            {report.registrationStatus}
                        </div>
                        <div className="text-xs mt-1" style={{ color: 'var(--text-tertiary)' }}>Registration Status</div>
                    </div>
                </motion.div>

                {/* Vendor Overview */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.2 }}
                    className="rounded-2xl p-5 border mb-6"
                    style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                >
                    <div className="flex items-center gap-2 mb-4">
                        <Building2 className="w-4 h-4" style={{ color: 'var(--text-tertiary)' }} />
                        <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Vendor Overview</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="rounded-xl p-4 flex items-center gap-3" style={{ background: 'var(--bg-tertiary)' }}>
                            <Building2 className="w-5 h-5" style={{ color: '#6366f1' }} />
                            <div>
                                <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>Vendor Name</div>
                                <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{report.vendorName}</div>
                            </div>
                        </div>
                        <div className="rounded-xl p-4 flex items-center gap-3" style={{ background: 'var(--bg-tertiary)' }}>
                            <Globe className="w-5 h-5" style={{ color: '#06b6d4' }} />
                            <div>
                                <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>Website</div>
                                <div className="text-sm font-semibold" style={{ color: '#6366f1' }}>{report.website}</div>
                            </div>
                        </div>
                    </div>
                </motion.div>

                {/* Details Grid */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.3 }}
                    className="rounded-2xl p-5 border"
                    style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                >
                    <div className="flex items-center gap-2 mb-4">
                        <FileText className="w-4 h-4" style={{ color: 'var(--text-tertiary)' }} />
                        <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Extracted Details</h3>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {Object.entries(report.details).map(([key, value]) => {
                            const Icon = detailIcons[key as string] || FileText;
                            return (
                                <div key={key} className="flex items-center gap-3 p-3 rounded-xl" style={{ background: 'var(--bg-tertiary)' }}>
                                    <Icon className="w-4 h-4 flex-shrink-0" style={{ color: 'var(--text-tertiary)' }} />
                                    <div className="min-w-0">
                                        <div className="text-xs" style={{ color: 'var(--text-tertiary)' }}>{key}</div>
                                        <div className="text-sm font-medium truncate" style={{ color: 'var(--text-primary)' }}>{value as string}</div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </motion.div>

                {/* Unified Intelligence Section */}
                {report.unified_intelligence && (
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.4 }}
                        className="rounded-2xl p-5 border mt-6"
                        style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                    >
                        <div className="flex items-center gap-2 mb-4">
                            <Shield className="w-4 h-4" style={{ color: 'var(--text-tertiary)' }} />
                            <h3 className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>Unified Intelligence</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {report.unified_intelligence.news_summary && (
                                <div className="rounded-xl p-4 border border-indigo-500/10" style={{ background: 'var(--bg-tertiary)' }}>
                                    <div className="flex justify-between items-center mb-2">
                                        <div className="text-xs font-bold text-indigo-400 uppercase">Recent News & Mentions</div>
                                        <div className={`text-xs px-2 py-0.5 rounded-full font-bold uppercase ${report.unified_intelligence.sentiment === 'positive' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'}`}>
                                            {report.unified_intelligence.sentiment} Sentiment
                                        </div>
                                    </div>
                                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                                        {report.unified_intelligence.news_summary}
                                    </p>
                                    <div className="mt-3 flex gap-4">
                                        <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                                            <span className="font-bold text-green-500">{report.unified_intelligence.p_count}</span> Positive Signals
                                        </div>
                                        <div className="text-[10px]" style={{ color: 'var(--text-tertiary)' }}>
                                            <span className="font-bold text-red-500">{report.unified_intelligence.n_count}</span> Negative Signals
                                        </div>
                                    </div>
                                </div>
                            )}
                            {report.unified_intelligence.linkedin_snippet && (
                                <div className="rounded-xl p-4 border border-blue-500/10" style={{ background: 'var(--bg-tertiary)' }}>
                                    <div className="text-xs font-bold text-blue-400 uppercase mb-2">LinkedIn Professional Profile</div>
                                    <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                                        {report.unified_intelligence.linkedin_snippet}
                                    </p>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </div>
        </AppLayout>
    );
}

import React, { useMemo } from 'react';
import { Agent, LogEntry } from '@/lib/types';
import { Camera, BrainCircuit, MousePointer2, CheckCircle2, Circle, GitBranch, XCircle } from 'lucide-react';
import { motion } from 'framer-motion';

interface VisualTimelineProps {
    agents: Agent[];
    logs: LogEntry[];
}

export default function VisualTimeline({ agents, logs }: VisualTimelineProps) {
    // Process logs into a timeline sequence, looking for metadata
    const timelineEvents = useMemo(() => {
        const events: any[] = [];
        let currentGroup: any = null;

        logs.forEach((log, index) => {
            const stepType = log.metadata?.step_type;
            const branchId = log.metadata?.branch_id;
            const agentName = log.agent || 'System';

            if (stepType === 'speculate') {
                // Start of a speculative branch group
                if (!currentGroup || currentGroup.type !== 'speculative') {
                    currentGroup = {
                        id: `group-${index}`,
                        type: 'speculative',
                        branches: [],
                        completed: false
                    };
                    events.push(currentGroup);
                }
                currentGroup.branches.push({
                    id: branchId,
                    name: agentName,
                    status: 'running',
                    message: log.message
                });
            } else if (stepType === 'branch_win') {
                if (currentGroup && currentGroup.type === 'speculative') {
                    const branch = currentGroup.branches.find((b: any) => b.id === branchId);
                    if (branch) branch.status = 'success';
                    currentGroup.completed = true;
                }
                events.push({
                    id: `event-${index}`,
                    type: 'linear',
                    stepType: 'branch_win',
                    message: log.message,
                    agent: agentName,
                    status: 'success'
                });
            } else if (stepType === 'branch_fail') {
                if (currentGroup && currentGroup.type === 'speculative') {
                    const branch = currentGroup.branches.find((b: any) => b.id === branchId);
                    if (branch) branch.status = 'failed';
                }
            } else if (stepType) {
                // A normal visual step (screenshot, vision processing, coords, etc)
                events.push({
                    id: `event-${index}`,
                    type: 'linear',
                    stepType: stepType,
                    message: log.message,
                    agent: agentName,
                    status: log.level === 'error' ? 'failed' : 'success',
                    screenshot: log.metadata?.screenshot
                });
            } else {
                // Generic step, just show it minimally
                events.push({
                    id: `event-${index}`,
                    type: 'generic',
                    message: log.message,
                    agent: agentName,
                    status: log.level === 'error' ? 'failed' : 'success',
                    screenshot: log.metadata?.screenshot
                });
            }
        });

        return events;
    }, [logs]);

    const getIconForStep = (stepType: string, status: string) => {
        if (status === 'failed') return <XCircle className="w-5 h-5 text-red-500" />;
        switch (stepType) {
            case 'screenshot': return <Camera className="w-5 h-5 text-purple-500" />;
            case 'vision_processing': return <BrainCircuit className="w-5 h-5 text-blue-500" />;
            case 'coordinate_click': return <MousePointer2 className="w-5 h-5 text-indigo-500" />;
            case 'branch_win': return <CheckCircle2 className="w-5 h-5 text-green-500" />;
            default: return <Circle className="w-4 h-4 text-slate-400" />;
        }
    };

    if (timelineEvents.length === 0) {
        return (
            <div className="flex items-center justify-center p-8 border rounded-2xl" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-tertiary)' }}>
                <p className="text-xs text-slate-500">Awaiting visual interaction data...</p>
            </div>
        );
    }

    return (
        <div className="p-5 border rounded-2xl overflow-hidden" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-secondary)' }}>
            <div className="flex items-center gap-2 mb-6">
                <GitBranch className="w-5 h-5 text-indigo-500" />
                <h3 className="font-semibold text-sm">Visual Execution Timeline</h3>
            </div>

            <div className="relative border-l-2 ml-4 space-y-6" style={{ borderColor: 'var(--border-color)' }}>
                {timelineEvents.map((event, idx) => {

                    if (event.type === 'speculative') {
                        return (
                            <div key={event.id} className="relative pl-6">
                                <span className="absolute -left-[11px] top-1 w-5 h-5 rounded-full flex items-center justify-center bg-[#1e293b] ring-4 ring-[#0f172a]">
                                    <GitBranch className="w-3 h-3 text-orange-400" />
                                </span>
                                <div className="text-xs font-semibold mb-3 text-orange-400">Speculative Execution Fork</div>
                                <div className="grid gap-2 pl-2 border-l-2 border-dashed border-orange-500/30">
                                    {event.branches.map((b: any) => (
                                        <motion.div
                                            key={b.id}
                                            initial={{ opacity: 0, x: -10 }}
                                            animate={{ opacity: b.status === 'failed' ? 0.4 : 1, x: 0 }}
                                            className={`p-3 rounded-xl border text-xs flex items-center justify-between ${b.status === 'success' ? 'bg-green-500/10 border-green-500/30' : (b.status === 'failed' ? 'bg-slate-800/50 border-slate-700/50 grayscale' : 'bg-orange-500/5 border-orange-500/20')}`}
                                        >
                                            <div>
                                                <span className="font-semibold">{b.name}</span>
                                                <div className="text-slate-400 mt-1">{b.message}</div>
                                            </div>
                                            {b.status === 'success' && <CheckCircle2 className="w-4 h-4 text-green-500" />}
                                            {b.status === 'failed' && <XCircle className="w-4 h-4 text-slate-500" />}
                                            {b.status === 'running' && <div className="w-3 h-3 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />}
                                        </motion.div>
                                    ))}
                                </div>
                            </div>
                        );
                    }

                    // Linear or Generic event
                    return (
                        <motion.div
                            key={event.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="relative pl-6"
                        >
                            <span className="absolute -left-[13px] top-0.5 w-6 h-6 rounded-full flex items-center justify-center bg-[#1e293b] ring-4 ring-[#0f172a]">
                                {getIconForStep(event.stepType || 'generic', event.status)}
                            </span>
                            <div className="bg-[#1e293b] border border-slate-800 p-3 rounded-xl">
                                <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{event.message}</div>
                                <div className="text-[10px] mt-1 text-slate-500">{event.agent}</div>
                                {event.screenshot && (
                                    <div className="mt-3 rounded-lg overflow-hidden border border-slate-700">
                                        <img 
                                            src={`data:image/png;base64,${event.screenshot}`} 
                                            alt="Replay Screenshot"
                                            className="w-full h-auto"
                                        />
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    );
                })}
            </div>
        </div>
    );
}

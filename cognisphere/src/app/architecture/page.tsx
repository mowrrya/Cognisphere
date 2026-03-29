'use client';
import { useCallback } from 'react';
import {
    ReactFlow,
    Controls,
    Background,
    BackgroundVariant,
    Node,
    Edge,
    Handle,
    Position,
    NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { motion } from 'framer-motion';
import AppLayout from '@/components/layout/AppLayout';
import { useState } from 'react';

// Architecture diagram configs
type DiagramConfig = {
    title: string;
    description: string;
    nodes: Node[];
    edges: Edge[];
};

function ArchNode({ data }: NodeProps) {
    const color = (data.color as string) || '#6366f1';
    return (
        <div
            className="rounded-xl px-5 py-3 border-2 min-w-[160px] text-center"
            style={{ background: 'var(--bg-secondary)', borderColor: color, boxShadow: `0 4px 20px ${color}15` }}
        >
            <Handle type="target" position={Position.Top} className="!bg-transparent !border-0" />
            <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{data.label as string}</div>
            {!!data.sub && <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-tertiary)' }}>{data.sub as string}</div>}
            <Handle type="source" position={Position.Bottom} className="!bg-transparent !border-0" />
        </div>
    );
}

const nodeTypes = { arch: ArchNode };

const diagrams: DiagramConfig[] = [
    {
        title: 'System Architecture',
        description: 'End-to-end pipeline from user input to report generation.',
        nodes: [
            { id: '1', type: 'arch', position: { x: 250, y: 0 }, data: { label: 'User Interface', sub: 'Next.js + React', color: '#6366f1' } },
            { id: '2', type: 'arch', position: { x: 250, y: 80 }, data: { label: 'Backend API', sub: 'FastAPI', color: '#8b5cf6' } },
            { id: '3', type: 'arch', position: { x: 250, y: 160 }, data: { label: 'Orchestrator Engine', sub: 'Task planning', color: '#a855f7' } },
            { id: '4', type: 'arch', position: { x: 250, y: 240 }, data: { label: 'Agent Manager', sub: 'Lifecycle control', color: '#6366f1' } },
            { id: '5', type: 'arch', position: { x: 250, y: 320 }, data: { label: 'AI Agents', sub: 'Specialized tasks', color: '#22c55e' } },
            { id: '6', type: 'arch', position: { x: 250, y: 400 }, data: { label: 'TinyFish Layer', sub: 'Browser automation', color: '#06b6d4' } },
            { id: '7', type: 'arch', position: { x: 250, y: 480 }, data: { label: 'Live Websites', sub: 'Real web pages', color: '#f59e0b' } },
            { id: '8', type: 'arch', position: { x: 250, y: 560 }, data: { label: 'Data Processing', sub: 'Parse & validate', color: '#8b5cf6' } },
            { id: '9', type: 'arch', position: { x: 250, y: 640 }, data: { label: 'Report Generation', sub: 'Structured output', color: '#6366f1' } },
        ],
        edges: Array.from({ length: 8 }, (_, i) => ({
            id: `e${i + 1}-${i + 2}`,
            source: `${i + 1}`,
            target: `${i + 2}`,
            style: { stroke: '#6366f1', strokeWidth: 2 },
        })),
    },
    {
        title: 'Agent Architecture',
        description: 'Specialized agents with modular responsibilities.',
        nodes: [
            { id: '1', type: 'arch', position: { x: 250, y: 0 }, data: { label: 'Agent Manager', color: '#6366f1' } },
            { id: '2', type: 'arch', position: { x: 50, y: 120 }, data: { label: 'Search Agent', color: '#22c55e' } },
            { id: '3', type: 'arch', position: { x: 220, y: 120 }, data: { label: 'Extraction Agent', color: '#8b5cf6' } },
            { id: '4', type: 'arch', position: { x: 390, y: 120 }, data: { label: 'Verification Agent', color: '#f59e0b' } },
            { id: '5', type: 'arch', position: { x: 130, y: 240 }, data: { label: 'Negotiation Agent', color: '#06b6d4' } },
            { id: '6', type: 'arch', position: { x: 340, y: 240 }, data: { label: 'Report Agent', color: '#a855f7' } },
        ],
        edges: [
            { id: 'e1-2', source: '1', target: '2', style: { stroke: '#22c55e', strokeWidth: 2 } },
            { id: 'e1-3', source: '1', target: '3', style: { stroke: '#8b5cf6', strokeWidth: 2 } },
            { id: 'e1-4', source: '1', target: '4', style: { stroke: '#f59e0b', strokeWidth: 2 } },
            { id: 'e1-5', source: '1', target: '5', style: { stroke: '#06b6d4', strokeWidth: 2 } },
            { id: 'e1-6', source: '1', target: '6', style: { stroke: '#a855f7', strokeWidth: 2 } },
        ],
    },
    {
        title: 'TinyFish Execution Pipeline',
        description: 'Browser automation pipeline for web interactions.',
        nodes: [
            { id: '1', type: 'arch', position: { x: 250, y: 0 }, data: { label: 'Agent Request', color: '#6366f1' } },
            { id: '2', type: 'arch', position: { x: 250, y: 80 }, data: { label: 'Session Manager', color: '#8b5cf6' } },
            { id: '3', type: 'arch', position: { x: 100, y: 180 }, data: { label: 'URL Navigation', color: '#22c55e' } },
            { id: '4', type: 'arch', position: { x: 400, y: 180 }, data: { label: 'Visual Detection', color: '#06b6d4' } },
            { id: '5', type: 'arch', position: { x: 250, y: 280 }, data: { label: 'Action Executor', sub: 'Click / Fill / Navigate', color: '#f59e0b' } },
            { id: '6', type: 'arch', position: { x: 250, y: 360 }, data: { label: 'Data Extractor', color: '#a855f7' } },
            { id: '7', type: 'arch', position: { x: 250, y: 440 }, data: { label: 'Result Handler', color: '#6366f1' } },
        ],
        edges: [
            { id: 'e1-2', source: '1', target: '2', style: { stroke: '#6366f1', strokeWidth: 2 } },
            { id: 'e2-3', source: '2', target: '3', style: { stroke: '#22c55e', strokeWidth: 2 } },
            { id: 'e2-4', source: '2', target: '4', style: { stroke: '#06b6d4', strokeWidth: 2 } },
            { id: 'e3-5', source: '3', target: '5', style: { stroke: '#f59e0b', strokeWidth: 2 } },
            { id: 'e4-5', source: '4', target: '5', style: { stroke: '#f59e0b', strokeWidth: 2 } },
            { id: 'e5-6', source: '5', target: '6', style: { stroke: '#a855f7', strokeWidth: 2 } },
            { id: 'e6-7', source: '6', target: '7', style: { stroke: '#6366f1', strokeWidth: 2 } },
        ],
    },
    {
        title: 'Memory Graph',
        description: 'Self-learning knowledge graph for agent execution optimization.',
        nodes: [
            { id: '1', type: 'arch', position: { x: 250, y: 0 }, data: { label: 'Website Node', sub: 'abc-pvt-ltd.com', color: '#6366f1' } },
            { id: '2', type: 'arch', position: { x: 100, y: 120 }, data: { label: 'Page: Home', color: '#22c55e' } },
            { id: '3', type: 'arch', position: { x: 400, y: 120 }, data: { label: 'Page: About', color: '#22c55e' } },
            { id: '4', type: 'arch', position: { x: 50, y: 240 }, data: { label: 'UI: Nav Menu', color: '#f59e0b' } },
            { id: '5', type: 'arch', position: { x: 250, y: 240 }, data: { label: 'Action: Click About', color: '#8b5cf6' } },
            { id: '6', type: 'arch', position: { x: 450, y: 240 }, data: { label: 'UI: Info Section', color: '#f59e0b' } },
            { id: '7', type: 'arch', position: { x: 250, y: 360 }, data: { label: 'Outcome: Data Found', color: '#06b6d4' } },
        ],
        edges: [
            { id: 'e1-2', source: '1', target: '2', style: { stroke: '#22c55e', strokeWidth: 2 } },
            { id: 'e1-3', source: '1', target: '3', style: { stroke: '#22c55e', strokeWidth: 2 } },
            { id: 'e2-4', source: '2', target: '4', style: { stroke: '#f59e0b', strokeWidth: 2 } },
            { id: 'e2-5', source: '2', target: '5', style: { stroke: '#8b5cf6', strokeWidth: 2 } },
            { id: 'e3-6', source: '3', target: '6', style: { stroke: '#f59e0b', strokeWidth: 2 } },
            { id: 'e5-7', source: '5', target: '7', style: { stroke: '#06b6d4', strokeWidth: 2 } },
            { id: 'e6-7', source: '6', target: '7', style: { stroke: '#06b6d4', strokeWidth: 2 } },
        ],
    },
    {
        title: 'AI Decision Engine',
        description: 'Goal parsing and task planning pipeline.',
        nodes: [
            { id: '1', type: 'arch', position: { x: 250, y: 0 }, data: { label: 'User Goal', sub: 'Natural language', color: '#6366f1' } },
            { id: '2', type: 'arch', position: { x: 250, y: 80 }, data: { label: 'Goal Parser', sub: 'NLP processing', color: '#8b5cf6' } },
            { id: '3', type: 'arch', position: { x: 250, y: 160 }, data: { label: 'Task Planner', sub: 'DAG generation', color: '#a855f7' } },
            { id: '4', type: 'arch', position: { x: 250, y: 240 }, data: { label: 'Decision Engine', sub: 'Agent selection', color: '#22c55e' } },
            { id: '5', type: 'arch', position: { x: 250, y: 320 }, data: { label: 'Execution Plan', sub: 'Ordered tasks', color: '#06b6d4' } },
        ],
        edges: Array.from({ length: 4 }, (_, i) => ({
            id: `e${i + 1}-${i + 2}`,
            source: `${i + 1}`,
            target: `${i + 2}`,
            style: { stroke: '#6366f1', strokeWidth: 2 },
            animated: true,
        })),
    },
];

export default function ArchitecturePage() {
    const [selected, setSelected] = useState(0);
    const diagram = diagrams[selected];

    return (
        <AppLayout title="Architecture Explorer">
            <div className="max-w-7xl mx-auto">
                {/* Tabs */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex gap-2 mb-6 flex-wrap"
                >
                    {diagrams.map((d, i) => (
                        <button
                            key={d.title}
                            onClick={() => setSelected(i)}
                            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${i === selected ? 'text-white shadow-lg shadow-primary-500/25' : ''
                                }`}
                            style={{
                                background: i === selected ? 'linear-gradient(135deg, #6366f1, #8b5cf6)' : 'var(--bg-secondary)',
                                color: i === selected ? '#fff' : 'var(--text-secondary)',
                                border: i === selected ? 'none' : '1px solid var(--border-color)',
                            }}
                        >
                            {d.title}
                        </button>
                    ))}
                </motion.div>

                {/* Description */}
                <motion.p
                    key={diagram.title}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-sm mb-4"
                    style={{ color: 'var(--text-secondary)' }}
                >
                    {diagram.description}
                </motion.p>

                {/* Diagram */}
                <motion.div
                    key={`diagram-${selected}`}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="rounded-2xl border overflow-hidden"
                    style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)', height: '60vh' }}
                >
                    <ReactFlow
                        nodes={diagram.nodes}
                        edges={diagram.edges}
                        nodeTypes={nodeTypes}
                        fitView
                        fitViewOptions={{ padding: 0.3 }}
                        className="!bg-transparent"
                    >
                        <Controls className="!bg-[var(--bg-secondary)] !border !rounded-xl !shadow-lg" />
                        <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
                    </ReactFlow>
                </motion.div>
            </div>
        </AppLayout>
    );
}

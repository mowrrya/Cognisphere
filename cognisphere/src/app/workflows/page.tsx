'use client';
import { useState, useEffect, useRef, useCallback } from 'react';
import {
    ReactFlow,
    Controls,
    Background,
    BackgroundVariant,
    Node,
    Edge,
    NodeProps,
    Handle,
    Position,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { motion } from 'framer-motion';
import AppLayout from '@/components/layout/AppLayout';
import { Search, FileCode, Shield, BarChart3, Target, Zap, Loader2 } from 'lucide-react';
import { WS_URL } from '@/lib/mock-data';
import { WsMessage, WsAgentUpdate } from '@/lib/types';

const statusColors: Record<string, string> = {
    completed: '#22c55e',
    running: '#6366f1',
    pending: '#f59e0b',
    failed: '#ef4444',
    idle: '#94a3b8',
};

const icons: Record<string, React.ElementType> = {
    goal: Target,
    search: Search,
    extraction: FileCode,
    verification: Shield,
    report: BarChart3,
    speculative: Zap,
};

function CustomNode({ data }: NodeProps) {
    const Icon = icons[data.type as string] || Target;
    const color = statusColors[data.status as string] || '#94a3b8';

    return (
        <div
            className="rounded-2xl px-5 py-3 border-2 min-w-[180px] text-center transition-all duration-500"
            style={{
                background: 'var(--bg-secondary)',
                borderColor: color,
                boxShadow: data.status === 'running' ? `0 0 20px ${color}40` : undefined,
            }}
        >
            <Handle type="target" position={Position.Top} className="!bg-transparent !border-0" />
            <div className="flex items-center gap-2 justify-center">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${color}20` }}>
                    <Icon className="w-4 h-4" style={{ color }} />
                </div>
                <div className="text-left">
                    <div className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{data.label as string}</div>
                    <div className="flex items-center gap-1">
                        <div className="text-[10px] capitalize" style={{ color }}>{data.status as string}</div>
                        {data.status === 'running' && <Loader2 className="w-2.5 h-2.5 animate-spin" style={{ color }} />}
                    </div>
                </div>
            </div>
            <Handle type="source" position={Position.Bottom} className="!bg-transparent !border-0" />
        </div>
    );
}

const nodeTypes = { custom: CustomNode };

const initialNodes: Node[] = [
    { id: 'goal', type: 'custom', position: { x: 250, y: 0 }, data: { label: 'User Goal', type: 'goal', status: 'idle' } },
    { id: 'search', type: 'custom', position: { x: 250, y: 100 }, data: { label: 'Search Agent', type: 'search', status: 'idle' } },
    { id: 'extraction', type: 'custom', position: { x: 250, y: 220 }, data: { label: 'Extraction Agent', type: 'extraction', status: 'idle' } },
    { id: 'verification', type: 'custom', position: { x: 250, y: 340 }, data: { label: 'Verification Agent', type: 'verification', status: 'idle' } },
    { id: 'report', type: 'custom', position: { x: 250, y: 460 }, data: { label: 'Report Agent', type: 'report', status: 'idle' } },
];

const initialEdges: Edge[] = [
    { id: 'e1', source: 'goal', target: 'search', animated: false, style: { stroke: 'var(--border-color)', strokeWidth: 2 } },
    { id: 'e2', source: 'search', target: 'extraction', animated: false, style: { stroke: 'var(--border-color)', strokeWidth: 2 } },
    { id: 'e3', source: 'extraction', target: 'verification', animated: false, style: { stroke: 'var(--border-color)', strokeWidth: 2 } },
    { id: 'e4', source: 'verification', target: 'report', animated: false, style: { stroke: 'var(--border-color)', strokeWidth: 2 } },
];

export default function WorkflowsPage() {
    const [nodes, setNodes] = useState<Node[]>(initialNodes);
    const [edges, setEdges] = useState<Edge[]>(initialEdges);
    const wsRef = useRef<WebSocket | null>(null);

    const connectWs = useCallback(() => {
        const ws = new WebSocket(WS_URL);
        wsRef.current = ws;

        ws.onopen = () => {
            console.log('WS Connected for Workflow DAG');
            ws.send(JSON.stringify({ type: 'subscribe_all' }));
        };

        ws.onmessage = (event) => {
            try {
                const msg: WsMessage = JSON.parse(event.data);
                if (msg.type === 'agent_update') {
                    const update = msg as WsAgentUpdate;
                    
                    setNodes((prevNodes) =>
                        prevNodes.map((node) => {
                            // Match by node id or agent type
                            if (node.id === update.agent_type || node.id === update.agent_id) {
                                return {
                                    ...node,
                                    data: {
                                        ...node.data,
                                        status: update.status,
                                    },
                                };
                            }
                            return node;
                        })
                    );

                    // If goal is running, set goal node to completed
                    if (update.status === 'running') {
                        setNodes(prev => prev.map(n => n.id === 'goal' ? {...n, data: {...n.data, status: 'completed'}} : n));
                    }

                    // Animate edges
                    setEdges(prevEdges => prevEdges.map(edge => {
                        const targetNode = nodes.find(n => n.id === edge.target);
                        if (edge.target === update.agent_type && update.status === 'running') {
                            return { ...edge, animated: true, style: { ...edge.style, stroke: '#6366f1' } };
                        }
                        if (edge.target === update.agent_type && update.status === 'completed') {
                            return { ...edge, animated: false, style: { ...edge.style, stroke: '#22c55e' } };
                        }
                        return edge;
                    }));
                }
            } catch (err) {
                console.error('WS Parse Error', err);
            }
        };

        ws.onclose = () => {
             console.log('WS Disconnected');
             // Auto-reconnect
             setTimeout(connectWs, 3000);
        };
    }, [nodes]);

    useEffect(() => {
        connectWs();
        return () => wsRef.current?.close();
    }, []);

    return (
        <AppLayout title="Live Workflow Engine">
            <div className="max-w-7xl mx-auto">
                <motion.div
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="rounded-3xl border overflow-hidden shadow-2xl relative"
                    style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)', height: '75vh' }}
                >
                    <div className="absolute top-6 left-6 z-10 flex items-center gap-3">
                        <div className="px-4 py-2 rounded-2xl border bg-[var(--bg-tertiary)]/80 backdrop-blur-md" style={{ borderColor: 'var(--border-color)' }}>
                            <div className="flex items-center gap-2">
                                <div className="w-2 h-2 rounded-full bg-green-500 animate-glow" />
                                <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-secondary)]">Live DAG Stream</span>
                            </div>
                        </div>
                    </div>

                    <div className="absolute top-6 right-6 z-10 flex gap-2">
                        {Object.entries(statusColors).map(([status, color]) => (
                            <div key={status} className="px-3 py-1.5 rounded-xl border bg-[var(--bg-tertiary)]/50 backdrop-blur-sm flex items-center gap-2" 
                                 style={{ borderColor: 'var(--border-color)' }}>
                                <div className="w-2 h-2 rounded-full" style={{ background: color }} />
                                <span className="text-[9px] font-semibold uppercase opacity-70 tracking-tighter" style={{ color: 'var(--text-primary)' }}>{status}</span>
                            </div>
                        ))}
                    </div>

                    <ReactFlow
                        nodes={nodes}
                        edges={edges}
                        nodeTypes={nodeTypes}
                        fitView
                        fitViewOptions={{ padding: 0.2 }}
                        className="!bg-transparent"
                    >
                        <Controls
                            className="!bg-[var(--bg-secondary)] !border !rounded-xl !shadow-lg"
                            style={{ borderColor: 'var(--border-color)' } as React.CSSProperties}
                        />
                        <Background variant={BackgroundVariant.Dots} gap={20} size={1} opacity={0.2} />
                    </ReactFlow>
                </motion.div>

                {/* Engine Feedback */}
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-6 p-6 rounded-3xl border flex items-center justify-between"
                    style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                >
                    <div className="flex items-center gap-4">
                        <div className="w-12 h-12 rounded-2xl bg-primary-500/10 flex items-center justify-center">
                            <Zap className="w-6 h-6 text-primary-500" />
                        </div>
                        <div>
                            <h3 className="font-bold text-sm">Real-Time Orchestration</h3>
                            <p className="text-[10px] text-[var(--text-tertiary)] max-w-sm mt-1">
                                The DAG above reflects the live state of the Agent Manager. As agents are spawned and tasks completed, 
                                the graph updates in real-time using secure WebSockets.
                            </p>
                        </div>
                    </div>
                    <div className="flex gap-4">
                        <div className="text-right">
                            <div className="text-[10px] font-bold text-[var(--text-tertiary)] uppercase uppercase">Protocol</div>
                            <div className="text-xs font-mono font-bold text-green-500">WSS/JSON</div>
                        </div>
                        <div className="text-right">
                            <div className="text-[10px] font-bold text-[var(--text-tertiary)] uppercase">Latency</div>
                            <div className="text-xs font-mono font-bold text-primary-400">&lt;10ms</div>
                        </div>
                    </div>
                </motion.div>
            </div>
        </AppLayout>
    );
}

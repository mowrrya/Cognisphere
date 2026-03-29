'use client';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    X, ChevronLeft, ChevronRight, Play, Pause, 
    Clock, Monitor, Info, Activity
} from 'lucide-react';

interface ActionRecord {
    timestamp: string;
    action: string;
    details?: any;
    screenshot?: string;
}

interface ReplayModalProps {
    isOpen: boolean;
    onClose: () => void;
    actions: ActionRecord[];
    workflowGoal: string;
}

export default function ReplayModal({ isOpen, onClose, actions, workflowGoal }: ReplayModalProps) {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isPlaying, setIsPlaying] = useState(false);

    useEffect(() => {
        let interval: NodeJS.Timeout;
        if (isPlaying && currentIndex < actions.length - 1) {
            interval = setInterval(() => {
                setCurrentIndex(prev => prev + 1);
            }, 2000);
        } else if (currentIndex === actions.length - 1) {
            setIsPlaying(false);
        }
        return () => clearInterval(interval);
    }, [isPlaying, currentIndex, actions.length]);

    if (!isOpen) return null;

    const currentAction = actions[currentIndex];

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="absolute inset-0 bg-black/80 backdrop-blur-md"
                />
                
                <motion.div 
                    initial={{ scale: 0.9, opacity: 0, y: 20 }}
                    animate={{ scale: 1, opacity: 1, y: 0 }}
                    exit={{ scale: 0.9, opacity: 0, y: 20 }}
                    className="relative w-full max-w-5xl h-[85vh] rounded-3xl overflow-hidden border flex flex-col shadow-2xl"
                    style={{ background: 'var(--bg-primary)', borderColor: 'var(--border-color)' }}
                >
                    {/* Header */}
                    <div className="p-4 border-b flex items-center justify-between" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-secondary)' }}>
                        <div className="flex items-center gap-4">
                            <div className="p-2 rounded-xl bg-indigo-500/20 text-indigo-500">
                                <Activity className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-bold truncate max-w-[400px]" style={{ color: 'var(--text-primary)' }}>
                                    Replay: {workflowGoal}
                                </h3>
                                <div className="text-[10px] uppercase tracking-widest font-bold" style={{ color: 'var(--text-tertiary)' }}>
                                    Step {currentIndex + 1} of {actions.length}
                                </div>
                            </div>
                        </div>
                        <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full transition text-[var(--text-secondary)]">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {/* Main Content: Screenshot & Details */}
                    <div className="flex-1 flex overflow-hidden">
                        {/* Sidebar: Step List */}
                        <div className="w-72 border-r overflow-y-auto p-4 space-y-2 hidden md:block" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-secondary)' }}>
                            <h4 className="text-[10px] font-bold uppercase tracking-widest mb-4" style={{ color: 'var(--text-tertiary)' }}>Action Timeline</h4>
                            {actions.map((action, i) => (
                                <button
                                    key={i}
                                    onClick={() => { setCurrentIndex(i); setIsPlaying(false); }}
                                    className={`w-full text-left p-3 rounded-xl transition border flex gap-3 items-start group ${
                                        i === currentIndex 
                                            ? 'bg-indigo-500/10 border-indigo-500/30' 
                                            : 'hover:bg-white/5 border-transparent'
                                    }`}
                                >
                                    <div className={`mt-1 w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                                        i === currentIndex ? 'bg-indigo-500' : 'bg-gray-600'
                                    }`} />
                                    <div className="min-w-0">
                                        <div className={`text-[11px] font-bold truncate ${
                                            i === currentIndex ? 'text-indigo-400' : 'text-[var(--text-secondary)]'
                                        }`}>
                                            {action.action}
                                        </div>
                                        <div className="text-[9px] mt-0.5 opacity-50" style={{ color: 'var(--text-tertiary)' }}>
                                            {new Date(action.timestamp).toLocaleTimeString()}
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>

                        {/* Screenshot Viewer */}
                        <div className="flex-1 bg-black relative flex items-center justify-center overflow-auto p-4">
                            {currentAction?.screenshot ? (
                                <img 
                                    src={`data:image/png;base64,${currentAction.screenshot}`}
                                    alt={`Step ${currentIndex + 1}`}
                                    className="max-w-full max-h-full object-contain rounded-lg shadow-2xl"
                                />
                            ) : (
                                <div className="flex flex-col items-center gap-4 text-gray-500">
                                    <Monitor className="w-12 h-12 opacity-20" />
                                    <span className="text-xs">No screenshot available for this step</span>
                                </div>
                            )}

                            {/* Action Overlay */}
                            <div className="absolute top-8 left-8 right-8 pointer-events-none">
                                <motion.div 
                                    key={currentIndex}
                                    initial={{ x: -20, opacity: 0 }}
                                    animate={{ x: 0, opacity: 1 }}
                                    className="inline-flex items-center gap-3 px-4 py-2 rounded-full backdrop-blur-xl bg-black/60 border border-white/10 text-white shadow-2xl"
                                >
                                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                                    <span className="text-sm font-medium tracking-tight">{currentAction?.action}</span>
                                </motion.div>
                            </div>
                        </div>
                    </div>

                    {/* Timeline & Controls */}
                    <div className="p-6 border-t" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-secondary)' }}>
                        <div className="flex items-center gap-6">
                            <div className="flex items-center gap-2">
                                <button 
                                    onClick={() => { setCurrentIndex(Math.max(0, currentIndex - 1)); setIsPlaying(false); }}
                                    disabled={currentIndex === 0}
                                    className="p-3 rounded-full hover:bg-white/5 disabled:opacity-30 transition"
                                >
                                    <ChevronLeft className="w-6 h-6" />
                                </button>
                                <button 
                                    onClick={() => setIsPlaying(!isPlaying)}
                                    className="w-14 h-14 rounded-full bg-indigo-500 flex items-center justify-center shadow-lg hover:bg-indigo-600 transition hover:scale-105 active:scale-95 text-white"
                                >
                                    {isPlaying ? <Pause className="w-6 h-6" fill="white" /> : <Play className="w-6 h-6" fill="white" className="ml-1" />}
                                </button>
                                <button 
                                    onClick={() => { setCurrentIndex(Math.min(actions.length - 1, currentIndex + 1)); setIsPlaying(false); }}
                                    disabled={currentIndex === actions.length - 1}
                                    className="p-3 rounded-full hover:bg-white/5 disabled:opacity-30 transition"
                                >
                                    <ChevronRight className="w-6 h-6" />
                                </button>
                            </div>

                            {/* Progress Scrubber */}
                            <div className="flex-1 flex flex-col gap-2">
                                <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--text-tertiary)' }}>
                                    <span>Progress</span>
                                    <span>{Math.round(((currentIndex + 1) / actions.length) * 100)}%</span>
                                </div>
                                <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden relative border border-white/5">
                                    <motion.div 
                                        className="absolute top-0 left-0 bottom-0 bg-indigo-500 shadow-[0_0_15px_rgba(99,102,241,0.5)]"
                                        initial={false}
                                        animate={{ width: `${((currentIndex + 1) / actions.length) * 100}%` }}
                                        transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                                    />
                                </div>
                            </div>

                            {/* Info Box */}
                            <div className="hidden lg:flex items-center gap-4 px-4 py-2 rounded-2xl bg-white/5 border border-white/5">
                                <div className="flex items-center gap-2">
                                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                                    <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                        {currentAction ? new Date(currentAction.timestamp).toLocaleTimeString() : '--:--'}
                                    </span>
                                </div>
                                <div className="w-px h-4 bg-white/10" />
                                <div className="flex items-center gap-2">
                                    <Info className="w-3.5 h-3.5 text-indigo-400" />
                                    <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                                        Browser Trace
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
}

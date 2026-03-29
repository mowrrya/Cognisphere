'use client';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, Clock, Globe } from 'lucide-react';
import { Evidence } from '@/lib/types';

interface EvidenceModalProps {
  isOpen: boolean;
  onClose: () => void;
  evidence: Evidence;
  label: string;
}

export default function EvidenceModal({ isOpen, onClose, evidence, label }: EvidenceModalProps) {
  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        />

        {/* Modal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.9, y: 20 }}
          className="relative w-full max-w-5xl rounded-3xl overflow-hidden border shadow-2xl flex flex-col md:flex-row h-[80vh]"
          style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
        >
          {/* Visual Evidence Area */}
          <div className="flex-1 bg-black/20 relative overflow-hidden flex items-center justify-center group">
            {evidence.screenshot ? (
              <div className="relative">
                <img 
                  src={`data:image/png;base64,${evidence.screenshot}`} 
                  alt="Web Evidence" 
                  className="max-w-full max-h-full object-contain"
                />
                {/* Bounding Box Highlight */}
                {evidence.box && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.5 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3, type: 'spring' }}
                    style={{
                      position: 'absolute',
                      left: `${evidence.box.x}px`,
                      top: `${evidence.box.y}px`,
                      width: `${evidence.box.w}px`,
                      height: `${evidence.box.h}px`,
                      border: '2px solid #ef4444',
                      background: 'rgba(239, 68, 68, 0.1)',
                      boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.4)',
                      zIndex: 10
                    }}
                  />
                )}
              </div>
            ) : (
              <div className="text-white/40 flex flex-col items-center">
                <Globe className="w-12 h-12 mb-2 opacity-20" />
                <span>Screenshot not available</span>
              </div>
            )}
          </div>

          {/* Metadata Sidebar */}
          <div className="w-full md:w-80 p-6 flex flex-col border-l" style={{ borderColor: 'var(--border-color)' }}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>Evidence Proof</h2>
              <button 
                onClick={onClose}
                className="p-2 rounded-xl hover:bg-[var(--bg-tertiary)] transition-colors"
                style={{ color: 'var(--text-secondary)' }}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-6 flex-1 overflow-y-auto pr-2">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: 'var(--text-tertiary)' }}>Data Point</label>
                <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{label}</div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: 'var(--text-tertiary)' }}>Source URL</label>
                <a 
                  href={evidence.url} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-xs text-indigo-500 hover:underline flex items-center gap-1 break-all"
                >
                  <Globe className="w-3 h-3" /> {evidence.url} <ExternalLink className="w-2 h-2" />
                </a>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: 'var(--text-tertiary)' }}>Verification Time</label>
                <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <Clock className="w-3 h-3" /> {new Date(evidence.timestamp).toLocaleString()}
                </div>
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider block mb-2" style={{ color: 'var(--text-tertiary)' }}>Agent ID</label>
                <div className="text-[10px] font-mono px-2 py-1 rounded bg-[var(--bg-tertiary)] border inline-block" style={{ borderColor: 'var(--border-color)', color: 'var(--text-tertiary)' }}>
                  {label.toLowerCase().replace(/\s+/g, '_')}_validator_01
                </div>
              </div>
            </div>

            <button
               onClick={onClose}
               className="mt-6 w-full py-3 rounded-2xl font-bold text-sm bg-indigo-500 text-white hover:bg-indigo-600 transition shadow-lg shadow-indigo-500/20"
            >
              Done Reviewing
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

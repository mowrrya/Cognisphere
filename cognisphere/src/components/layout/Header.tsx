'use client';
import { useTheme } from '@/components/ThemeProvider';
import { Sun, Moon, Bell, Search } from 'lucide-react';
import { motion } from 'framer-motion';

export default function Header({ title }: { title?: string }) {
    const { theme, toggleTheme } = useTheme();

    return (
        <header
            className="h-16 flex items-center justify-between px-6 border-b sticky top-0 z-30"
            style={{
                background: 'var(--bg-secondary)',
                borderColor: 'var(--border-color)',
                backdropFilter: 'blur(12px)',
            }}
        >
            <div className="flex items-center gap-4">
                {title && (
                    <h1 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {title}
                    </h1>
                )}
            </div>
            <div className="flex items-center gap-3">
                {/* Search */}
                <div
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm"
                    style={{
                        background: 'var(--bg-tertiary)',
                        color: 'var(--text-tertiary)',
                    }}
                >
                    <Search className="w-4 h-4" />
                    <span className="hidden md:inline">Search...</span>
                    <kbd className="hidden md:inline text-xs px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-secondary)' }}>
                        ⌘K
                    </kbd>
                </div>

                {/* Notifications */}
                <button
                    className="p-2 rounded-xl transition-colors hover:bg-[var(--bg-tertiary)]"
                    style={{ color: 'var(--text-secondary)' }}
                >
                    <Bell className="w-5 h-5" />
                </button>

                {/* Theme Toggle */}
                <motion.button
                    whileTap={{ scale: 0.9 }}
                    onClick={toggleTheme}
                    className="p-2 rounded-xl transition-colors hover:bg-[var(--bg-tertiary)]"
                    style={{ color: 'var(--text-secondary)' }}
                >
                    {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
                </motion.button>

                {/* User Avatar */}
                <div className="w-8 h-8 rounded-full gradient-bg flex items-center justify-center text-white text-sm font-medium">
                    U
                </div>
            </div>
        </header>
    );
}

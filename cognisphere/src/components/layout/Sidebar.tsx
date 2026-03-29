'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import {
    LayoutDashboard,
    Bot,
    GitBranch,
    FileText,
    Cpu,
    BookOpen,
    Home,
    ChevronLeft,
    ChevronRight,
    Zap,
    History,
    Brain,
    BarChart3,
} from 'lucide-react';
import { useState } from 'react';

const navItems = [
    { href: '/', label: 'Home', icon: Home },
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/agents', label: 'Agent Monitor', icon: Bot },
    { href: '/workflows', label: 'Workflows', icon: GitBranch },
    { href: '/analytics', label: 'Analytics', icon: BarChart3 },
    { href: '/reports', label: 'Reports', icon: FileText },
    { href: '/history', label: 'History', icon: History },
    { href: '/knowledge', label: 'Knowledge Base', icon: Brain },
    { href: '/architecture', label: 'Architecture', icon: Cpu },
    { href: '/docs', label: 'Documentation', icon: BookOpen },
];

export default function Sidebar() {
    const pathname = usePathname();
    const [collapsed, setCollapsed] = useState(false);

    return (
        <motion.aside
            initial={false}
            animate={{ width: collapsed ? 72 : 256 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            className="fixed left-0 top-0 h-screen z-40 flex flex-col border-r"
            style={{
                background: 'var(--bg-secondary)',
                borderColor: 'var(--border-color)',
            }}
        >
            {/* Logo */}
            <div className="flex items-center gap-3 px-4 h-16 border-b" style={{ borderColor: 'var(--border-color)' }}>
                <div className="w-8 h-8 rounded-lg gradient-bg flex items-center justify-center flex-shrink-0">
                    <Zap className="w-4 h-4 text-white" />
                </div>
                {!collapsed && (
                    <motion.span
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="font-bold text-lg tracking-tight"
                        style={{ color: 'var(--text-primary)' }}
                    >
                        Cognisphere
                    </motion.span>
                )}
            </div>

            {/* Nav */}
            <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group relative ${isActive ? '' : 'hover:bg-[var(--bg-tertiary)]'
                                }`}
                            style={{
                                color: isActive ? '#fff' : 'var(--text-secondary)',
                                background: isActive ? 'linear-gradient(135deg, #6366f1, #8b5cf6)' : undefined,
                            }}
                        >
                            <item.icon className={`w-5 h-5 flex-shrink-0 ${isActive ? 'text-white' : ''}`} />
                            {!collapsed && (
                                <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                                    {item.label}
                                </motion.span>
                            )}
                            {isActive && (
                                <motion.div
                                    layoutId="activeNav"
                                    className="absolute inset-0 rounded-xl gradient-bg -z-10"
                                    transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                                />
                            )}
                        </Link>
                    );
                })}
            </nav>

            {/* Collapse Toggle */}
            <button
                onClick={() => setCollapsed(!collapsed)}
                className="flex items-center justify-center h-12 border-t transition-colors hover:bg-[var(--bg-tertiary)]"
                style={{ borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
            >
                {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
        </motion.aside>
    );
}

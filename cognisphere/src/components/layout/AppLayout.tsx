'use client';
import { useState } from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

export default function AppLayout({ children, title }: { children: React.ReactNode; title?: string }) {
    return (
        <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
            <Sidebar />
            <div className="ml-[256px] transition-all duration-200">
                <Header title={title} />
                <main className="p-6">{children}</main>
            </div>
        </div>
    );
}

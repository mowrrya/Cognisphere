'use client';
import { motion, Variants } from 'framer-motion';
import Link from 'next/link';
import {
  Zap, Bot, GitBranch, Shield, Brain, BarChart3,
  ArrowRight, Globe, Eye, Layers, Sparkles,
  ChevronRight, Play, CheckCircle2
} from 'lucide-react';
import { useTheme } from '@/components/ThemeProvider';
import { Sun, Moon } from 'lucide-react';

const fadeUp: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.1, duration: 0.6, ease: 'easeOut' },
  }),
};

const features = [
  { icon: Bot, title: 'Multi-Agent System', desc: 'Specialized AI agents work together to complete complex web tasks autonomously.' },
  { icon: Globe, title: 'Real Website Navigation', desc: 'Agents navigate live websites using TinyFish Web Agent for authentic interactions.' },
  { icon: GitBranch, title: 'DAG Workflows', desc: 'Visual directed acyclic graph workflows with real-time execution monitoring.' },
  { icon: Eye, title: 'Visual Navigation', desc: 'Vision-based UI element detection for intelligent visual page navigation.' },
  { icon: Brain, title: 'Memory Graph', desc: 'Self-learning memory graph enables agents to reuse knowledge across executions.' },
  { icon: Shield, title: 'Speculative Execution', desc: 'Parallel path exploration for uncertain UI navigation scenarios.' },
  { icon: BarChart3, title: 'Analytics & Reports', desc: 'Comprehensive execution analytics with structured report generation.' },
  { icon: Layers, title: 'Fault Tolerant', desc: 'Built-in retry logic, agent fallback, and graceful workflow recovery.' },
];

const workflowSteps = [
  { label: 'User Goal', sub: 'Verify vendor: ABC Pvt Ltd', color: '#6366f1' },
  { label: 'Search Vendor', sub: 'Search Agent navigates web', color: '#8b5cf6' },
  { label: 'Extract Data', sub: 'Extraction Agent scrapes site', color: '#a855f7' },
  { label: 'Verify Registration', sub: 'Verification Agent validates', color: '#22c55e' },
  { label: 'Generate Report', sub: 'Report Agent compiles results', color: '#06b6d4' },
];

const archSteps = [
  'User Interface', 'Backend API', 'Orchestrator Engine', 'Agent Manager',
  'Specialized AI Agents', 'TinyFish Web Agent', 'Live Websites',
  'Data Processing', 'Report Generation'
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg-primary)' }}>
      {/* Fixed Nav */}
      <nav className="fixed top-0 w-full z-50 border-b" style={{
        background: 'var(--glass-bg)',
        borderColor: 'var(--border-color)',
        backdropFilter: 'blur(16px)',
      }}>
        <div className="max-w-7xl mx-auto flex items-center justify-between h-16 px-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg gradient-bg flex items-center justify-center">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Cognisphere
            </span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            {['Features', 'Architecture', 'Workflow', 'Docs'].map(item => (
              <a key={item} href={`#${item.toLowerCase()}`}
                className="text-sm font-medium transition-colors hover:text-[#6366f1]"
                style={{ color: 'var(--text-secondary)' }}
              >
                {item}
              </a>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <motion.button whileTap={{ scale: 0.9 }} onClick={toggleTheme}
              className="p-2 rounded-xl transition-colors hover:bg-[var(--bg-tertiary)]"
              style={{ color: 'var(--text-secondary)' }}
            >
              {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </motion.button>
            <Link href="/dashboard"
              className="gradient-bg text-white px-4 py-2 rounded-xl text-sm font-medium flex items-center gap-2 hover:opacity-90 transition"
            >
              Launch App <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6 relative overflow-hidden">
        {/* Gradient Orbs */}
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-primary-500/20 rounded-full blur-3xl" />
        <div className="absolute top-40 right-1/4 w-80 h-80 bg-purple-500/20 rounded-full blur-3xl" />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium mb-6 border"
            style={{ background: 'var(--bg-tertiary)', borderColor: 'var(--border-color)', color: 'var(--text-secondary)' }}
          >
            <Sparkles className="w-4 h-4 text-primary-400" />
            Autonomous Web Agents Powered by AI
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.1 }}
            className="text-5xl md:text-7xl font-bold tracking-tight mb-6 leading-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            Your Autonomous{' '}
            <span className="gradient-text">Web Workforce</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="text-lg md:text-xl max-w-2xl mx-auto mb-10"
            style={{ color: 'var(--text-secondary)' }}
          >
            Deploy AI agents that navigate real websites, extract data, verify information,
            and complete complex multi-step tasks — all from a single natural language command.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.3 }}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            <Link href="/dashboard"
              className="gradient-bg text-white px-8 py-3.5 rounded-2xl text-base font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition shadow-lg shadow-primary-500/25"
            >
              <Play className="w-5 h-5" /> Get Started
            </Link>
            <Link href="/docs"
              className="px-8 py-3.5 rounded-2xl text-base font-semibold flex items-center justify-center gap-2 border transition hover:bg-[var(--bg-tertiary)]"
              style={{ borderColor: 'var(--border-color)', color: 'var(--text-primary)' }}
            >
              Read Documentation <ChevronRight className="w-5 h-5" />
            </Link>
          </motion.div>

          {/* Hero Visual */}
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="mt-16 rounded-2xl p-1"
            style={{
              background: 'linear-gradient(135deg, rgba(99,102,241,0.3), rgba(139,92,246,0.3), rgba(168,85,247,0.3))',
            }}
          >
            <div className="rounded-2xl p-6 md:p-8" style={{ background: 'var(--bg-secondary)' }}>
              <div className="flex items-center gap-2 mb-4 pb-4 border-b" style={{ borderColor: 'var(--border-color)' }}>
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-yellow-400" />
                <div className="w-3 h-3 rounded-full bg-green-400" />
                <span className="ml-3 text-xs" style={{ color: 'var(--text-tertiary)' }}>cognisphere — dashboard</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Goal Input */}
                <div className="md:col-span-2 rounded-xl p-4 border" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-tertiary)' }}>
                  <div className="text-xs font-medium mb-2" style={{ color: 'var(--text-tertiary)' }}>GOAL</div>
                  <div className="text-sm font-medium mb-3" style={{ color: 'var(--text-primary)' }}>Verify vendor: ABC Pvt Ltd</div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-secondary)' }}>
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: '65%' }}
                      transition={{ duration: 2, delay: 1 }}
                      className="h-full rounded-full gradient-bg"
                    />
                  </div>
                  <div className="text-xs mt-2" style={{ color: 'var(--text-tertiary)' }}>65% complete — Extraction in progress</div>
                </div>
                {/* Agent Stack */}
                <div className="rounded-xl p-4 border" style={{ borderColor: 'var(--border-color)', background: 'var(--bg-tertiary)' }}>
                  <div className="text-xs font-medium mb-3" style={{ color: 'var(--text-tertiary)' }}>ACTIVE AGENTS</div>
                  {['Search', 'Extraction', 'Verification'].map((a, i) => (
                    <div key={a} className="flex items-center gap-2 py-1.5">
                      <div className={`status-dot ${i === 0 ? 'completed' : i === 1 ? 'running' : 'pending'}`} />
                      <span className="text-xs" style={{ color: 'var(--text-secondary)' }}>{a} Agent</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-6">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true }}
            className="text-center mb-14"
          >
            <motion.h2 variants={fadeUp} custom={0} className="text-3xl md:text-4xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
              Built for <span className="gradient-text">Autonomous Intelligence</span>
            </motion.h2>
            <motion.p variants={fadeUp} custom={1} className="text-base max-w-2xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
              A complete platform for deploying, monitoring, and managing AI agents that perform real web tasks.
            </motion.p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={i}
                whileHover={{ y: -4 }}
                className="rounded-2xl p-5 border transition-all duration-300 hover:border-primary-400/50 group"
                style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
              >
                <div className="w-10 h-10 rounded-xl gradient-bg flex items-center justify-center mb-4 group-hover:shadow-lg group-hover:shadow-primary-500/25 transition">
                  <f.icon className="w-5 h-5 text-white" />
                </div>
                <h3 className="font-semibold mb-1.5 text-sm" style={{ color: 'var(--text-primary)' }}>{f.title}</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{f.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Architecture Section */}
      <section id="architecture" className="py-20 px-6" style={{ background: 'var(--bg-secondary)' }}>
        <div className="max-w-4xl mx-auto">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} className="text-center mb-14">
            <motion.h2 variants={fadeUp} custom={0} className="text-3xl md:text-4xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
              System <span className="gradient-text">Architecture</span>
            </motion.h2>
            <motion.p variants={fadeUp} custom={1} className="text-base max-w-2xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
              A robust pipeline from user intent to real-world web execution.
            </motion.p>
          </motion.div>

          <div className="flex flex-col items-center">
            {archSteps.map((step, i) => (
              <motion.div
                key={step}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={i}
                className="flex flex-col items-center"
              >
                <div className="rounded-xl px-8 py-3 border text-sm font-medium"
                  style={{
                    background: i === 0 || i === archSteps.length - 1 ? 'linear-gradient(135deg, #6366f1, #8b5cf6)' : 'var(--bg-tertiary)',
                    borderColor: i === 0 || i === archSteps.length - 1 ? 'transparent' : 'var(--border-color)',
                    color: i === 0 || i === archSteps.length - 1 ? '#fff' : 'var(--text-primary)',
                  }}
                >
                  {step}
                </div>
                {i < archSteps.length - 1 && (
                  <div className="w-0.5 h-6 my-1" style={{ background: 'var(--border-color)' }} />
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Workflow Section */}
      <section id="workflow" className="py-20 px-6">
        <div className="max-w-4xl mx-auto">
          <motion.div initial="hidden" whileInView="visible" viewport={{ once: true }} className="text-center mb-14">
            <motion.h2 variants={fadeUp} custom={0} className="text-3xl md:text-4xl font-bold mb-4" style={{ color: 'var(--text-primary)' }}>
              Autonomous <span className="gradient-text">Workflow</span>
            </motion.h2>
            <motion.p variants={fadeUp} custom={1} className="text-base max-w-2xl mx-auto" style={{ color: 'var(--text-secondary)' }}>
              From a single natural language goal to a complete multi-step autonomous execution.
            </motion.p>
          </motion.div>

          <div className="flex flex-col items-center gap-2">
            {workflowSteps.map((step, i) => (
              <motion.div
                key={step.label}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                custom={i}
                className="flex flex-col items-center"
              >
                <div className="rounded-2xl p-4 border w-full max-w-md flex items-center gap-4"
                  style={{ background: 'var(--bg-secondary)', borderColor: 'var(--border-color)' }}
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: `${step.color}20` }}
                  >
                    <CheckCircle2 className="w-5 h-5" style={{ color: step.color }} />
                  </div>
                  <div>
                    <div className="font-semibold text-sm" style={{ color: 'var(--text-primary)' }}>{step.label}</div>
                    <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>{step.sub}</div>
                  </div>
                </div>
                {i < workflowSteps.length - 1 && (
                  <div className="w-0.5 h-4 my-1" style={{ background: step.color, opacity: 0.4 }} />
                )}
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-6 relative overflow-hidden">
        <div className="absolute inset-0 gradient-bg opacity-5" />
        <div className="max-w-3xl mx-auto text-center relative z-10">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-3xl md:text-5xl font-bold mb-6"
            style={{ color: 'var(--text-primary)' }}
          >
            Ready to deploy your{' '}
            <span className="gradient-text">autonomous workforce</span>?
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-base mb-10"
            style={{ color: 'var(--text-secondary)' }}
          >
            Start automating complex web tasks with AI agents today.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
          >
            <Link href="/dashboard"
              className="gradient-bg text-white px-10 py-4 rounded-2xl text-base font-semibold inline-flex items-center gap-2 hover:opacity-90 transition shadow-lg shadow-primary-500/25"
            >
              Launch Cognisphere <ArrowRight className="w-5 h-5" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 px-6 border-t" style={{ borderColor: 'var(--border-color)' }}>
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded-md gradient-bg flex items-center justify-center">
              <Zap className="w-3 h-3 text-white" />
            </div>
            <span className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>Cognisphere</span>
          </div>
          <p className="text-xs" style={{ color: 'var(--text-tertiary)' }}>
            © 2024 Cognisphere. Autonomous Web Workforce Platform.
          </p>
        </div>
      </footer>
    </div>
  );
}

import { useNavigate } from 'react-router-dom';
import { ArrowRight, Github, Zap, Shield, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';

const features = [
  {
    icon: <Github size={24} />,
    title: 'Any GitHub Repo',
    desc: 'Paste any public GitHub URL and we clone, chunk, and index it automatically.',
  },
  {
    icon: <MessageSquare size={24} />,
    title: 'Natural Language Q&A',
    desc: 'Ask questions in plain English. Get answers with source citations from the actual code.',
  },
  {
    icon: <Zap size={24} />,
    title: 'Streaming Responses',
    desc: 'Token-by-token streaming powered by Claude Haiku for a ChatGPT-like experience.',
  },
  {
    icon: <Shield size={24} />,
    title: 'Auto Bug Finder',
    desc: 'One-click AI agent scans your codebase for bugs, vulnerabilities, and code smells.',
  },
];

const techStack = [
  { category: 'Backend', tech: 'NestJS + TypeScript' },
  { category: 'Database', tech: 'PostgreSQL + pgvector' },
  { category: 'Cache', tech: 'Redis' },
  { category: 'Embeddings', tech: 'OpenAI text-embedding-3-small' },
  { category: 'LLM', tech: 'Anthropic Claude Haiku' },
  { category: 'Frontend', tech: 'React + TailwindCSS' },
  { category: 'Auth', tech: 'JWT (access + refresh)' },
  { category: 'Deploy', tech: 'Docker + AWS ECS' },
];

export default function LandingPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 text-white">
      {/* Nav */}
      <nav className="flex items-center justify-between px-8 py-5 max-w-6xl mx-auto">
        <div className="flex items-center gap-2">
          <span className="text-2xl">🧠</span>
          <span className="text-xl font-bold">CodeMind</span>
        </div>
        <div className="flex gap-3">
          <Button variant="ghost" onClick={() => navigate('/login')}>
            Sign In
          </Button>
          <Button onClick={() => navigate('/register')}>
            Get Started <ArrowRight size={16} />
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="text-center px-8 py-24 max-w-4xl mx-auto">
        <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-4 py-1.5 rounded-full text-sm font-medium mb-6">
          <Zap size={14} />
          RAG-powered AI codebase assistant
        </div>
        <h1 className="text-5xl font-bold mb-6 leading-tight">
          Chat with any
          <span className="text-primary"> GitHub repository</span>
        </h1>
        <p className="text-xl text-slate-400 mb-10 max-w-2xl mx-auto">
          Paste a GitHub URL. We index the entire codebase using vector embeddings. Then ask
          anything — get streamed, source-cited answers powered by Claude AI.
        </p>
        <div className="flex gap-4 justify-center">
          <Button size="lg" onClick={() => navigate('/register')}>
            Start for free <ArrowRight size={18} />
          </Button>
          <Button size="lg" variant="outline" onClick={() => navigate('/login')}>
            Sign In
          </Button>
        </div>

        {/* Demo prompt preview */}
        <div className="mt-16 bg-slate-800/50 border border-slate-700 rounded-2xl p-6 text-left max-w-2xl mx-auto">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-red-500" />
            <div className="w-3 h-3 rounded-full bg-yellow-500" />
            <div className="w-3 h-3 rounded-full bg-green-500" />
            <span className="text-xs text-slate-500 ml-2">Chat — facebook/react</span>
          </div>
          <div className="space-y-4 text-sm">
            <div className="flex gap-3">
              <span className="text-slate-400">You:</span>
              <span>How does React handle fiber reconciliation?</span>
            </div>
            <div className="flex gap-3">
              <span className="text-primary">AI:</span>
              <div>
                <p className="text-slate-300">
                  React Fiber uses a work loop in{' '}
                  <code className="bg-slate-700 px-1 rounded">ReactFiberWorkLoop.js</code> to
                  process units of work. The reconciler builds a{' '}
                  <strong>work-in-progress tree</strong>...
                </p>
                <div className="flex gap-2 mt-2">
                  <span className="text-xs bg-slate-700 px-2 py-0.5 rounded text-slate-400">
                    packages/react-reconciler/src/ReactFiberWorkLoop.js:142
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="px-8 py-20 max-w-6xl mx-auto">
        <h2 className="text-3xl font-bold text-center mb-12">Everything you need</h2>
        <div className="grid md:grid-cols-2 gap-6">
          {features.map(f => (
            <div key={f.title} className="bg-slate-800/50 border border-slate-700 rounded-xl p-6">
              <div className="text-primary mb-3">{f.icon}</div>
              <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
              <p className="text-slate-400 text-sm">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Tech Stack */}
      <section className="px-8 py-20 max-w-6xl mx-auto">
        <h2 className="text-3xl font-bold text-center mb-4">Production-grade tech stack</h2>
        <p className="text-slate-400 text-center mb-12">
          Every technology that matters in the 2026 AI job market
        </p>
        <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-4">
          {techStack.map(item => (
            <div key={item.category} className="bg-slate-800/30 border border-slate-700 rounded-lg p-4 text-center">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{item.category}</p>
              <p className="font-medium text-sm">{item.tech}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="text-center px-8 py-20">
        <h2 className="text-3xl font-bold mb-4">Ready to explore any codebase?</h2>
        <p className="text-slate-400 mb-8">Start for free. No credit card required.</p>
        <Button size="lg" onClick={() => navigate('/register')}>
          Get Started Free <ArrowRight size={18} />
        </Button>
      </section>

      <footer className="text-center py-8 text-slate-500 text-sm border-t border-slate-800">
        Built with NestJS, React, pgvector, and Claude AI &mdash; Portfolio Project 2026
      </footer>
    </div>
  );
}

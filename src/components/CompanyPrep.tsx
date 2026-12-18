import React, { useState } from 'react';
import { CompanyPrepModule } from '../types';
import {
  Building2,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Code2,
  BookOpen,
  Target
} from 'lucide-react';

interface CompanyPrepProps {
  onStartCompanyPractice: (company: string, category: string) => void;
}

export const CompanyPrep: React.FC<CompanyPrepProps> = ({ onStartCompanyPractice }) => {
  const companyModules: CompanyPrepModule[] = [
    {
      company: 'Google',
      tagline: 'Organize the world’s information • Focus on scale, clean system design, and algorithmic rigor.',
      keyValues: ['Googleyness & Leadership', 'Bias for Action', 'Deep System Design', 'Scalability (Millions of QPS)'],
      commonFocusAreas: ['Distributed Systems', 'System Design', 'DSA (Graphs & Dynamic Programming)', 'Concurrency & Memory Management'],
      sampleQuestions: [
        { question: 'Design a globally distributed key-value store with eventual consistency and low read latency.', category: 'System Design', difficulty: 'Hard' },
        { question: 'How do you optimize a garbage collection algorithm in a multi-threaded C++/Java runtime?', category: 'Java', difficulty: 'Hard' },
        { question: 'Explain how MapReduce handles node failures during parallel computation.', category: 'System Design', difficulty: 'Hard' }
      ]
    },
    {
      company: 'Amazon',
      tagline: 'Obsess over customers • Deep dive into Leadership Principles and practical architecture.',
      keyValues: ['Customer Obsession', 'Ownership', 'Invent & Simplify', 'Deep Dive'],
      commonFocusAreas: ['Leadership Principles (STAR Method)', 'Object-Oriented Design (OOD)', 'Microservices Architecture', 'SQL & Database Indexing'],
      sampleQuestions: [
        { question: 'Describe a situation where you had to make a high-stakes technical decision with limited data.', category: 'Behavioral', difficulty: 'Medium' },
        { question: 'Design Amazon’s shopping cart and inventory locking service handling flash sale traffic.', category: 'System Design', difficulty: 'Hard' },
        { question: 'Implement an LRU cache with O(1) get and put operations.', category: 'DSA', difficulty: 'Medium' }
      ]
    },
    {
      company: 'Microsoft',
      tagline: 'Empower every person and organization • Focus on clean code, patterns, and full stack API design.',
      keyValues: ['Growth Mindset', 'Diversity & Inclusion', 'One Microsoft', 'Customer First'],
      commonFocusAreas: ['Full Stack Web Architecture', 'React & TypeScript', 'Azure & Microservices', 'SQL & Database Query Tuning'],
      sampleQuestions: [
        { question: 'Explain how React Fiber handles priority-based async rendering and tree reconciliation.', category: 'React', difficulty: 'Medium' },
        { question: 'How do you structure microservices communication using gRPC vs REST APIs?', category: 'Node', difficulty: 'Medium' },
        { question: 'Design a Collaborative Real-time Document Editor (like Word Online).', category: 'System Design', difficulty: 'Hard' }
      ]
    },
    {
      company: 'Meta (Facebook)',
      tagline: 'Move fast and build social connection • Heavy emphasis on fast coding speed and frontend architecture.',
      keyValues: ['Move Fast', 'Focus on Impact', 'Be Bold', 'Be Open'],
      commonFocusAreas: ['Coding Speed (2 DSA questions in 45 mins)', 'Frontend System Design', 'GraphQL & Relay', 'Performance & Virtualization'],
      sampleQuestions: [
        { question: 'Design Facebook Newsfeed with infinite scrolling, image caching, and real-time WebSocket updates.', category: 'System Design', difficulty: 'Hard' },
        { question: 'Implement custom debounce and throttle utility functions in TypeScript with edge-case handling.', category: 'React', difficulty: 'Medium' }
      ]
    },
    {
      company: 'OpenAI',
      tagline: 'Build safe and beneficial artificial general intelligence • Deep focus on LLM RAG pipelines and AI infrastructure.',
      keyValues: ['Mission First', 'Audacious Thinking', 'High Velocity', 'Intense Craftsmanship'],
      commonFocusAreas: ['Vector Databases & Embeddings', 'RAG Retrieval Optimization', 'Python & PyTorch/FastAPI', 'High-Throughput Streaming APIs'],
      sampleQuestions: [
        { question: 'How do you minimize latency and token loss in streaming SSE responses from large generative models?', category: 'Node', difficulty: 'Hard' },
        { question: 'Design a distributed vector search index supporting billion-scale approximate nearest neighbor (ANN) search.', category: 'System Design', difficulty: 'Hard' }
      ]
    }
  ];

  const [selectedCompany, setSelectedCompany] = useState<CompanyPrepModule>(companyModules[0]);

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Banner */}
      <div className="p-6 rounded-3xl theme-hero text-white shadow-lg space-y-2">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-white/15 text-white border border-white/20">
            Company Guides
          </span>
          <span className="text-xs text-white/85">Targeted Rubrics</span>
        </div>
        <h2 className="text-2xl font-extrabold font-heading">
          Company-Wise Interview Preparation
        </h2>
        <p className="text-xs sm:text-sm text-white/90 max-w-2xl leading-relaxed">
          Master company-specific interview formats, cultural values, core focus areas, and curated technical questions for top tech firms.
        </p>
      </div>

      {/* Company Selector Buttons */}
      <div className="flex flex-wrap gap-3">
        {companyModules.map((comp) => (
          <button
            key={comp.company}
            onClick={() => setSelectedCompany(comp)}
            className={`px-4 py-3 rounded-2xl text-xs font-bold border transition-all flex items-center gap-2 ${
              selectedCompany.company === comp.company
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-indigo-300'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>{comp.company}</span>
          </button>
        ))}
      </div>

      {/* Company Detail Hub */}
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-100 dark:border-slate-800">
          <div className="space-y-1">
            <h3 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-3">
              <Building2 className="w-7 h-7 text-indigo-600" />
              {selectedCompany.company} Interview Track
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedCompany.tagline}
            </p>
          </div>

          <button
            onClick={() => onStartCompanyPractice(selectedCompany.company, 'System Design')}
            className="px-5 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md shadow-indigo-600/20 flex items-center gap-2 transition-all"
          >
            <Target className="w-4 h-4" />
            <span>Start {selectedCompany.company} Target Mock</span>
          </button>
        </div>

        {/* Values & Focus Areas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Core Principles & Cultural Rubrics
            </h4>
            <div className="flex flex-wrap gap-2">
              {selectedCompany.keyValues.map((val, idx) => (
                <span key={idx} className="px-3 py-1 rounded-xl bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 font-semibold text-xs border border-indigo-200 dark:border-indigo-800">
                  • {val}
                </span>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700 space-y-3">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
              <Code2 className="w-4 h-4 text-purple-600" />
              Primary Technical Focus Domains
            </h4>
            <div className="flex flex-wrap gap-2">
              {selectedCompany.commonFocusAreas.map((area, idx) => (
                <span key={idx} className="px-3 py-1 rounded-xl bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 font-semibold text-xs border border-purple-200 dark:border-purple-800">
                  • {area}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Curated Sample Questions */}
        <div className="space-y-4">
          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            Curated {selectedCompany.company} Interview Questions
          </h4>

          <div className="space-y-3">
            {selectedCompany.sampleQuestions.map((q, idx) => (
              <div key={idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/70 dark:border-slate-700 flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      {q.category}
                    </span>
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                      {q.difficulty}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {q.question}
                  </p>
                </div>

                <button
                  onClick={() => onStartCompanyPractice(selectedCompany.company, q.category)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shrink-0 flex items-center gap-1"
                >
                  <span>Practice</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

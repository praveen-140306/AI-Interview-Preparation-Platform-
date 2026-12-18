import React from 'react';
import { BookOpen, Code2, Cpu, Database, MessageSquare, ArrowRight, Layers } from 'lucide-react';

interface LearningResourcesProps {
  onPracticeTopic: (category: string) => void;
}

const TRACKS = [
  {
    title: 'System Design & Scalability',
    category: 'System Design',
    icon: Layers,
    level: 'Intermediate - Senior',
    topics: [
      'Load balancing, CDNs, and API Gateways',
      'Redis caching strategies & cache invalidation',
      'Database sharding, replication & CAP theorem',
      'Async queues, Kafka, and rate limiting',
    ],
  },
  {
    title: 'Data Structures & Algorithms',
    category: 'DSA',
    icon: Code2,
    level: 'All Levels',
    topics: [
      'Two pointers, sliding window & prefix sums',
      'Trees, BFS/DFS, and shortest path graphs',
      'Dynamic programming state transitions',
      'Time & space complexity trade-offs',
    ],
  },
  {
    title: 'Backend, SQL & Databases',
    category: 'SQL',
    icon: Database,
    level: 'Core Engineering',
    topics: [
      'B-Tree indexing, query plans & N+1 fixes',
      'ACID transactions and isolation levels',
      'REST API idempotency & authentication (JWT)',
      'Connection pooling & schema migrations',
    ],
  },
  {
    title: 'AI, LLMs & RAG Architecture',
    category: 'Python',
    icon: Cpu,
    level: 'Modern AI Stack',
    topics: [
      'Chunking overlap & metadata-filtered retrieval',
      'Semantic embeddings vs lexical keyword search',
      'Preventing LLM hallucinations with grounding',
      'Latency, token budgeting & retry resilience',
    ],
  },
  {
    title: 'Behavioral & HR Storytelling (STAR)',
    category: 'Behavioral',
    icon: MessageSquare,
    level: 'All Roles',
    topics: [
      'Situation, Task, Action, Result structure',
      'Handling production outages & root-cause analysis',
      'Cross-team disagreement & stakeholder alignment',
      'Ownership, mentorship & measurable impact',
    ],
  },
];

export const LearningResources: React.FC<LearningResourcesProps> = ({ onPracticeTopic }) => {
  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="p-6 rounded-3xl theme-hero text-white shadow-lg space-y-2">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-bold">
          <BookOpen className="w-3.5 h-3.5" />
          Learning Resources
        </span>
        <h2 className="text-2xl font-extrabold font-heading">
          Structured Interview Preparation Guides
        </h2>
        <p className="text-xs sm:text-sm text-white/90 max-w-2xl">
          Review high-yield concepts across technical and behavioral domains, then launch targeted AI practice questions in one click.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {TRACKS.map((track) => {
          const Icon = track.icon;
          return (
            <div
              key={track.title}
              className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-2xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 dark:text-white font-heading">
                        {track.title}
                      </h3>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{track.level}</span>
                    </div>
                  </div>
                </div>

                <ul className="space-y-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  {track.topics.map((topic) => (
                    <li key={topic} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-500 mt-1.5 shrink-0" />
                      <span>{topic}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onPracticeTopic(track.category)}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-teal-600 hover:text-white text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
              >
                <span>Practice {track.category} Questions</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
};

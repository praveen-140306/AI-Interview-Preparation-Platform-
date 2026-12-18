import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { InterviewSession } from '../types';
import {
  History,
  Trophy,
  ArrowRight,
  Search,
  Calendar,
  Layers
} from 'lucide-react';

interface HistoryPageProps {
  onSelectSession: (session: InterviewSession) => void;
  setActiveTab: (tab: string) => void;
}

export const HistoryPage: React.FC<HistoryPageProps> = ({ onSelectSession, setActiveTab }) => {
  const [sessions, setSessions] = useState<InterviewSession[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await api.getHistory();
        setSessions(res.sessions || []);
      } catch (err) {
        console.error('History fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchHistory();
  }, []);

  const filtered = sessions.filter(s =>
    s.sessionTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    (s.companyName && s.companyName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Banner */}
      <div className="p-6 rounded-3xl theme-hero text-white shadow-lg space-y-2">
        <h2 className="text-2xl font-extrabold flex items-center gap-2 font-heading">
          <History className="w-6 h-6" />
          Past Practice Sessions & Reports
        </h2>
        <p className="text-xs sm:text-sm text-white/90">
          Review past mock interviews, score breakdowns, and sample answers anytime.
        </p>
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-4 top-3.5" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search history by role, category, or company..."
          className="w-full text-xs p-3 pl-11 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
        />
      </div>

      {/* History Cards */}
      {isLoading ? (
        <div className="text-center py-12">
          <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate-500">Loading history records...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 space-y-3">
          <History className="w-10 h-10 text-slate-300 mx-auto" />
          <p className="text-xs font-semibold text-slate-500">No past interview sessions found matching filter.</p>
          <button
            onClick={() => setActiveTab('mock')}
            className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold text-xs"
          >
            Start First Session
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((session) => (
            <div
              key={session.id}
              onClick={() => onSelectSession(session)}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-500 dark:hover:border-indigo-500 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900 dark:text-white">
                    {session.sessionTitle}
                  </span>
                  <span className="px-2.5 py-0.5 text-[10px] font-bold rounded bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                    {session.category}
                  </span>
                  <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                    {session.difficulty}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-3">
                  <span>{session.companyName || 'Target Company'}</span>
                  <span>• {session.records?.length || session.totalQuestionsCount} Questions</span>
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {new Date(session.createdAt).toLocaleDateString()}
                  </span>
                </p>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-base font-black text-slate-900 dark:text-white">
                    {session.overallScore}%
                  </div>
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    Overall Score
                  </span>
                </div>
                <ArrowRight className="w-5 h-5 text-indigo-500" />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

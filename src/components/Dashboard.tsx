import React, { useEffect, useState } from 'react';
import { DashboardStats, InterviewSession } from '../types';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  Trophy,
  Target,
  Play,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  ShieldCheck,
  UserCheck,
  ChevronRight,
  UploadCloud,
  History,
  Clock,
  TrendingUp,
  AlertCircle
} from 'lucide-react';

interface DashboardProps {
  setActiveTab: (tab: string) => void;
  onSelectSession: (session: InterviewSession) => void;
  hasResume?: boolean;
  hasJd?: boolean;
}

export const Dashboard: React.FC<DashboardProps> = ({
  setActiveTab,
  onSelectSession,
  hasResume = false,
  hasJd = false,
}) => {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    let active = true;
    const fetchDashboard = async () => {
      setErrorMsg('');
      try {
        const data = await api.getDashboard();
        if (active) setStats(data);
      } catch (err: any) {
        if (active) setErrorMsg(err.message || 'Failed to load dashboard analytics.');
      } finally {
        if (active) setIsLoading(false);
      }
    };
    fetchDashboard();
    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[420px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-11 h-11 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            Loading your preparation metrics...
          </p>
        </div>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 max-w-2xl mx-auto text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
        <h3 className="text-base font-bold text-slate-900 dark:text-white">Could not load dashboard</h3>
        <p className="text-sm text-slate-600 dark:text-slate-400">{errorMsg}</p>
      </div>
    );
  }

  const avgScore = stats?.averageScore ?? 0;
  const completedCount = stats?.totalInterviews ?? 0;
  const totalQuestionsAnswered = stats?.totalQuestionsAnswered ?? 0;
  const prepProgress = stats?.preparationProgress ?? 0;
  const atsScore = stats?.atsScore;
  const resumeReady = stats?.hasResume ?? hasResume;
  const jdReady = stats?.hasJobDescription ?? hasJd;
  const recentSessions = stats?.recentSessions ?? [];
  const strongTopics = stats?.strongTopics ?? [];
  const weakTopics = stats?.weakTopics ?? [];
  const recommendedQuestions = stats?.recommendedQuestions ?? [];

  const nextAction = !resumeReady || !jdReady
    ? { label: 'Upload Resume & Job Role', tab: 'upload', hint: 'Required for personalized RAG questions and ATS scoring.' }
    : atsScore === null || atsScore === undefined
    ? { label: 'Run Resume ATS Check', tab: 'ats', hint: 'Compare your uploaded resume against your target job description.' }
    : completedCount === 0
    ? { label: 'Generate & Start First Mock Interview', tab: 'generate', hint: 'Practice with context-grounded technical and behavioral questions.' }
    : { label: 'Continue Mock Interview Practice', tab: 'generate', hint: 'Target your lowest-scoring areas for measurable improvement.' };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Personalized Welcome Banner */}
      <div className="relative overflow-hidden rounded-3xl theme-hero text-white shadow-lg p-6 sm:p-8">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
                {user?.targetRole ? ` • ${user.targetRole}` : ''}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight font-heading">
              Interview Preparation Overview
            </h1>

            <p className="text-sm text-white/90 max-w-2xl leading-relaxed">
              <strong>Recommended Next Step:</strong> {nextAction.hint}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className="px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm border border-white/25 flex items-center gap-2 transition-all"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{resumeReady ? 'Manage Docs' : 'Upload Resume'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab(nextAction.tab)}
              className="px-5 py-3 rounded-2xl bg-white text-slate-900 hover:bg-slate-100 font-extrabold text-sm shadow-md flex items-center gap-2 transition-all"
            >
              <Play className="w-4 h-4 fill-current text-teal-600" />
              <span>{nextAction.label}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Real Database Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Average Score</span>
            <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <Trophy className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-slate-900 dark:text-white font-heading">
              {completedCount > 0 ? avgScore : '—'}
            </span>
            {completedCount > 0 && <span className="text-xs font-semibold text-slate-400">/ 100</span>}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {completedCount > 0 ? `Across ${completedCount} completed session(s)` : 'Complete a session to score'}
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Questions Answered</span>
            <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white font-heading">
              {totalQuestionsAnswered}
            </span>
            <span className="text-xs font-semibold text-slate-400">evaluated</span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {completedCount} completed sessions
          </p>
        </div>

        <div
          onClick={() => setActiveTab('ats')}
          className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-400 shadow-xs space-y-2.5 cursor-pointer transition-colors"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">ATS Resume Score</span>
            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-slate-900 dark:text-white font-heading">
              {atsScore !== null && atsScore !== undefined ? `${atsScore}%` : '—'}
            </span>
          </div>
          <p className="text-xs text-teal-700 dark:text-teal-300 font-semibold flex items-center gap-1">
            {atsScore !== null && atsScore !== undefined ? 'View ATS breakdown' : 'Run ATS scan'}
            <ArrowRight className="w-3.5 h-3.5" />
          </p>
        </div>

        <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Prep Progress</span>
            <div className="p-2 rounded-xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-slate-900 dark:text-white font-heading">
              {prepProgress}%
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div
              className="bg-teal-600 h-full rounded-full transition-all duration-700"
              style={{ width: `${prepProgress}%` }}
            />
          </div>
        </div>
      </div>

      {/* Strongest / Weakest Skills & Recent Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Skills Breakdown from Real Evaluations */}
        <section className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white font-heading">
            Skill Performance Breakdown
          </h2>

          {strongTopics.length === 0 && weakTopics.length === 0 ? (
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No evaluated answers yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Your strongest and weakest categories will appear here once you complete your first mock interview questions.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('generate')}
                className="px-4 py-2 rounded-xl theme-accent-btn text-white text-xs font-bold inline-flex items-center gap-1.5 mt-1"
              >
                <span>Start Practice</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  Strongest Areas
                </p>
                {strongTopics.length === 0 ? (
                  <p className="text-xs text-slate-500">Keep practicing to build strong areas (70%+).</p>
                ) : (
                  strongTopics.map((t) => (
                    <div
                      key={t.name}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-xs"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">{t.name}</span>
                      <span className="font-extrabold text-emerald-700 dark:text-emerald-300">{t.score}%</span>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
                  Focus Areas
                </p>
                {weakTopics.length === 0 ? (
                  <p className="text-xs text-slate-500">No weak categories detected yet.</p>
                ) : (
                  weakTopics.map((t) => (
                    <div
                      key={t.name}
                      className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-xs"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">{t.name}</span>
                      <span className="font-extrabold text-amber-700 dark:text-amber-300">{t.score}%</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {recommendedQuestions.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Recommended Practice Questions
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {recommendedQuestions.slice(0, 3).map((q, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 mt-0.5 shrink-0" />
                    <span>{q}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Recent Interview Sessions */}
        <section className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white font-heading flex items-center gap-2">
              <History className="w-4 h-4 text-teal-600 dark:text-teal-400" />
              Recent Sessions
            </h2>
            {recentSessions.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('history')}
                className="text-xs font-bold text-teal-700 dark:text-teal-300 hover:underline"
              >
                View all
              </button>
            )}
          </div>

          {recentSessions.length === 0 ? (
            <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                No completed interviews yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Generate tailored questions from your resume and complete a mock interview to see session reports here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentSessions.map((session) => (
                <button
                  key={session.id}
                  type="button"
                  onClick={() => onSelectSession(session)}
                  className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 px-3 rounded-xl transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {session.sessionTitle}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3 h-3" />
                      <span>
                        {session.category} • {session.difficulty} • {new Date(session.createdAt).toLocaleDateString()}
                      </span>
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 shrink-0">
                    {session.overallScore ?? '—'}%
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Quick Launch Feature Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <button
          type="button"
          onClick={() => setActiveTab('personal')}
          className="text-left p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500/60 shadow-xs hover:shadow-md transition-all group space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-2xl bg-teal-50 dark:bg-teal-500/15 text-teal-600 dark:text-teal-400">
              <UserCheck className="w-5 h-5" />
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-teal-600 group-hover:translate-x-1 transition-all" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white font-heading">My Story Bank</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Practice behavioral and project deep-dive questions grounded in your real experience.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('generate')}
          className="text-left p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-sky-500/60 shadow-xs hover:shadow-md transition-all group space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-2xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-sky-600 group-hover:translate-x-1 transition-all" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white font-heading">Practice Questions</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Generate RAG-grounded questions tailored to your resume and job description.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('resources')}
          className="text-left p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-amber-500/60 shadow-xs hover:shadow-md transition-all group space-y-2.5"
        >
          <div className="flex items-center justify-between">
            <div className="p-2.5 rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-amber-600 group-hover:translate-x-1 transition-all" />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white font-heading">Learning Resources</h3>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Study curated tracks for System Design, DSA, SQL, RAG, and STAR behavioral answers.
          </p>
        </button>
      </div>
    </div>
  );
};

import React, { useState, useEffect } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { Sidebar, SIDEBAR_MENU_ITEMS } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { ResumeUpload } from './components/ResumeUpload';
import { QuestionGenerator } from './components/QuestionGenerator';
import { MockInterview } from './components/MockInterview';
import { FinalReport } from './components/FinalReport';
import { AtsAnalysis } from './components/AtsAnalysis';
import { CompanyPrep } from './components/CompanyPrep';
import { LearningResources } from './components/LearningResources';
import { HistoryPage } from './components/HistoryPage';
import { ProfilePage } from './components/ProfilePage';
import { SettingsPage } from './components/SettingsPage';
import { PersonalExperience } from './components/PersonalExperience';
import { AdminMonitor } from './components/AdminMonitor';
import { AuthModal } from './components/AuthModal';
import { InterviewQuestion, InterviewSession } from './types';
import { api } from './services/api';
import { Search, X, ArrowRight, ChevronRight } from 'lucide-react';

function AppContent() {
  const { user, isInitializing } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isQuickJumpOpen, setIsQuickJumpOpen] = useState<boolean>(false);
  const [quickJumpQuery, setQuickJumpQuery] = useState<string>('');

  const [activeQuestions, setActiveQuestions] = useState<InterviewQuestion[]>([]);
  const [selectedSession, setSelectedSession] = useState<InterviewSession | null>(null);

  const [hasResume, setHasResume] = useState<boolean>(false);
  const [hasJd, setHasJd] = useState<boolean>(false);

  const [targetCompany, setTargetCompany] = useState<string>('');
  const [targetCategory, setTargetCategory] = useState<string>('');

  useEffect(() => {
    if (!user) {
      setHasResume(false);
      setHasJd(false);
      return;
    }
    let active = true;
    api
      .getCurrentDocuments()
      .then((docs) => {
        if (active) {
          setHasResume(docs.hasResume);
          setHasJd(docs.hasJobDescription);
        }
      })
      .catch(() => {
        // Ignore transient fetch errors on initial load
      });
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsQuickJumpOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setIsQuickJumpOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleStartInterviewWithQuestions = (questions: InterviewQuestion[]) => {
    setActiveQuestions(questions);
    setActiveTab('mock');
  };

  const handleCompleteSession = (session: InterviewSession) => {
    setSelectedSession(session);
    setActiveTab('report');
  };

  const handleSelectSessionFromHistory = (session: InterviewSession) => {
    setSelectedSession(session);
    setActiveTab('report');
  };

  const handleStartCompanyPractice = (company: string, category: string) => {
    setTargetCompany(company);
    setTargetCategory(category);
    setActiveTab('generate');
  };

  const handlePracticeTopicFromResources = (category: string) => {
    setTargetCategory(category);
    setTargetCompany('');
    setActiveTab('generate');
  };

  const isAdmin = (user?.role || '').toLowerCase() === 'admin';
  const filteredQuickItems = SIDEBAR_MENU_ITEMS.filter(
    (item) =>
      (!item.adminOnly || isAdmin) &&
      `${item.label} ${item.hint} ${item.group}`.toLowerCase().includes(quickJumpQuery.toLowerCase())
  );

  const currentNavItem = SIDEBAR_MENU_ITEMS.find((item) => item.id === activeTab);

  if (isInitializing) {
    return (
      <div className="min-h-screen theme-app-bg flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-semibold text-slate-500">Verifying session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen theme-app-bg flex flex-col font-sans transition-colors duration-300">
      <a
        href="#main-workspace"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-teal-600 focus:text-white focus:font-bold focus:text-xs"
      >
        Skip to main workspace
      </a>

      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        openAuthModal={() => setIsAuthModalOpen(true)}
        openQuickJump={() => {
          setQuickJumpQuery('');
          setIsQuickJumpOpen(true);
        }}
        toggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
        hasResume={hasResume}
        hasJd={hasJd}
      />

      {!user ? (
        <main id="main-workspace" className="flex-1 flex flex-col items-center justify-center px-4 py-10">
          <div className="max-w-md w-full space-y-4 text-center mb-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold font-heading text-slate-900 dark:text-white">
              Welcome to InterviewPrep AI
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Sign in or create an account to upload your resume, run ATS checks, and practice with RAG-grounded AI interviews.
            </p>
          </div>
          <AuthModal isOpen={true} onClose={() => {}} embedded />
        </main>
      ) : (
        <div className="flex-1 max-w-7xl w-full mx-auto flex flex-col lg:flex-row">
          <Sidebar
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            isMobileOpen={isMobileMenuOpen}
            onCloseMobile={() => setIsMobileMenuOpen(false)}
            hasResume={hasResume}
            hasJd={hasJd}
          />

          <main id="main-workspace" className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 min-w-0 space-y-5">
            {/* Breadcrumb & Page Title Bar */}
            {currentNavItem && (
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-bold tracking-wider uppercase text-[10px]">
                    {currentNavItem.group}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5" />
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {currentNavItem.label}
                  </span>
                </div>
              </div>
            )}

            {activeTab === 'dashboard' && (
              <Dashboard
                setActiveTab={setActiveTab}
                onSelectSession={handleSelectSessionFromHistory}
                hasResume={hasResume}
                hasJd={hasJd}
              />
            )}

            {activeTab === 'personal' && (
              <PersonalExperience
                onStartInterview={handleStartInterviewWithQuestions}
                setActiveTab={setActiveTab}
              />
            )}

            {activeTab === 'upload' && (
              <ResumeUpload
                onSuccess={() => {
                  api
                    .getCurrentDocuments()
                    .then((docs) => {
                      setHasResume(docs.hasResume);
                      setHasJd(docs.hasJobDescription);
                    })
                    .catch(() => {
                      setHasResume(true);
                    });
                }}
                setActiveTab={setActiveTab}
              />
            )}

            {activeTab === 'generate' && (
              <QuestionGenerator
                onStartInterview={handleStartInterviewWithQuestions}
                setActiveTab={setActiveTab}
                initialCategory={targetCategory}
                initialCompany={targetCompany}
              />
            )}

            {activeTab === 'mock' && (
              <MockInterview
                initialQuestions={activeQuestions}
                onCompleteSession={handleCompleteSession}
                setActiveTab={setActiveTab}
              />
            )}

            {activeTab === 'report' &&
              (selectedSession ? (
                <FinalReport session={selectedSession} setActiveTab={setActiveTab} />
              ) : (
                <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center max-w-lg mx-auto mt-12 space-y-4 shadow-sm">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    No Interview Session Selected
                  </h3>
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Pick a completed session from Interview History or finish a Mock Interview to view your feedback report.
                  </p>
                  <div className="flex flex-wrap justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className="px-4 py-2.5 rounded-xl theme-accent-btn text-white font-bold text-xs shadow-sm transition-all"
                    >
                      View Interview History
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('mock')}
                      className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-200 dark:hover:bg-slate-700 transition-all"
                    >
                      Start Mock Interview
                    </button>
                  </div>
                </div>
              ))}

            {activeTab === 'ats' && <AtsAnalysis setActiveTab={setActiveTab} />}

            {activeTab === 'company' && (
              <CompanyPrep onStartCompanyPractice={handleStartCompanyPractice} />
            )}

            {activeTab === 'resources' && (
              <LearningResources onPracticeTopic={handlePracticeTopicFromResources} />
            )}

            {activeTab === 'history' && (
              <HistoryPage
                onSelectSession={handleSelectSessionFromHistory}
                setActiveTab={setActiveTab}
              />
            )}

            {activeTab === 'profile' && <ProfilePage />}

            {activeTab === 'settings' && <SettingsPage />}

            {activeTab === 'admin' && <AdminMonitor />}
          </main>
        </div>
      )}

      {isQuickJumpOpen && user && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-start justify-center pt-20 p-4"
          onClick={() => setIsQuickJumpOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <Search className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={quickJumpQuery}
                onChange={(e) => setQuickJumpQuery(e.target.value)}
                placeholder="Jump to a tool (e.g. Resume, Mock, ATS, Resources, History)..."
                className="flex-1 bg-transparent text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setIsQuickJumpOpen(false)}
                aria-label="Close quick jump"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2 space-y-1">
              {filteredQuickItems.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-6">No matching sections found.</p>
              ) : (
                filteredQuickItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setIsQuickJumpOpen(false);
                      }}
                      className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl hover:bg-teal-50 dark:hover:bg-teal-500/15 text-left transition-colors group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-teal-600 dark:text-teal-400">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white">{item.label}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{item.hint}</p>
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors" />
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </AuthProvider>
  );
}

import React, { useState } from 'react';
import { api } from '../services/api';
import { InterviewQuestion } from '../types';
import {
  UserCheck,
  Briefcase,
  Award,
  Sparkles,
  Zap,
  CheckCircle2,
  Code2,
  Cpu,
  FolderGit2,
  MessageSquare,
  Play,
  Flame,
  Star,
  ChevronRight,
  TrendingUp,
  Brain
} from 'lucide-react';

interface PersonalExperienceProps {
  onStartInterview: (questions: InterviewQuestion[]) => void;
  setActiveTab: (tab: string) => void;
}

export const PersonalExperience: React.FC<PersonalExperienceProps> = ({
  onStartInterview,
  setActiveTab
}) => {
  const [roleTitle, setRoleTitle] = useState<string>('');
  const [experienceYears, setExperienceYears] = useState<number>(0);
  const [pastCompany, setPastCompany] = useState<string>('');
  const [primaryProject, setPrimaryProject] = useState<string>('');
  const [keyAchievements, setKeyAchievements] = useState<string>('');
  const [technicalStack, setTechnicalStack] = useState<string>('');

  const [selectedFocusArea, setSelectedFocusArea] = useState<
    'architecture' | 'failures' | 'behavioral' | 'scaling'
  >('architecture');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  // Pre-configured Personal Project Templates for quick selection
  const samplePersonalProjects = [
    {
      id: 'proj-1',
      title: 'High-Throughput RAG Vector Search Engine',
      company: 'TechNova Solutions',
      role: 'Senior Full Stack Engineer',
      stack: ['TypeScript', 'Node.js', 'PostgreSQL', 'Redis', 'Gemini AI'],
      description:
        'Built sliding-window 500-word text chunking & vector embedding search using Cosine Similarity. Cut search latency by 40%.',
      focusArea: 'architecture'
    },
    {
      id: 'proj-2',
      title: 'Real-Time WebSocket State Sync Dashboard',
      company: 'CloudSphere Inc',
      role: 'Full Stack Engineer',
      stack: ['React', 'TypeScript', 'WebSockets', 'TailwindCSS', 'Redux'],
      description:
        'Engineered live data visualization handling 10k+ concurrent client WebSocket connections with zero UI frame drops.',
      focusArea: 'scaling'
    },
    {
      id: 'proj-3',
      title: 'Microservices OAuth2 & JWT Security Migration',
      company: 'TechCorp Global',
      role: 'Software Engineer',
      stack: ['Python', 'FastAPI', 'Docker', 'PostgreSQL', 'JWT'],
      description:
        'Migrated monolithic auth to decentralized OAuth2/JWT microservices ensuring high security standards across 15+ sub-domains.',
      focusArea: 'failures'
    }
  ];

  const handleSelectSampleProject = (proj: (typeof samplePersonalProjects)[0]) => {
    setRoleTitle(proj.role);
    setPastCompany(proj.company);
    setPrimaryProject(proj.description);
    setTechnicalStack(proj.stack.join(', '));
  };

  const handleGeneratePersonalizedInterview = async () => {
    setIsGenerating(true);
    try {
      // Formulate custom focus prompt based on user's personal experience inputs
      const customTopic = `Personal Experience & Past Work: ${primaryProject}. Role: ${roleTitle} at ${pastCompany}. Tech Stack: ${technicalStack}. Focus: ${selectedFocusArea}. Achievements: ${keyAchievements}`;

      const categoryMap = {
        architecture: 'System Design',
        failures: 'System Architecture & Failures',
        behavioral: 'Behavioral & Leadership',
        scaling: 'Performance & Scaling'
      };

      const res = await api.generateQuestions({
        category: categoryMap[selectedFocusArea],
        difficulty: experienceYears >= 5 ? 'Hard' : 'Medium',
        count: 3,
        customTopic,
        ragMode: 'both'
      });

      if (res.questions && res.questions.length > 0) {
        onStartInterview(res.questions);
      } else {
        alert('Could not generate questions. Please try again.');
      }
    } catch (err: any) {
      alert(err.message || 'Failed to generate personalized interview questions');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto pb-12">
      {/* Top Banner Header */}
      <div className="relative overflow-hidden rounded-3xl theme-hero p-6 sm:p-8 text-white shadow-lg">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 bg-white/10 rounded-full blur-3xl pointer-events-none" />
        
        <div className="relative z-10 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 text-xs font-bold rounded-full bg-white/15 text-white border border-white/20 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              My Story Bank
            </span>
            <span className="px-3 py-1 text-xs font-bold rounded-full bg-white/15 text-white border border-white/20 flex items-center gap-1.5">
              <UserCheck className="w-3.5 h-3.5" />
              Project & Experience Coach
            </span>
          </div>

          <div className="space-y-1">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-heading">
              Practice With Your Own Experience
            </h1>
            <p className="text-xs sm:text-sm text-white/90 max-w-3xl leading-relaxed">
              Tailor mock interview questions directly to your <strong>personal background</strong>, <strong>past projects</strong>, <strong>key engineering decisions</strong>, and <strong>achievements</strong>.
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Form Inputs & Project Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Personal Background Form (2 Columns wide) */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
            <div className="flex items-center gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/80 text-indigo-600 dark:text-indigo-400">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  1. Your Personal Background & Role
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Provide your target experience level and key work accomplishments
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Role Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Target / Current Role Title
                </label>
                <input
                  type="text"
                  value={roleTitle}
                  onChange={(e) => setRoleTitle(e.target.value)}
                  placeholder="e.g. Senior Full Stack Engineer"
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Experience Years */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Years of Technical Experience
                </label>
                <select
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value={1}>0 - 2 Years (Junior / Entry)</option>
                  <option value={4}>3 - 5 Years (Mid-Level)</option>
                  <option value={6}>6 - 8 Years (Senior / Lead)</option>
                  <option value={10}>9+ Years (Staff / Principal)</option>
                </select>
              </div>

              {/* Company Background */}
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Current or Recent Company Name
                </label>
                <input
                  type="text"
                  value={pastCompany}
                  onChange={(e) => setPastCompany(e.target.value)}
                  placeholder="e.g. TechNova Solutions / CloudSphere Inc"
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Primary Project Description */}
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Primary Personal Project Highlight
                </label>
                <textarea
                  rows={3}
                  value={primaryProject}
                  onChange={(e) => setPrimaryProject(e.target.value)}
                  placeholder="Describe a key project you built, including architectural choices, microservices, databases, or algorithms..."
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                />
              </div>

              {/* Tech Stack & Key Achievements */}
              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Core Technical Stack (Languages, Frameworks, DBs)
                </label>
                <input
                  type="text"
                  value={technicalStack}
                  onChange={(e) => setTechnicalStack(e.target.value)}
                  placeholder="e.g. TypeScript, React, Node.js, Python, PostgreSQL, Redis, Docker"
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Key Accomplishments & Quantifiable Metrics
                </label>
                <input
                  type="text"
                  value={keyAchievements}
                  onChange={(e) => setKeyAchievements(e.target.value)}
                  placeholder="e.g. Reduced API latency by 40%, handled 5M+ daily requests, improved system uptime to 99.99%"
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Interview Question Focus Area Selector */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2">
              <Zap className="w-5 h-5 text-purple-600" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                2. Choose Interview Challenge Mode
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                {
                  id: 'architecture',
                  title: 'Architectural Deep-Dive',
                  icon: Cpu,
                  desc: 'Challenge design choices, database trade-offs, and microservice decisions from your project.'
                },
                {
                  id: 'failures',
                  title: 'Production Failures & Debugging',
                  icon: Flame,
                  desc: 'Simulate high-pressure scenarios, outages, edge-case bugs, and root-cause analysis.'
                },
                {
                  id: 'behavioral',
                  title: 'STAR Behavioral Leadership',
                  icon: Award,
                  desc: 'Evaluate team conflict resolution, technical trade-offs, and project execution.'
                },
                {
                  id: 'scaling',
                  title: 'Performance & Scaling',
                  icon: TrendingUp,
                  desc: 'Grill caching strategies, concurrency limits, latency optimization, and traffic spikes.'
                }
              ].map((mode) => {
                const Icon = mode.icon;
                const isSelected = selectedFocusArea === mode.id;
                return (
                  <button
                    key={mode.id}
                    onClick={() => setSelectedFocusArea(mode.id as any)}
                    className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between space-y-3 ${
                      isSelected
                        ? 'bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-950/80 dark:to-purple-950/80 border-indigo-500 shadow-md ring-2 ring-indigo-500/30'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs">
                        <Icon className="w-5 h-5" />
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                      )}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                        {mode.title}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                        {mode.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Launch Action Button */}
            <button
              onClick={handleGeneratePersonalizedInterview}
              disabled={isGenerating}
              className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white font-bold text-sm shadow-xl shadow-indigo-500/25 flex items-center justify-center gap-3 transition-all disabled:opacity-50 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Generating Personal Experience Questions with AI...</span>
                </>
              ) : (
                <>
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Personalized Mock Interview Round</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column: Pre-configured Personal Experience Cards */}
        <div className="space-y-6">
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <FolderGit2 className="w-5 h-5 text-indigo-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Sample Experience Cards
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Quick-load realistic engineering experience scenarios
                </p>
              </div>
            </div>

            <div className="space-y-3">
              {samplePersonalProjects.map((proj) => (
                <div
                  key={proj.id}
                  onClick={() => handleSelectSampleProject(proj)}
                  className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700/60 hover:border-indigo-500 dark:hover:border-indigo-500 transition-all cursor-pointer group space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                      {proj.company}
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-500 transition-transform group-hover:translate-x-1" />
                  </div>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    {proj.title}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                    {proj.description}
                  </p>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {proj.stack.map((s, idx) => (
                      <span
                        key={idx}
                        className="text-[9px] font-medium px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Personal Interview Readiness Summary Card */}
          <div className="p-6 rounded-3xl bg-gradient-to-br from-indigo-900 via-slate-900 to-purple-950 text-white border border-indigo-800/50 space-y-4 shadow-xl">
            <div className="flex items-center gap-2">
              <Brain className="w-5 h-5 text-indigo-400" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-300">
                Personalized RAG Insight
              </h4>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              When using Personal Experience Mode, the system queries both your <strong>Resume vectors</strong> and your custom project highlights to formulate deep, realistic scenario questions matching top-tier tech interview bars.
            </p>
            <div className="pt-2 flex items-center gap-3 border-t border-slate-800 text-[11px] text-slate-400">
              <div className="flex items-center gap-1">
                <Star className="w-3.5 h-3.5 text-amber-400 fill-current" />
                <span>AI Prompt Grounded</span>
              </div>
              <div className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>STAR Method Verified</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

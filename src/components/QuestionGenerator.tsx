import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { InterviewQuestion } from '../types';
import {
  Sparkles,
  Layers,
  Database,
  Briefcase,
  FileText,
  BrainCircuit,
  Sliders,
  Play,
  CheckCircle2,
  Zap,
  Target,
  Flame,
  Building2,
  Code2,
  HelpCircle,
  Activity,
  Check,
  Plus,
  Clock,
  Cpu,
  Star,
  ChevronRight,
  SlidersHorizontal,
  Compass,
  TrendingUp,
  X
} from 'lucide-react';

interface QuestionGeneratorProps {
  onStartInterview: (questions: InterviewQuestion[]) => void;
  setActiveTab: (tab: string) => void;
  initialCategory?: string;
  initialCompany?: string;
}

type ContextMode = 'personalized' | 'resume' | 'job_description' | 'standard';
type InterviewStyle = 'theory' | 'practical' | 'coding' | 'scenario' | 'mixed';
type DifficultyMode = 'adaptive' | 'fixed';
type FixedDifficulty = 'Easy' | 'Medium' | 'Hard';

export const QuestionGenerator: React.FC<QuestionGeneratorProps> = ({
  onStartInterview,
  setActiveTab,
  initialCategory,
  initialCompany
}) => {
  // Section 1: Question Context
  const [contextMode, setContextMode] = useState<ContextMode>('personalized');

  // Section 2: Smart Skill Detection
  const defaultDetectedSkills: string[] = [];
  const [activeSkills, setActiveSkills] = useState<string[]>([]);
  const [newSkillInput, setNewSkillInput] = useState<string>('');
  const [showAddSkill, setShowAddSkill] = useState<boolean>(false);

  // Section 3: Interview Style
  const [interviewStyle, setInterviewStyle] = useState<InterviewStyle>('mixed');

  // Section 4: Interview Mode (Adaptive vs Fixed)
  const [difficultyMode, setDifficultyMode] = useState<DifficultyMode>('adaptive');
  const [fixedDifficulty, setFixedDifficulty] = useState<FixedDifficulty>('Medium');

  // Section 5: Target Company Mode
  const [targetCompany, setTargetCompany] = useState<string>(initialCompany || 'General');

  // Section 6: Question Package
  const [packageSize, setPackageSize] = useState<number>(10); // 3, 10, or 20 questions

  // Generating State
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationProgress, setGenerationProgress] = useState<number>(0);
  const [generationStep, setGenerationStep] = useState<string>('');

  // Generated Result State
  const [generatedResult, setGeneratedResult] = useState<{
    questions: InterviewQuestion[];
    topChunksRetrieved: { source: string; similarityScore: number; snippet: string }[];
  } | null>(null);

  // Sync initial props
  useEffect(() => {
    if (initialCompany) {
      setTargetCompany(initialCompany);
    }
  }, [initialCompany]);

  // Skill Toggle Handler
  const toggleSkill = (skill: string) => {
    setActiveSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
  };

  const handleAddCustomSkill = () => {
    if (newSkillInput.trim() && !activeSkills.includes(newSkillInput.trim())) {
      setActiveSkills((prev) => [...prev, newSkillInput.trim()]);
      setNewSkillInput('');
      setShowAddSkill(false);
    }
  };

  // Section 7: AI Strategy Telemetry Calculations
  const calculateAIStrategy = () => {
    let resumeWeight = 0;
    let jdWeight = 0;
    let generalWeight = 0;

    switch (contextMode) {
      case 'personalized':
        resumeWeight = 45;
        jdWeight = 40;
        generalWeight = 15;
        break;
      case 'resume':
        resumeWeight = 85;
        jdWeight = 5;
        generalWeight = 10;
        break;
      case 'job_description':
        resumeWeight = 10;
        jdWeight = 80;
        generalWeight = 10;
        break;
      case 'standard':
        resumeWeight = 5;
        jdWeight = 5;
        generalWeight = 90;
        break;
    }

    const duration = packageSize === 3 ? '5 Mins' : packageSize === 10 ? '20 Mins' : '45 Mins';
    const topK = contextMode === 'standard' ? 0 : 5;

    return { resumeWeight, jdWeight, generalWeight, duration, topK };
  };

  const aiStrategy = calculateAIStrategy();

  // Section 8: Live Preview Focus Topics
  const getTopicPreview = () => {
    const topics: string[] = [];
    if (activeSkills.includes('Java')) topics.push('Java Collections & JVM');
    if (activeSkills.includes('React')) topics.push('React Fiber & Hooks');
    if (activeSkills.includes('System Design')) topics.push('Distributed Architecture');
    if (activeSkills.includes('SQL')) topics.push('SQL Query Tuning');
    if (activeSkills.includes('Node.js')) topics.push('Async Event Loop');
    if (contextMode === 'personalized' || contextMode === 'resume') topics.push('Projects & Experience');
    if (targetCompany !== 'General') topics.push(`${targetCompany} Values & Rubrics`);
    topics.push('Behavioral STAR');

    return topics.slice(0, 6);
  };

  const topicPreviews = getTopicPreview();

  // Section 10: Dynamic Generate Button Label
  const getGenerateButtonLabel = () => {
    if (isGenerating) return 'Synthesizing Enterprise Questions...';

    const companyPrefix = targetCompany !== 'General' ? `${targetCompany} ` : '';

    switch (contextMode) {
      case 'personalized':
        return `Generate ${companyPrefix}Personalized Interview`;
      case 'resume':
        return `Generate ${companyPrefix}Resume Deep Dive`;
      case 'job_description':
        return `Generate ${companyPrefix}Job Requirement Focus`;
      case 'standard':
        return `Generate ${companyPrefix}Standard AI Practice Session`;
    }
  };

  // Handle Generate Submission
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    setGenerationProgress(15);
    setGenerationStep('Retrieving document vector chunks...');

    const ragModeMap: Record<ContextMode, 'both' | 'resume' | 'job_description' | 'llm_only'> = {
      personalized: 'both',
      resume: 'resume',
      job_description: 'job_description',
      standard: 'llm_only'
    };

    try {
      setTimeout(() => {
        setGenerationProgress(45);
        setGenerationStep('Analyzing active skills & target company rubrics...');
      }, 400);

      setTimeout(() => {
        setGenerationProgress(80);
        setGenerationStep('Synthesizing high-yield questions with Gemini AI...');
      }, 900);

      const categoryToUse = activeSkills.length > 0 ? activeSkills[0] : initialCategory || 'System Design';

      const res = await api.generateQuestions({
        category: categoryToUse,
        difficulty: difficultyMode === 'adaptive' ? 'Medium' : fixedDifficulty,
        count: packageSize,
        customTopic: activeSkills.join(', ') + (targetCompany !== 'General' ? ` (${targetCompany})` : ''),
        ragMode: ragModeMap[contextMode]
      });

      setGenerationProgress(100);

      setTimeout(() => {
        setGeneratedResult({
          questions: res.questions,
          topChunksRetrieved: res.topChunksRetrieved || []
        });
        setIsGenerating(false);
      }, 400);
    } catch (err: any) {
      alert(err.message || 'Failed to generate questions');
      setIsGenerating(false);
    }
  };

  const companiesList = [
    'General',
    'Google',
    'Amazon',
    'Microsoft',
    'Meta',
    'Apple',
    'Netflix',
    'TCS',
    'Infosys',
    'Zoho',
    'Freshworks',
    'Accenture'
  ];

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12">
      {/* ENTERPRISE AI STUDIO BANNER */}
      <div className="relative overflow-hidden p-6 sm:p-8 rounded-3xl theme-hero text-white shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="px-3 py-1 text-[11px] font-bold tracking-wider uppercase rounded-full bg-white/15 text-white border border-white/20 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Practice Question Builder
            </span>
            <span className="text-xs text-white/85 hidden sm:inline">• Tailored to your role & resume</span>
          </div>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-heading">
          AI Interview Question Studio
        </h1>

        <p className="text-xs sm:text-sm text-white/90 max-w-3xl leading-relaxed">
          Create custom technical and behavioral questions tailored to your background, target company, and preferred difficulty level.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="space-y-8">
        {/* SECTION 1: QUESTION CONTEXT CARDS */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2 font-heading">
              <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              1. Question Context & Grounding Mode
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">Select context source weighting</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Personalized */}
            <div
              onClick={() => setContextMode('personalized')}
              className={`relative p-5 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between space-y-4 group ${
                contextMode === 'personalized'
                  ? 'bg-gradient-to-br from-indigo-950/80 via-slate-900 to-purple-950/80 border-indigo-500 text-white shadow-xl shadow-indigo-600/20 ring-2 ring-indigo-500/50'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-400 dark:hover:border-indigo-500/60'
              }`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="p-2.5 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                    <Sparkles className="w-5 h-5 text-indigo-400" />
                  </div>
                  <span className="px-2 py-0.5 text-[9px] font-black rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <Star className="w-3 h-3 text-amber-400 fill-amber-400" /> Recommended
                  </span>
                </div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white font-heading">
                  Personalized Interview
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Generate interview questions based on both your resume and target job.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/50 dark:border-slate-800 flex flex-wrap gap-1">
                {['Resume', 'Job Description', 'Projects', 'Skills', 'Experience'].map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 text-[9px] font-bold rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20"
                  >
                    • {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Card 2: Resume Deep Dive */}
            <div
              onClick={() => setContextMode('resume')}
              className={`p-5 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between space-y-4 group ${
                contextMode === 'resume'
                  ? 'bg-gradient-to-br from-emerald-950/80 via-slate-900 to-slate-900 border-emerald-500 text-white shadow-xl shadow-emerald-600/20 ring-2 ring-emerald-500/50'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-emerald-400 dark:hover:border-emerald-500/60'
              }`}
            >
              <div className="space-y-2">
                <div className="p-2.5 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 w-max">
                  <FileText className="w-5 h-5 text-emerald-400" />
                </div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white font-heading">
                  Resume Deep Dive
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Generate project-based and experience-based interview questions.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/50 dark:border-slate-800 flex flex-wrap gap-1">
                {['Resume', 'Projects', 'Experience'].map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 text-[9px] font-bold rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20"
                  >
                    • {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Card 3: Job Requirement Focus */}
            <div
              onClick={() => setContextMode('job_description')}
              className={`p-5 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between space-y-4 group ${
                contextMode === 'job_description'
                  ? 'bg-gradient-to-br from-amber-950/80 via-slate-900 to-slate-900 border-amber-500 text-white shadow-xl shadow-amber-600/20 ring-2 ring-amber-500/50'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-amber-400 dark:hover:border-amber-500/60'
              }`}
            >
              <div className="space-y-2">
                <div className="p-2.5 rounded-2xl bg-amber-500/20 text-amber-400 border border-amber-500/30 w-max">
                  <Briefcase className="w-5 h-5 text-amber-400" />
                </div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white font-heading">
                  Job Requirement Focus
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  Generate questions matching company expectations.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/50 dark:border-slate-800 flex flex-wrap gap-1">
                {['Job Description', 'Required Skills', 'Responsibilities'].map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 text-[9px] font-bold rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
                  >
                    • {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Card 4: Standard Bank */}
            <div
              onClick={() => setContextMode('standard')}
              className={`p-5 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between space-y-4 group ${
                contextMode === 'standard'
                  ? 'bg-gradient-to-br from-purple-950/80 via-slate-900 to-slate-900 border-purple-500 text-white shadow-xl shadow-purple-600/20 ring-2 ring-purple-500/50'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-purple-400 dark:hover:border-purple-500/60'
              }`}
            >
              <div className="space-y-2">
                <div className="p-2.5 rounded-2xl bg-purple-500/20 text-purple-400 border border-purple-500/30 w-max">
                  <BrainCircuit className="w-5 h-5 text-purple-400" />
                </div>
                <h4 className="font-bold text-sm text-slate-900 dark:text-white font-heading">
                  Standard Interview Bank
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  General technical knowledge (No uploaded documents required).
                </p>
              </div>

              <div className="pt-3 border-t border-slate-200/50 dark:border-slate-800 flex flex-wrap gap-1">
                {['General CS', 'Core Syntax', 'No Docs Required'].map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 text-[9px] font-bold rounded bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/20"
                  >
                    • {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* SECTION 2: SMART SKILL DETECTION */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider font-heading">
                2. Smart Skill Detection
              </h3>
            </div>
            <span className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 px-2.5 py-0.5 rounded-full border border-indigo-500/20">
              Automatically Detected Skills
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Skills automatically detected from uploaded resume. Toggle chips to include/exclude topics.
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {defaultDetectedSkills.map((skill) => {
              const isSelected = activeSkills.includes(skill);
              return (
                <button
                  type="button"
                  key={skill}
                  onClick={() => toggleSkill(skill)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border ${
                    isSelected
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/20 scale-[1.03]'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  {isSelected ? <Check className="w-3.5 h-3.5 text-white" /> : <Plus className="w-3.5 h-3.5 text-slate-400" />}
                  <span>{skill}</span>
                </button>
              );
            })}

            {/* Add Custom Skill Toggle */}
            {showAddSkill ? (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newSkillInput}
                  onChange={(e) => setNewSkillInput(e.target.value)}
                  placeholder="e.g. GraphQL, AWS"
                  className="px-3 py-1 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-indigo-500 focus:outline-none"
                  autoFocus
                  onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCustomSkill())}
                />
                <button
                  type="button"
                  onClick={handleAddCustomSkill}
                  className="px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-bold"
                >
                  Add
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowAddSkill(true)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:border-indigo-500 hover:text-indigo-500 transition-all flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Skill</span>
              </button>
            )}
          </div>
        </div>

        {/* SECTION 3 & SECTION 5: INTERVIEW STYLE & TARGET COMPANY */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* SECTION 3: INTERVIEW STYLE */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider font-heading">
                  3. Interview Style
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {[
                { id: 'theory', label: 'Theory', desc: 'Conceptual questions' },
                { id: 'practical', label: 'Practical', desc: 'Real project questions' },
                { id: 'coding', label: 'Coding', desc: 'Coding interview' },
                { id: 'scenario', label: 'Scenario Based', desc: 'Problem solving' },
                { id: 'mixed', label: 'Mixed', desc: 'Combination of all' }
              ].map((style) => (
                <button
                  type="button"
                  key={style.id}
                  onClick={() => setInterviewStyle(style.id as InterviewStyle)}
                  className={`p-3 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                    interviewStyle === style.id
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/30'
                      : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                  }`}
                >
                  <span className="font-extrabold text-xs font-heading block">{style.label}</span>
                  <span className={`text-[10px] block mt-1 ${interviewStyle === style.id ? 'text-indigo-100' : 'text-slate-400'}`}>
                    {style.desc}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* SECTION 5: TARGET COMPANY SELECTOR */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <Building2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider font-heading">
                  5. Target Company
                </h3>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">Select Company Focus</label>
                <select
                  value={targetCompany}
                  onChange={(e) => setTargetCompany(e.target.value)}
                  className="w-full text-xs p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold"
                >
                  {companiesList.map((comp) => (
                    <option key={comp} value={comp}>
                      {comp === 'General' ? '🌐 General / Other' : `🏢 ${comp}`}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed italic">
              * Changing company tunes question style, difficulty, and behavioral expectations.
            </p>
          </div>
        </div>

        {/* SECTION 4 & SECTION 6: INTERVIEW MODE & QUESTION PACKAGE */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* SECTION 4: INTERVIEW MODE */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider font-heading">
                  4. Interview Mode
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {/* Fixed Difficulty */}
              <button
                type="button"
                onClick={() => setDifficultyMode('fixed')}
                className={`p-4 rounded-2xl border text-left space-y-1.5 transition-all cursor-pointer ${
                  difficultyMode === 'fixed'
                    ? 'bg-slate-900 text-white border-purple-500 ring-2 ring-purple-500/50 shadow-lg'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-purple-400'
                }`}
              >
                <span className="font-extrabold text-xs font-heading block">Fixed Difficulty</span>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Static difficulty level across all generated questions.
                </p>
              </button>

              {/* Adaptive AI Button */}
              <button
                type="button"
                onClick={() => setDifficultyMode('adaptive')}
                className={`p-4 rounded-2xl border text-left space-y-1.5 transition-all cursor-pointer ${
                  difficultyMode === 'adaptive'
                    ? 'bg-gradient-to-br from-indigo-950 via-slate-900 to-indigo-900 text-white border-indigo-500 ring-2 ring-indigo-500/50 shadow-lg'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs font-heading">Adaptive AI ⭐</span>
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                </div>
                <p className="text-[10px] text-slate-400 leading-relaxed">
                  Difficulty changes according to candidate answers.
                </p>
              </button>
            </div>

            {/* Fixed Level Selector */}
            {difficultyMode === 'fixed' && (
              <div className="flex items-center gap-2 pt-2">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">Fixed Level:</span>
                {(['Easy', 'Medium', 'Hard'] as FixedDifficulty[]).map((level) => (
                  <button
                    type="button"
                    key={level}
                    onClick={() => setFixedDifficulty(level)}
                    className={`px-3 py-1 rounded-xl text-xs font-extrabold transition-all border cursor-pointer ${
                      fixedDifficulty === level
                        ? 'bg-purple-600 text-white border-purple-600'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* SECTION 6: QUESTION PACKAGE CARDS */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider font-heading">
                  6. Question Package
                </h3>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {/* Quick Practice */}
              <button
                type="button"
                onClick={() => setPackageSize(3)}
                className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  packageSize === 3
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/30'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                }`}
              >
                <div className="flex items-center gap-1 text-amber-400">
                  <Zap className="w-4 h-4 fill-amber-400" />
                  <span className="font-extrabold text-xs font-heading">Quick Practice</span>
                </div>
                <div className="mt-2">
                  <span className="text-xs font-black block">3 Questions</span>
                  <span className="text-[10px] text-slate-300 block">5 Minutes</span>
                </div>
              </button>

              {/* Standard */}
              <button
                type="button"
                onClick={() => setPackageSize(10)}
                className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  packageSize === 10
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/30'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                }`}
              >
                <div className="flex items-center gap-1 text-indigo-400">
                  <Target className="w-4 h-4" />
                  <span className="font-extrabold text-xs font-heading">Standard</span>
                </div>
                <div className="mt-2">
                  <span className="text-xs font-black block">10 Questions</span>
                  <span className="text-[10px] text-slate-300 block">20 Minutes</span>
                </div>
              </button>

              {/* Full Interview */}
              <button
                type="button"
                onClick={() => setPackageSize(20)}
                className={`p-3.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  packageSize === 20
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/30'
                    : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                }`}
              >
                <div className="flex items-center gap-1 text-rose-400">
                  <Flame className="w-4 h-4 fill-rose-400" />
                  <span className="font-extrabold text-xs font-heading">Full Interview</span>
                </div>
                <div className="mt-2">
                  <span className="text-xs font-black block">20 Questions</span>
                  <span className="text-[10px] text-slate-300 block">45 Minutes</span>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* SECTION 7, 8, 9: ESTIMATED AI STRATEGY, PREVIEW, RAG TRANSPARENCY */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* SECTION 7: ESTIMATED AI STRATEGY */}
          <div className="p-6 rounded-3xl bg-slate-900 text-white border border-indigo-500/30 shadow-xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-indigo-400" />
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-300 font-heading">
                  7. Estimated AI Strategy
                </h3>
              </div>
              <span className="text-[10px] text-slate-400 font-mono">Live Telemetry</span>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Resume Weight</span>
                  <span className="text-indigo-400 font-mono">{aiStrategy.resumeWeight}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                    style={{ width: `${aiStrategy.resumeWeight}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">Job Description Weight</span>
                  <span className="text-amber-400 font-mono">{aiStrategy.jdWeight}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all duration-300"
                    style={{ width: `${aiStrategy.jdWeight}%` }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-300">General Knowledge</span>
                  <span className="text-purple-400 font-mono">{aiStrategy.generalWeight}%</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-purple-500 rounded-full transition-all duration-300"
                    style={{ width: `${aiStrategy.generalWeight}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex flex-col gap-1 text-xs text-slate-400">
              <div className="flex justify-between">
                <span>Retrieved Context:</span>
                <strong className="text-white">Top 5 Chunks</strong>
              </div>
              <div className="flex justify-between">
                <span>Interview Duration:</span>
                <strong className="text-white">{aiStrategy.duration}</strong>
              </div>
              <div className="flex justify-between">
                <span>Difficulty:</span>
                <strong className="text-white">{difficultyMode === 'adaptive' ? 'Adaptive AI' : fixedDifficulty}</strong>
              </div>
            </div>
          </div>

          {/* SECTION 8: PREVIEW TOPICS */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Compass className="w-4 h-4 text-emerald-500" />
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider font-heading">
                8. Questions Will Focus On
              </h3>
            </div>

            <div className="flex flex-wrap gap-2">
              {topicPreviews.map((topic, i) => (
                <span
                  key={i}
                  className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-bold text-xs border border-slate-200 dark:border-slate-700"
                >
                  🎯 {topic}
                </span>
              ))}
            </div>

            <p className="text-[11px] text-slate-400 leading-relaxed">
              Topics adapt dynamically based on active skill chips and selected firm profile ({targetCompany}).
            </p>
          </div>

          {/* SECTION 9: RAG TRANSPARENCY INFO CARD */}
          <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Database className="w-4 h-4 text-indigo-500" />
              <h3 className="text-xs font-extrabold text-slate-900 dark:text-white uppercase tracking-wider font-heading">
                9. AI Context (RAG Info)
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-400 font-bold block">Resume Chunks</span>
                <span className="text-sm font-black text-slate-900 dark:text-white">0</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-400 font-bold block">JD Chunks</span>
                <span className="text-sm font-black text-slate-900 dark:text-white">0</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-400 font-bold block">Embedding Model</span>
                <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 font-mono">text-embedding-3-small</span>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <span className="text-[10px] text-slate-400 font-bold block">Retrieval</span>
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">Semantic Search (Top K: 5)</span>
              </div>
            </div>

            <p className="text-[10px] text-slate-400 italic text-center pt-1">
              * Informational telemetry badge.
            </p>
          </div>
        </div>

        {/* SECTION 10 & 11: GENERATE BUTTON & SKELETON PROGRESS */}
        <div className="space-y-4 pt-2">
          {/* Progress Bar when Generating */}
          {isGenerating && (
            <div className="p-4 rounded-2xl bg-slate-900 text-white border border-indigo-500/40 space-y-2 animate-pulse">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-indigo-300">{generationStep}</span>
                <span className="font-mono text-indigo-400">{generationProgress}%</span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 rounded-full transition-all duration-300"
                  style={{ width: `${generationProgress}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isGenerating}
            className="w-full py-5 rounded-3xl bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 hover:from-indigo-500 hover:to-pink-500 text-white font-black text-sm sm:text-base shadow-2xl shadow-indigo-600/30 flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-50 group transform hover:-translate-y-0.5"
          >
            {isGenerating ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Synthesizing Enterprise Questions...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-6 h-6 group-hover:rotate-12 transition-transform" />
                <span>{getGenerateButtonLabel()}</span>
                <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* GENERATED QUESTIONS DISPLAY CARD */}
      {generatedResult && (
        <div className="space-y-6 pt-6">
          <div className="p-6 rounded-3xl bg-slate-900 text-white border border-indigo-500/30 shadow-2xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold font-heading">
                    Synthesized Questions Ready ({generatedResult.questions.length})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Grounded on candidate profile, target company ({targetCompany}), and selected competencies.
                  </p>
                </div>
              </div>

              <button
                onClick={() => onStartInterview(generatedResult.questions)}
                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg shadow-emerald-500/25 flex items-center gap-2 transition-all cursor-pointer shrink-0"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Launch Mock Interview Session</span>
              </button>
            </div>

            {/* List of Generated Questions */}
            <div className="space-y-3">
              {generatedResult.questions.map((q, idx) => (
                <div
                  key={q.id || idx}
                  className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/80 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold text-indigo-300">Question #{idx + 1} • {q.category}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      {q.difficulty}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-white leading-relaxed">
                    "{q.question}"
                  </p>
                  {q.expectedTopics && q.expectedTopics.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {q.expectedTopics.map((topic, i) => (
                        <span key={i} className="px-2 py-0.5 text-[9px] font-bold rounded bg-slate-700 text-slate-300">
                          • {topic}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

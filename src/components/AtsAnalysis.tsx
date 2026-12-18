import React, { useState, useEffect } from 'react';
import { api } from '../services/api';
import { ATSAnalysisResult } from '../types';
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  FileText,
  Briefcase,
  ArrowRight,
  TrendingUp,
  FileCode
} from 'lucide-react';

interface AtsAnalysisProps {
  setActiveTab: (tab: string) => void;
}

export const AtsAnalysis: React.FC<AtsAnalysisProps> = ({ setActiveTab }) => {
  const [reportData, setReportData] = useState<{
    resumeName: string;
    jobTitle: string;
    company: string;
    report: ATSAnalysisResult;
  } | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string>('');

  const fetchAtsScore = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const data = await api.getAtsScore();
      setReportData(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Please upload both Resume and Job Description first.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAtsScore();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-slate-500">Evaluating Resume against Target Job Description for ATS Match...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !reportData) {
    return (
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center max-w-2xl mx-auto space-y-4">
        <ShieldCheck className="w-12 h-12 text-amber-500 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
          Upload Resume & Job Description Needed
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
          {errorMsg || 'Please upload both your Resume PDF and Target Job Description to run the Applicant Tracking System (ATS) alignment scan.'}
        </p>
        <button
          onClick={() => setActiveTab('upload')}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md"
        >
          Go to Upload Page
        </button>
      </div>
    );
  }

  const { report, resumeName, jobTitle, company } = reportData;

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Banner */}
      <div className="p-6 rounded-3xl theme-hero text-white shadow-lg space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-block px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-white/15 text-white border border-white/20">
              ATS Resume Audit
            </span>
            <h2 className="text-2xl font-extrabold font-heading">
              Resume Compatibility Score
            </h2>
            <p className="text-xs sm:text-sm text-white/90">
              Comparing <strong>{resumeName}</strong> against <strong>{jobTitle}</strong> at <strong>{company}</strong>
            </p>
          </div>

          <button
            onClick={fetchAtsScore}
            className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/25 transition-all flex items-center gap-1.5"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Rescan</span>
          </button>
        </div>
      </div>

      {/* Main Score KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Overall ATS Score</span>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-black text-slate-900 dark:text-white">{report.atsScore}</span>
            <span className="text-xs font-semibold text-slate-400">/ 100</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2.5 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full ${
                report.atsScore >= 80 ? 'bg-emerald-500' : report.atsScore >= 65 ? 'bg-amber-500' : 'bg-rose-500'
              }`}
              style={{ width: `${report.atsScore}%` }}
            />
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Keyword Match %</span>
          <p className="text-4xl font-black text-slate-900 dark:text-white">{report.keywordMatchPercentage}%</p>
          <p className="text-[11px] text-slate-500">Relevance to JD technical terms</p>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Formatting & Structure</span>
          <p className="text-4xl font-black text-slate-900 dark:text-white">{report.formattingScore}%</p>
          <p className="text-[11px] text-slate-500">ATS parser readability score</p>
        </div>
      </div>

      {/* Matched vs Missing Skills */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Matched Skills */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Matched Required Skills ({report.matchedSkills.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {report.matchedSkills.map((skill, i) => (
              <span key={i} className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold text-xs border border-emerald-200 dark:border-emerald-800">
                ✓ {skill}
              </span>
            ))}
          </div>
        </div>

        {/* Missing Skills */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Missing Target Keywords ({report.missingSkills.length})
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {report.missingSkills.map((skill, i) => (
              <span key={i} className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold text-xs border border-rose-200 dark:border-rose-800">
                + Add: {skill}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Actionable Recommendations to Boost ATS Score */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-indigo-600" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Actionable Optimization Checklist to Reach 95%+ Pass Rate
          </h3>
        </div>

        <div className="space-y-3">
          {report.actionableRecommendations.map((rec, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                {idx + 1}
              </span>
              <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-medium">
                {rec}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

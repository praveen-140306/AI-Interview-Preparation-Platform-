import React from 'react';
import jsPDF from 'jspdf';
import { InterviewSession } from '../types';
import {
  Trophy,
  Award,
  CheckCircle2,
  AlertTriangle,
  Download,
  BookOpen,
  ArrowRight,
  Sparkles,
  Layers,
  FileText,
  Clock
} from 'lucide-react';

interface FinalReportProps {
  session: InterviewSession;
  setActiveTab: (tab: string) => void;
}

export const FinalReport: React.FC<FinalReportProps> = ({ session, setActiveTab }) => {
  const exportPDF = () => {
    const doc = new jsPDF();

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.text('AI Interview Preparation Final Report', 14, 20);

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Title: ${session.sessionTitle}`, 14, 28);
    doc.text(`Category: ${session.category} | Difficulty: ${session.difficulty}`, 14, 34);
    doc.text(`Date: ${new Date(session.createdAt).toLocaleDateString()}`, 14, 40);

    doc.setLineWidth(0.5);
    doc.line(14, 44, 196, 44);

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`Overall Score: ${session.overallScore} / 100`, 14, 54);

    doc.setFontSize(10);
    doc.text(`Accuracy Avg: ${session.accuracyAvg || session.overallScore}% | Communication Avg: ${session.communicationAvg || 80}%`, 14, 62);

    let yPos = 74;

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Key Weak Topics & Areas for Study:', 14, yPos);
    yPos += 8;

    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    if (session.weakTopics && session.weakTopics.length > 0) {
      session.weakTopics.forEach((topic) => {
        doc.text(`• ${topic}`, 18, yPos);
        yPos += 6;
      });
    } else {
      doc.text('• Excellent performance across all tested domains.', 18, yPos);
      yPos += 6;
    }

    yPos += 6;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.text('Itemized Question Breakdown:', 14, yPos);
    yPos += 10;

    session.records.forEach((rec, idx) => {
      if (yPos > 260) {
        doc.addPage();
        yPos = 20;
      }

      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text(`Q${idx + 1}: ${rec.questionText.slice(0, 80)}...`, 14, yPos);
      yPos += 6;

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`Score: ${rec.overallQuestionScore}/100 | Accuracy: ${rec.accuracyScore}%`, 14, yPos);
      yPos += 6;

      const splitAnswer = doc.splitTextToSize(`Candidate Answer: "${rec.userAnswer.slice(0, 150)}..."`, 180);
      doc.text(splitAnswer, 14, yPos);
      yPos += splitAnswer.length * 5 + 4;
    });

    doc.save(`${session.sessionTitle.replace(/[^a-zA-Z0-9]/g, '_')}_Report.pdf`);
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Banner */}
      <div className="p-6 rounded-3xl theme-hero text-white shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-block px-2.5 py-0.5 text-[11px] font-bold rounded-full bg-white/15 text-white border border-white/20">
              Session Evaluation Complete
            </span>
            <h2 className="text-2xl font-extrabold font-heading">
              {session.sessionTitle}
            </h2>
            <p className="text-xs sm:text-sm text-white/90">
              Category: {session.category} • Difficulty: {session.difficulty} • Completed on {new Date(session.createdAt).toLocaleDateString()}
            </p>
          </div>

          <button
            onClick={exportPDF}
            className="px-4 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs shadow-md flex items-center gap-2 transition-all shrink-0"
          >
            <Download className="w-4 h-4 text-teal-600" />
            <span>Export PDF Report</span>
          </button>
        </div>
      </div>

      {/* Main Score KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Overall Score</span>
            <Trophy className="w-5 h-5 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-black text-slate-900 dark:text-white">{session.overallScore}</span>
            <span className="text-xs font-semibold text-slate-400">/ 100</span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${session.overallScore}%` }} />
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Technical Accuracy</span>
            <Award className="w-5 h-5 text-indigo-500" />
          </div>
          <p className="text-4xl font-black text-slate-900 dark:text-white">{session.accuracyAvg || session.overallScore}%</p>
          <p className="text-[11px] text-slate-500">Based on engineering correctness</p>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Communication & Clarity</span>
            <Sparkles className="w-5 h-5 text-purple-500" />
          </div>
          <p className="text-4xl font-black text-slate-900 dark:text-white">{session.communicationAvg || 80}%</p>
          <p className="text-[11px] text-slate-500">Structure & terminology quality</p>
        </div>
      </div>

      {/* Strong & Weak Areas */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Strong Areas */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Demonstrated Strong Areas
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {(session.strongTopics || ['System Architecture', 'Core Language Syntax', 'Communication & Pacing']).map((topic, i) => (
              <span key={i} className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold text-xs border border-emerald-200 dark:border-emerald-800">
                ✓ {topic}
              </span>
            ))}
          </div>
        </div>

        {/* Weak Areas */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Topics Needing Reinforcement
            </h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {(session.weakTopics || ['Edge Case Handling', 'Distributed Lock Patterns']).map((topic, i) => (
              <span key={i} className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 font-semibold text-xs border border-amber-200 dark:border-amber-800">
                ! {topic}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Answer History & Citations */}
      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-6">
        <h3 className="text-base font-bold text-slate-900 dark:text-white">
          Question-by-Question Performance Breakdown
        </h3>

        <div className="space-y-4">
          {session.records.map((rec, idx) => (
            <div key={rec.id || idx} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">
                  Q{idx + 1}: {rec.questionText}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-extrabold text-xs shrink-0 self-start sm:self-auto">
                  Score: {rec.overallQuestionScore}/100
                </span>
              </div>

              <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Your Spoken/Typed Answer:</span>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {rec.userAnswer}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-100 dark:border-emerald-900/50 space-y-1">
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">Feedback & Strengths:</span>
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {rec.detailedFeedback}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/40 border border-indigo-100 dark:border-indigo-900/50 space-y-1">
                <span className="text-[10px] font-bold text-indigo-600 dark:indigo-400 uppercase tracking-wider">Ideal Sample Answer:</span>
                <p className="text-xs text-slate-700 dark:text-slate-300 italic">
                  "{rec.idealSampleAnswer}"
                </p>
              </div>

              {rec.citationSources && rec.citationSources.length > 0 && (
                <p className="text-[10px] text-slate-400 flex items-center gap-1">
                  <Layers className="w-3 h-3 text-indigo-400" /> Target Context: {rec.citationSources.join(' | ')}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => setActiveTab('dashboard')}
          className="px-4 py-2.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-800 dark:text-slate-200 font-bold text-xs"
        >
          Return to Dashboard
        </button>

        <button
          onClick={() => setActiveTab('mock')}
          className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs shadow-md flex items-center gap-2"
        >
          <span>Practice Another Mock Session</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import { api } from '../services/api';
import { ResumeDocument, JobDescriptionDocument, DocumentChunk } from '../types';
import {
  UploadCloud,
  FileText,
  Briefcase,
  CheckCircle2,
  Sparkles,
  Layers,
  Database,
  ArrowRight,
  Eye,
  FileCode,
  Tag
} from 'lucide-react';

interface ResumeUploadProps {
  onSuccess: () => void;
  setActiveTab: (tab: string) => void;
}

export const ResumeUpload: React.FC<ResumeUploadProps> = ({ onSuccess, setActiveTab }) => {
  // Resume state
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState<string>('');
  const [isUploadingResume, setIsUploadingResume] = useState<boolean>(false);
  const [resumeResult, setResumeResult] = useState<{ resume: ResumeDocument; chunkCount: number } | null>(null);

  // JD state
  const [jdFile, setJdFile] = useState<File | null>(null);
  const [jdText, setJdText] = useState<string>('');
  const [jdTitle, setJdTitle] = useState<string>('Senior Full Stack Engineer');
  const [jdCompany, setJdCompany] = useState<string>('Google');
  const [isUploadingJd, setIsUploadingJd] = useState<boolean>(false);
  const [jdResult, setJdResult] = useState<{ jobDescription: JobDescriptionDocument; chunkCount: number } | null>(null);

  const [activeChunkModal, setActiveChunkModal] = useState<DocumentChunk[] | null>(null);
  const [activeModalTitle, setActiveModalTitle] = useState<string>('');
  const [resumeError, setResumeError] = useState<string>('');
  const [jdError, setJdError] = useState<string>('');

  const handleResumeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResumeError('');
    if (!resumeFile && !resumeText.trim()) {
      setResumeError('Please upload a PDF/TXT file or paste resume text.');
      return;
    }
    setIsUploadingResume(true);
    try {
      const res = await api.uploadResume(resumeFile || undefined, resumeText || undefined);
      setResumeResult({ resume: res.resume, chunkCount: res.chunkCount });
      onSuccess();
    } catch (err: any) {
      setResumeError(err.message || 'Failed to process resume');
    } finally {
      setIsUploadingResume(false);
    }
  };

  const handleJdSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setJdError('');
    if (!jdFile && !jdText.trim()) {
      setJdError('Please upload a Job Description PDF/TXT or paste job description text.');
      return;
    }
    setIsUploadingJd(true);
    try {
      const res = await api.uploadJobDescription({
        file: jdFile || undefined,
        rawText: jdText || undefined,
        title: jdTitle,
        company: jdCompany
      });
      setJdResult({ jobDescription: res.jobDescription, chunkCount: res.chunkCount });
      onSuccess();
    } catch (err: any) {
      setJdError(err.message || 'Failed to process Job Description');
    } finally {
      setIsUploadingJd(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-indigo-900 via-slate-900 to-indigo-950 text-white shadow-xl border border-slate-800 space-y-2">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 text-[10px] font-bold rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
            Step 1: Document Setup
          </span>
          <span className="text-xs text-slate-400">Context Parsing</span>
        </div>
        <h2 className="text-2xl font-black">
          Upload Candidate Resume & Target Job Description
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-3xl leading-relaxed">
          The system extracts key skills, experience, and project highlights from your documents to create tailored interview questions and personalized AI feedback.
        </p>
      </div>

      {/* Grid for Resume & JD forms */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* RESUME UPLOAD SECTION */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  1. Candidate Resume (PDF / Text)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Extracts work experience, skills & projects
                </p>
              </div>
            </div>
            {resumeResult && (
              <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5" /> Indexed
              </span>
            )}
          </div>

          <form onSubmit={handleResumeSubmit} className="space-y-4">
            {/* File Upload Drop Area */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Upload Resume PDF File
              </label>
              <div className="relative border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-indigo-500 dark:hover:border-indigo-500 rounded-2xl p-4 text-center transition-all bg-slate-50/50 dark:bg-slate-800/30">
                <input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <UploadCloud className="w-8 h-8 text-indigo-500 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {resumeFile ? resumeFile.name : 'Click or Drag & Drop Resume PDF'}
                </p>
                <p className="text-[10px] text-slate-400 mt-1">Supports PDF or TXT up to 10MB</p>
              </div>
            </div>

            {resumeError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                {resumeError}
              </div>
            )}

            {/* Manual Text Option */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Or Paste Resume Text directly:
              </label>
              <textarea
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                rows={4}
                placeholder="Paste raw text of resume here if you prefer..."
                className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isUploadingResume}
              className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 transition-all"
            >
              {isUploadingResume ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Extracting & Chunking Resume...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Process Resume & Index Vectors</span>
                </>
              )}
            </button>
          </form>

          {/* Resume Ingestion Result Card */}
          {resumeResult && (
            <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-indigo-600" />
                  Vector Store Chunks Generated: {resumeResult.chunkCount}
                </span>
                <button
                  onClick={() => {
                    setActiveChunkModal(resumeResult.resume.chunks);
                    setActiveModalTitle('Resume Chunks & Embeddings');
                  }}
                  className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> View Chunks
                </button>
              </div>

              {resumeResult.resume.skillsExtracted && (
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Extracted Candidate Skills:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {resumeResult.resume.skillsExtracted.map((skill, idx) => (
                      <span key={idx} className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-white dark:bg-slate-800 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* JOB DESCRIPTION UPLOAD SECTION */}
        <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-100 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  2. Target Job Description (PDF / Text)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Extracts role duties, technical requirements & qualifications
                </p>
              </div>
            </div>
            {jdResult && (
              <span className="flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5" /> Indexed
              </span>
            )}
          </div>

          <form onSubmit={handleJdSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Target Job Title
                </label>
                <input
                  type="text"
                  value={jdTitle}
                  onChange={(e) => setJdTitle(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Target Company
                </label>
                <input
                  type="text"
                  value={jdCompany}
                  onChange={(e) => setJdCompany(e.target.value)}
                  className="w-full text-xs p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            {/* File Upload Drop Area */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                Upload Job Description PDF File
              </label>
              <div className="relative border-2 border-dashed border-slate-200 dark:border-slate-700 hover:border-purple-500 dark:hover:border-purple-500 rounded-2xl p-4 text-center transition-all bg-slate-50/50 dark:bg-slate-800/30">
                <input
                  type="file"
                  accept=".pdf,.txt"
                  onChange={(e) => setJdFile(e.target.files?.[0] || null)}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                <UploadCloud className="w-8 h-8 text-purple-500 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {jdFile ? jdFile.name : 'Click or Drag & Drop JD PDF'}
                </p>
                <p className="text-[10px] text-slate-400 mt-1">Supports PDF or TXT up to 10MB</p>
              </div>
            </div>

            {jdError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold">
                {jdError}
              </div>
            )}

            {/* Manual Text Option */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Or Paste Job Description Text:
              </label>
              <textarea
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                rows={3}
                placeholder="Paste role responsibilities and requirements..."
                className="w-full text-xs p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-purple-500 outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={isUploadingJd}
              className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold text-xs shadow-md shadow-purple-600/20 flex items-center justify-center gap-2 transition-all"
            >
              {isUploadingJd ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Processing JD Chunks...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Process JD & Index Vectors</span>
                </>
              )}
            </button>
          </form>

          {/* JD Ingestion Result Card */}
          {jdResult && (
            <div className="p-4 rounded-2xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-900/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-purple-900 dark:text-purple-200 flex items-center gap-1.5">
                  <Database className="w-4 h-4 text-purple-600" />
                  Vector Store Chunks Generated: {jdResult.chunkCount}
                </span>
                <button
                  onClick={() => {
                    setActiveChunkModal(jdResult.jobDescription.chunks);
                    setActiveModalTitle('Job Description Chunks & Embeddings');
                  }}
                  className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:underline flex items-center gap-1"
                >
                  <Eye className="w-3.5 h-3.5" /> View Chunks
                </button>
              </div>

              {jdResult.jobDescription.requiredSkills && (
                <div>
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Required Technical Qualifications:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {jdResult.jobDescription.requiredSkills.map((skill, idx) => (
                      <span key={idx} className="px-2 py-0.5 text-[10px] font-semibold rounded-md bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Next Step CTA */}
      <div className="p-6 rounded-3xl theme-hero text-white flex flex-col sm:flex-row items-center justify-between gap-4 shadow-lg">
        <div>
          <h4 className="text-base font-bold font-heading">Ready for the next step?</h4>
          <p className="text-xs sm:text-sm text-white/90">Generate tailored practice questions or launch a Mock Interview session right away.</p>
        </div>
        <button
          onClick={() => setActiveTab('generate')}
          className="px-5 py-2.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-xs flex items-center gap-2 shadow-md transition-all cursor-pointer shrink-0"
        >
          <span>Generate Practice Questions</span>
          <ArrowRight className="w-4 h-4 text-teal-600" />
        </button>
      </div>

      {/* CHUNK INSPECTION MODAL */}
      {activeChunkModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-3xl w-full p-6 space-y-4 max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {activeModalTitle}
                </h3>
              </div>
              <button
                onClick={() => setActiveChunkModal(null)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                ✕ Close
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 flex-1 pr-1">
              {activeChunkModal.map((chunk, index) => (
                <div key={chunk.id} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 text-[10px] font-bold rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                      Chunk #{index + 1} • {chunk.sectionName}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-400">
                      Word count: {chunk.wordCount} words
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed font-mono">
                    "{chunk.content}"
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

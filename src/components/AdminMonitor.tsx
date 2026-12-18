import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import { AdminMonitorData, RagPlaygroundResult } from '../types';
import {
  Activity,
  Database,
  Cpu,
  RefreshCw,
  Search,
  CheckCircle2,
  AlertTriangle,
  Layers,
  Clock,
  FileCode
} from 'lucide-react';

export const AdminMonitor: React.FC = () => {
  const [monitor, setMonitor] = useState<AdminMonitorData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // RAG Playground State
  const [testQuestion, setTestQuestion] = useState('');
  const [docFilter, setDocFilter] = useState<'both' | 'resume' | 'job_description'>('both');
  const [topK, setTopK] = useState(5);
  const [isRunningPlayground, setIsRunningPlayground] = useState(false);
  const [playgroundResult, setPlaygroundResult] = useState<RagPlaygroundResult | null>(null);
  const [playgroundError, setPlaygroundError] = useState('');

  const loadMonitor = async () => {
    setIsLoading(true);
    setErrorMsg('');
    try {
      const data = await api.getAdminMonitor();
      setMonitor(data);
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to load admin monitoring metrics');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadMonitor();
  }, []);

  const handleRunPlayground = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testQuestion.trim()) return;
    setIsRunningPlayground(true);
    setPlaygroundError('');
    try {
      const res = await api.runRagPlayground({
        question: testQuestion.trim(),
        docTypeFilter: docFilter,
        topK,
      });
      setPlaygroundResult(res);
      loadMonitor();
    } catch (err: any) {
      setPlaygroundError(err.message || 'RAG playground request failed');
    } finally {
      setIsRunningPlayground(false);
    }
  };

  if (isLoading && !monitor) {
    return (
      <div className="flex items-center justify-center min-h-[380px]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-teal-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-slate-500">Loading AI System Telemetry...</p>
        </div>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="p-8 rounded-3xl bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 max-w-2xl mx-auto text-center space-y-3">
        <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Admin Access Required</h3>
        <p className="text-sm text-slate-600 dark:text-slate-400">{errorMsg}</p>
      </div>
    );
  }

  const rag = monitor?.rag_monitoring;
  const dbMon = monitor?.database_monitoring;

  return (
    <div className="space-y-7 max-w-6xl mx-auto">
      {/* Header */}
      <div className="p-6 rounded-3xl theme-hero text-white shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-bold">
            <Activity className="w-3.5 h-3.5" />
            Admin-Only System Monitor
          </span>
          <h2 className="text-2xl font-extrabold font-heading">
            RAG Pipeline, Vector DB & System Telemetry
          </h2>
          <p className="text-xs sm:text-sm text-white/90">
            Inspect live ChromaDB storage, Gemini latency, database counts, and run isolated RAG verification tests.
          </p>
        </div>

        <button
          type="button"
          onClick={loadMonitor}
          className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold border border-white/25 flex items-center gap-2 transition-colors"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* RAG Monitoring Section */}
      {rag && (
        <section className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            RAG & Gemini Monitoring
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs font-semibold text-slate-500">Processed Documents / Chunks</span>
              <p className="text-2xl font-black text-slate-900 dark:text-white font-heading">
                {rag.total_processed_documents} / {rag.total_stored_chunks}
              </p>
              <p className="text-xs text-slate-500">Collection: {rag.collection_name}</p>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs font-semibold text-slate-500">Vector DB Status</span>
              <p className="text-lg font-extrabold flex items-center gap-1.5 text-slate-900 dark:text-white">
                {rag.vector_db_status === 'connected' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-500" />
                )}
                <span>{rag.vector_db_status}</span>
              </p>
              <p className="text-xs text-slate-500 truncate">Embed: {rag.embedding_model}</p>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs font-semibold text-slate-500">Last Retrieval Telemetry</span>
              <p className="text-2xl font-black text-slate-900 dark:text-white font-heading">
                {rag.retrieval_latency_ms !== null ? `${rag.retrieval_latency_ms} ms` : '—'}
              </p>
              <p className="text-xs text-slate-500">
                Chunks: {rag.retrieved_chunk_count} | Docs: {rag.retrieved_document_ids.length}
              </p>
            </div>

            <div className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-xs font-semibold text-slate-500">Gemini LLM Status</span>
              <p className="text-lg font-extrabold text-slate-900 dark:text-white">
                {rag.gemini_configured ? rag.gemini_response_status : 'Not Configured'}
              </p>
              <p className="text-xs text-slate-500">
                {rag.gemini_model} • {rag.llm_response_latency_ms !== null ? `${rag.llm_response_latency_ms} ms` : '—'}
              </p>
            </div>
          </div>

          {rag.similarity_scores && rag.similarity_scores.length > 0 && (
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs flex flex-wrap items-center gap-3">
              <span className="font-bold text-slate-700 dark:text-slate-300">Latest Similarity Scores:</span>
              {rag.similarity_scores.map((s, idx) => (
                <span key={idx} className="px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 font-mono font-bold">
                  {s}
                </span>
              ))}
              {rag.retrieved_document_ids.length > 0 && (
                <span className="text-slate-500 ml-auto font-mono">
                  Doc IDs: {rag.retrieved_document_ids.join(', ')}
                </span>
              )}
            </div>
          )}
        </section>
      )}

      {/* Database Monitoring Section */}
      {dbMon && (
        <section className="space-y-3">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <Database className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            Database Monitoring
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 block">Status / Dialect</span>
              <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                {dbMon.connection_status} ({dbMon.database_type})
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 block">Users</span>
              <span className="text-xl font-black text-slate-900 dark:text-white">{dbMon.users_count}</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 block">Resumes</span>
              <span className="text-xl font-black text-slate-900 dark:text-white">{dbMon.resumes_count}</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 block">Job Descriptions</span>
              <span className="text-xl font-black text-slate-900 dark:text-white">{dbMon.job_descriptions_count}</span>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <span className="text-xs text-slate-500 block">Interview Sessions</span>
              <span className="text-xl font-black text-slate-900 dark:text-white">{dbMon.interview_sessions_count}</span>
            </div>
          </div>
        </section>
      )}

      {/* RAG Playground */}
      <section className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-5">
        <div className="space-y-1">
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white font-heading flex items-center gap-2">
            <Search className="w-4 h-4 text-teal-600 dark:text-teal-400" />
            Developer RAG Playground (Isolated to Your Admin Account Docs)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Test semantic retrieval, inspect retrieved chunks and similarity scores, view the exact prompt context passed to Gemini, and verify grounded output.
          </p>
        </div>

        <form onSubmit={handleRunPlayground} className="space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              required
              value={testQuestion}
              onChange={(e) => setTestQuestion(e.target.value)}
              placeholder="Ask a question about your uploaded resume/JD (e.g., Which programming languages does the candidate know?)"
              className="flex-1 text-sm p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
            <select
              value={docFilter}
              onChange={(e) => setDocFilter(e.target.value as any)}
              className="text-xs font-semibold p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            >
              <option value="both">Resume + Job Desc</option>
              <option value="resume">Resume Only</option>
              <option value="job_description">Job Desc Only</option>
            </select>
            <input
              type="number"
              min={1}
              max={10}
              value={topK}
              onChange={(e) => setTopK(Number(e.target.value) || 5)}
              className="w-20 text-xs font-semibold p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              title="Top-K Chunks"
            />
            <button
              type="submit"
              disabled={isRunningPlayground}
              className="px-5 py-3 rounded-xl theme-accent-btn text-white font-bold text-xs shadow-sm disabled:opacity-50 shrink-0"
            >
              {isRunningPlayground ? 'Running RAG...' : 'Run RAG Test'}
            </button>
          </div>
        </form>

        {playgroundError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            {playgroundError}
          </div>
        )}

        {playgroundResult && (
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono">
                Retrieval: {playgroundResult.retrieval_latency_ms} ms
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono">
                Gemini ({playgroundResult.model_used}): {playgroundResult.llm_latency_ms} ms
              </span>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono">
                Chunks: {playgroundResult.retrieved_chunks.length}
              </span>
            </div>

            <div className="p-4 rounded-2xl bg-teal-50 dark:bg-teal-500/10 border border-teal-200 dark:border-teal-500/30 space-y-1.5">
              <h4 className="text-xs font-extrabold text-teal-800 dark:text-teal-300 uppercase">
                Final Grounded Gemini Answer
              </h4>
              <p className="text-sm text-slate-800 dark:text-slate-100 whitespace-pre-wrap leading-relaxed">
                {playgroundResult.final_answer}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <h4 className="text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-teal-600" />
                  Retrieved Chunks & Metadata ({playgroundResult.retrieved_chunks.length})
                </h4>
                {playgroundResult.retrieved_chunks.length === 0 ? (
                  <p className="text-xs text-slate-500">No chunks retrieved.</p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {playgroundResult.retrieved_chunks.map((chunk) => (
                      <div
                        key={chunk.chunk_id}
                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]">
                          <span className="font-bold text-teal-700 dark:text-teal-300 truncate">
                            {chunk.citation_source}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-teal-50 dark:bg-teal-500/20 text-teal-700 dark:text-teal-300 font-bold">
                            sim={chunk.similarity_score}
                          </span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 line-clamp-3">{chunk.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2">
                <h4 className="text-xs font-extrabold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                  <FileCode className="w-3.5 h-3.5 text-sky-600" />
                  Exact Context Passed to Gemini
                </h4>
                <pre className="text-[11px] font-mono text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 max-h-64 overflow-y-auto whitespace-pre-wrap">
                  {playgroundResult.context_passed_to_gemini}
                </pre>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Recent Telemetry Log Table */}
      {monitor?.recent_events && monitor.recent_events.length > 0 && (
        <section className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-teal-600" />
            Recent AI & RAG Event Logs
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3">Operation</th>
                  <th className="py-2 pr-3">Model</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 pr-3">Latency</th>
                  <th className="py-2 pr-3">Chunks</th>
                  <th className="py-2">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {monitor.recent_events.map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2 pr-3 font-semibold text-slate-900 dark:text-white">{ev.operation}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600 dark:text-slate-300">{ev.model_name || '—'}</td>
                    <td className="py-2 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          ev.status === 'success'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {ev.status}
                      </span>
                    </td>
                    <td className="py-2 pr-3 font-mono">{ev.latency_ms !== null ? `${ev.latency_ms} ms` : '—'}</td>
                    <td className="py-2 pr-3">{ev.retrieved_chunk_count ?? '—'}</td>
                    <td className="py-2 text-rose-600 dark:text-rose-400 truncate max-w-[220px]">
                      {ev.error_message || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};

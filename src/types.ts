export interface User {
  id: string;
  name: string;
  email: string;
  role?: 'user' | 'admin' | string;
  targetRole?: string;
  targetCompany?: string;
  createdAt: string;
}

export interface DocumentChunk {
  id: string;
  documentId: string;
  documentType: 'resume' | 'job_description';
  content: string;
  pageNumber?: number;
  sectionName?: string;
  embedding?: number[];
  wordCount: number;
}

export interface ResumeDocument {
  id: string;
  userId: string;
  filename: string;
  fileSize: number;
  chunkCount?: number;
  extractedText: string;
  uploadedAt: string;
  chunks: DocumentChunk[];
  skillsExtracted?: string[];
  projectsExtracted?: string[];
  experienceSummary?: string[];
  educationExtracted?: string[];
  missingInfo?: string[];
  experienceYears?: number;
  atsScore?: number | null;
}

export interface JobDescriptionDocument {
  id: string;
  userId: string;
  title: string;
  company?: string;
  chunkCount?: number;
  rawText: string;
  uploadedAt: string;
  chunks: DocumentChunk[];
  requiredSkills?: string[];
  responsibilities?: string[];
  technicalRequirements?: string[];
}

export interface RAGSearchChunkResult {
  chunk: DocumentChunk;
  similarityScore: number;
  citationSource: string;
}

export interface InterviewQuestion {
  id: string;
  sessionId?: string;
  question: string;
  category: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
  ragMode?: 'both' | 'resume' | 'job_description' | 'llm_only';
  ragContextSources: string[];
  retrievedChunks: string[];
  expectedTopics?: string[];
}

export interface QuestionAnswerRecord {
  id: string;
  questionId: string;
  questionText: string;
  category: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
  userAnswer: string;
  accuracyScore: number;
  communicationScore: number;
  overallQuestionScore: number;
  technicalCorrectness: string;
  strengths?: string[];
  weaknesses?: string[];
  missingConcepts: string[];
  detailedFeedback: string;
  improvementTips: string;
  idealSampleAnswer: string;
  citationSources: string[];
  isAiEvaluated?: boolean;
  evaluationStatus?: string;
}

export interface InterviewSession {
  id: string;
  userId: string;
  sessionTitle: string;
  resumeId?: string;
  jobDescriptionId?: string;
  companyName?: string;
  roleName?: string;
  category: string;
  difficulty: 'Easy' | 'Medium' | 'Hard' | string;
  totalQuestionsCount: number;
  completedAt?: string | null;
  status: 'in_progress' | 'completed';
  overallScore?: number | null;
  accuracyAvg?: number | null;
  communicationAvg?: number | null;
  records: QuestionAnswerRecord[];
  strongTopics?: string[];
  weakTopics?: string[];
  studyRecommendations?: string[];
  recommendedQuestions?: string[];
  hiringRecommendation?: string | null;
  confidenceScore?: number;
  createdAt: string;
}

export interface ATSAnalysisResult {
  atsScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  formattingScore: number;
  keywordMatchPercentage: number;
  strengths: string[];
  weaknesses: string[];
  actionableRecommendations: string[];
}

export interface DashboardStats {
  userName?: string;
  targetRole?: string;
  targetCompany?: string;
  totalInterviews: number;
  totalSessions?: number;
  totalQuestionsAnswered?: number;
  averageScore: number;
  atsScore?: number | null;
  hasResume?: boolean;
  latestResumeName?: string | null;
  latestResumeDate?: string | null;
  hasJobDescription?: boolean;
  latestJobTitle?: string | null;
  latestJobCompany?: string | null;
  indexedChunksCount?: number;
  preparationProgress?: number;
  strongTopics: { name: string; score: number; attempts?: number }[];
  weakTopics: { name: string; score: number; attempts?: number }[];
  recommendedQuestions?: string[];
  recentSessions: InterviewSession[];
  scoreTrend: { date: string; score: number; label: string }[];
}

export interface CompanyPrepModule {
  company: string;
  logoUrl?: string;
  tagline: string;
  keyValues: string[];
  commonFocusAreas: string[];
  sampleQuestions: { question: string; category: string; difficulty: string }[];
}

export interface AdminMonitorData {
  rag_monitoring: {
    total_processed_documents: number;
    total_stored_chunks: number;
    distinct_vector_documents: number;
    embedding_model: string;
    embedding_dimension: number | null;
    vector_db_status: string;
    vector_db_error?: string | null;
    collection_name: string;
    retrieval_latency_ms: number | null;
    retrieved_chunk_count: number;
    retrieved_document_ids: string[];
    similarity_scores: number[];
    gemini_configured: boolean;
    gemini_model: string;
    gemini_response_status: string;
    llm_response_latency_ms: number | null;
  };
  database_monitoring: {
    connection_status: string;
    database_type: string;
    users_count: number;
    resumes_count: number;
    job_descriptions_count: number;
    interview_sessions_count: number;
    database_error?: string | null;
    recent_ai_errors: {
      id: string;
      operation: string;
      model_name?: string | null;
      error_message?: string | null;
      created_at: string;
    }[];
  };
  recent_events: {
    id: string;
    operation: string;
    model_name?: string | null;
    status: string;
    latency_ms?: number | null;
    retrieved_chunk_count?: number | null;
    retrieved_doc_ids?: string[] | null;
    similarity_scores?: number[] | null;
    prompt_tokens?: number | null;
    output_tokens?: number | null;
    error_message?: string | null;
    created_at: string;
  }[];
}

export interface RagPlaygroundResult {
  question: string;
  retrieval_latency_ms: number;
  llm_latency_ms: number;
  model_used: string;
  embedding_model: string;
  retrieved_chunks: {
    chunk_id: string;
    document_id: string;
    document_type: string;
    source: string;
    page_number: number;
    citation_source: string;
    similarity_score: number;
    content: string;
  }[];
  context_passed_to_gemini: string;
  final_answer: string;
}

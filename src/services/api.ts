import {
  User,
  ResumeDocument,
  JobDescriptionDocument,
  InterviewQuestion,
  QuestionAnswerRecord,
  InterviewSession,
  ATSAnalysisResult,
  DashboardStats,
  AdminMonitorData,
  RagPlaygroundResult,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const getToken = () => localStorage.getItem('ai_interview_token');

const getAuthHeaders = () => {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
};

async function parseResponse<T>(res: Response, fallbackMessage: string): Promise<T> {
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }

  if (res.status === 401) {
    localStorage.removeItem('ai_interview_token');
    window.dispatchEvent(new Event('auth:unauthorized'));
  }

  if (!res.ok) {
    const message = json?.detail || json?.error || json?.message || fallbackMessage;
    throw new Error(message);
  }
  return json as T;
}

function mapUser(raw: any): User {
  return {
    id: raw.id,
    name: raw.name || raw.full_name || raw.email?.split('@')[0] || 'User',
    email: raw.email,
    role: raw.role || 'user',
    targetRole: raw.target_role ?? raw.targetRole,
    targetCompany: raw.target_company ?? raw.targetCompany,
    createdAt: raw.created_at ?? raw.createdAt ?? new Date().toISOString(),
  };
}

function mapChunks(rawChunks: any[]): any[] {
  if (!Array.isArray(rawChunks)) return [];
  return rawChunks.map((c: any) => ({
    id: c.id,
    documentId: c.document_id ?? c.documentId,
    documentType: c.document_type ?? c.documentType,
    content: c.content,
    pageNumber: c.page_number ?? c.pageNumber ?? 1,
    sectionName: c.section_name ?? c.sectionName ?? '',
    wordCount: c.word_count ?? c.wordCount ?? 0,
  }));
}

function mapResume(raw: any): ResumeDocument {
  return {
    id: raw.id,
    userId: raw.user_id,
    filename: raw.filename,
    fileSize: raw.file_size || 0,
    chunkCount: raw.chunk_count || 0,
    extractedText: raw.extracted_text || '',
    uploadedAt: raw.uploaded_at,
    chunks: mapChunks(raw.chunks),
    skillsExtracted: raw.skills_extracted || [],
    projectsExtracted: raw.projects_extracted || [],
    experienceSummary: raw.experience_summary || [],
    educationExtracted: raw.education_extracted || [],
    missingInfo: raw.missing_info || [],
    atsScore: raw.ats_score ?? null,
  };
}

function mapJobDescription(raw: any): JobDescriptionDocument {
  return {
    id: raw.id,
    userId: raw.user_id,
    title: raw.title,
    company: raw.company,
    chunkCount: raw.chunk_count || 0,
    rawText: raw.raw_text || '',
    uploadedAt: raw.uploaded_at,
    chunks: mapChunks(raw.chunks),
    requiredSkills: raw.required_skills || [],
    responsibilities: raw.responsibilities || [],
    technicalRequirements: raw.technical_requirements || [],
  };
}

export const api = {
  async register(data: {
    name: string;
    email: string;
    password: string;
    targetRole?: string;
    targetCompany?: string;
  }): Promise<{ token: string; user: User }> {
    const res = await fetch(`${API_BASE}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: data.name,
        email: data.email,
        password: data.password,
        target_role: data.targetRole,
        target_company: data.targetCompany,
      }),
    });
    const json = await parseResponse<any>(res, 'Registration failed');
    return {
      token: json.access_token,
      user: mapUser(json.user),
    };
  },

  async login(data: { email: string; password: string }): Promise<{ token: string; user: User }> {
    const res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await parseResponse<any>(res, 'Invalid email or password');
    return {
      token: json.access_token,
      user: mapUser(json.user),
    };
  },

  async getMe(): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/me`, {
      headers: getAuthHeaders(),
    });
    const json = await parseResponse<any>(res, 'Failed to fetch user profile');
    return mapUser(json);
  },

  async logout(): Promise<void> {
    const token = getToken();
    if (!token) return;
    await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      headers: getAuthHeaders(),
    }).catch(() => {});
  },

  async forgotPassword(email: string): Promise<{ message: string }> {
    const res = await fetch(`${API_BASE}/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    return parseResponse<{ message: string }>(res, 'Failed to request password recovery');
  },

  async updateProfile(data: {
    name?: string;
    targetRole?: string;
    targetCompany?: string;
    bio?: string;
    experienceYears?: number;
  }): Promise<User> {
    const res = await fetch(`${API_BASE}/auth/me`, {
      method: 'PATCH',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        name: data.name,
        target_role: data.targetRole,
        target_company: data.targetCompany,
        bio: data.bio,
        experience_years: data.experienceYears,
      }),
    });
    const json = await parseResponse<any>(res, 'Failed to update profile');
    return mapUser(json);
  },

  async getCurrentDocuments(): Promise<{
    hasResume: boolean;
    hasJobDescription: boolean;
    resume: ResumeDocument | null;
    jobDescription: JobDescriptionDocument | null;
  }> {
    const res = await fetch(`${API_BASE}/documents/current`, {
      headers: getAuthHeaders(),
    });
    const json = await parseResponse<any>(res, 'Failed to load current documents');
    return {
      hasResume: Boolean(json.has_resume),
      hasJobDescription: Boolean(json.has_job_description),
      resume: json.resume ? mapResume(json.resume) : null,
      jobDescription: json.job_description ? mapJobDescription(json.job_description) : null,
    };
  },

  async uploadResume(
    file?: File,
    rawText?: string
  ): Promise<{ message: string; resume: ResumeDocument; chunkCount: number }> {
    const formData = new FormData();
    if (file) formData.append('file', file);
    if (rawText) formData.append('raw_text', rawText);

    const token = getToken();
    const res = await fetch(`${API_BASE}/resume/upload`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    });

    const json = await parseResponse<any>(res, 'Failed to process resume');
    const resume = mapResume(json);
    return {
      message: 'Resume extracted, embedded, and stored in ChromaDB.',
      resume,
      chunkCount: resume.chunkCount || 0,
    };
  },

  async uploadJobDescription(data: {
    file?: File;
    rawText?: string;
    title?: string;
    company?: string;
  }): Promise<{ message: string; jobDescription: JobDescriptionDocument; chunkCount: number }> {
    const formData = new FormData();
    if (data.file) formData.append('file', data.file);
    if (data.rawText) formData.append('raw_text', data.rawText);
    if (data.title) formData.append('title', data.title);
    if (data.company) formData.append('company', data.company);

    const token = getToken();
    const res = await fetch(`${API_BASE}/job/upload`, {
      method: 'POST',
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: formData,
    });

    const json = await parseResponse<any>(res, 'Failed to process Job Description');
    const jd = mapJobDescription(json);
    return {
      message: 'Job Description analyzed, embedded, and stored in ChromaDB.',
      jobDescription: jd,
      chunkCount: jd.chunkCount || 0,
    };
  },

  async generateQuestions(params: {
    category: string;
    difficulty: string;
    count?: number;
    customTopic?: string;
    ragMode?: 'both' | 'resume' | 'job_description' | 'llm_only';
    sessionId?: string;
  }): Promise<{
    message: string;
    sessionId: string;
    ragMode: 'both' | 'resume' | 'job_description' | 'llm_only';
    topChunksRetrieved: { source: string; similarityScore: number; snippet: string }[];
    questions: InterviewQuestion[];
  }> {
    const query = params.sessionId ? `?session_id=${encodeURIComponent(params.sessionId)}` : '';
    const res = await fetch(`${API_BASE}/interview/question${query}`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        category: params.category,
        difficulty: params.difficulty,
        count: params.count || 3,
        custom_topic: params.customTopic || '',
        rag_mode: params.ragMode || 'both',
      }),
    });
    const json = await parseResponse<any>(res, 'Failed to generate questions');

    const mappedQuestions: InterviewQuestion[] = (json.questions || []).map((q: any) => ({
      id: q.id,
      sessionId: q.session_id,
      question: q.question_text,
      category: q.category,
      difficulty: q.difficulty,
      ragMode: q.rag_mode,
      ragContextSources: q.rag_citations || [],
      retrievedChunks: q.retrieved_chunks || [],
      expectedTopics: q.expected_topics || [],
    }));

    return {
      message: 'Questions generated using RAG retrieval and Gemini.',
      sessionId: json.session_id,
      ragMode: json.rag_mode,
      topChunksRetrieved: (json.top_chunks_retrieved || []).map((c: any) => ({
        source: c.source,
        similarityScore: c.similarity_score,
        snippet: c.snippet,
      })),
      questions: mappedQuestions,
    };
  },

  async evaluateAnswer(params: {
    questionId: string;
    questionText: string;
    userAnswer: string;
    category?: string;
    difficulty?: string;
    expectedTopics?: string[];
  }): Promise<{ message: string; evaluation: QuestionAnswerRecord; followupQuestion?: string }> {
    const res = await fetch(`${API_BASE}/interview/answer`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        question_id: params.questionId,
        user_answer: params.userAnswer,
      }),
    });
    const json = await parseResponse<any>(res, 'Failed to evaluate answer');

    return {
      message: 'Answer evaluated by Gemini.',
      followupQuestion: json.followup_question || undefined,
      evaluation: {
        id: json.id,
        questionId: json.question_id,
        questionText: json.question_text || params.questionText,
        category: json.category || params.category || 'Technical',
        difficulty: json.difficulty || params.difficulty || 'Medium',
        userAnswer: json.user_answer || params.userAnswer,
        accuracyScore: json.accuracy_score,
        communicationScore: json.communication_score,
        overallQuestionScore: json.overall_score,
        technicalCorrectness: json.technical_correctness || 'Evaluated',
        strengths: json.strengths || [],
        weaknesses: json.weaknesses || [],
        missingConcepts: json.missing_concepts || [],
        detailedFeedback: json.feedback || '',
        improvementTips: json.improvement_tips || '',
        idealSampleAnswer: json.ideal_sample_answer || '',
        citationSources: json.citation_sources || [],
        isAiEvaluated: json.is_ai_evaluated,
        evaluationStatus: json.evaluation_status,
      },
    };
  },

  async getAtsScore(): Promise<{
    message: string;
    resumeName: string;
    jobTitle: string;
    company: string;
    report: ATSAnalysisResult;
  }> {
    const res = await fetch(`${API_BASE}/ats-score`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    const json = await parseResponse<any>(res, 'Failed to compute ATS score');
    return {
      message: 'ATS report computed.',
      resumeName: json.resume_name,
      jobTitle: json.job_title,
      company: json.company,
      report: {
        atsScore: json.ats_score,
        formattingScore: json.formatting_score,
        keywordMatchPercentage: json.keyword_match_percentage,
        matchedSkills: json.matched_skills || [],
        missingSkills: json.missing_skills || [],
        strengths: json.strengths || [],
        weaknesses: json.weaknesses || [],
        actionableRecommendations: json.actionable_recommendations || [],
      },
    };
  },

  async saveSession(sessionData: {
    sessionId: string;
    sessionTitle?: string;
    companyName?: string;
    roleName?: string;
  }): Promise<{ message: string; session: InterviewSession }> {
    const res = await fetch(`${API_BASE}/interview/sessions/complete`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        session_id: sessionData.sessionId,
        session_title: sessionData.sessionTitle,
        company_name: sessionData.companyName,
        role_name: sessionData.roleName,
      }),
    });
    const json = await parseResponse<InterviewSession>(res, 'Failed to finalize session report');
    return {
      message: 'Interview report generated and saved.',
      session: json,
    };
  },

  async getDashboard(): Promise<DashboardStats> {
    const res = await fetch(`${API_BASE}/dashboard`, {
      headers: getAuthHeaders(),
    });
    return parseResponse<DashboardStats>(res, 'Failed to fetch dashboard data');
  },

  async getHistory(): Promise<{ sessions: InterviewSession[] }> {
    const res = await fetch(`${API_BASE}/interview/history`, {
      headers: getAuthHeaders(),
    });
    return parseResponse<{ sessions: InterviewSession[] }>(res, 'Failed to fetch interview history');
  },

  async getSessionById(id: string): Promise<{ session: InterviewSession }> {
    const res = await fetch(`${API_BASE}/interview/sessions/${encodeURIComponent(id)}`, {
      headers: getAuthHeaders(),
    });
    return parseResponse<{ session: InterviewSession }>(res, 'Failed to fetch session details');
  },

  async getResumes(): Promise<ResumeDocument[]> {
    const res = await fetch(`${API_BASE}/resume`, {
      headers: getAuthHeaders(),
    });
    const json = await parseResponse<any>(res, 'Failed to fetch uploaded resumes');
    return (json.resumes || []).map(mapResume);
  },

  async deleteResume(resumeId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/resume/${encodeURIComponent(resumeId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    await parseResponse<any>(res, 'Failed to delete resume');
  },

  async getJobDescriptions(): Promise<JobDescriptionDocument[]> {
    const res = await fetch(`${API_BASE}/job`, {
      headers: getAuthHeaders(),
    });
    const json = await parseResponse<any>(res, 'Failed to fetch job descriptions');
    return (json.job_descriptions || []).map(mapJobDescription);
  },

  async updateJobDescription(
    jdId: string,
    data: { title?: string; company?: string; rawText?: string }
  ): Promise<JobDescriptionDocument> {
    const res = await fetch(`${API_BASE}/job/${encodeURIComponent(jdId)}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        title: data.title,
        company: data.company,
        raw_text: data.rawText,
      }),
    });
    const json = await parseResponse<any>(res, 'Failed to update job description');
    return mapJobDescription(json);
  },

  async deleteJobDescription(jdId: string): Promise<void> {
    const res = await fetch(`${API_BASE}/job/${encodeURIComponent(jdId)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    await parseResponse<any>(res, 'Failed to delete job description');
  },

  async getSessionQuestions(sessionId: string): Promise<InterviewQuestion[]> {
    const res = await fetch(`${API_BASE}/interview/sessions/${encodeURIComponent(sessionId)}/questions`, {
      headers: getAuthHeaders(),
    });
    const json = await parseResponse<any>(res, 'Failed to fetch session questions');
    return (json.questions || []).map((q: any) => ({
      id: q.id,
      sessionId: q.session_id,
      question: q.question_text,
      category: q.category,
      difficulty: q.difficulty,
      ragMode: q.rag_mode,
      ragContextSources: q.rag_citations || [],
      retrievedChunks: q.retrieved_chunks || [],
      expectedTopics: q.expected_topics || [],
    }));
  },

  async getAdminMonitor(): Promise<AdminMonitorData> {
    const res = await fetch(`${API_BASE}/admin/monitor`, {
      headers: getAuthHeaders(),
    });
    return parseResponse<AdminMonitorData>(res, 'Failed to load admin system monitor');
  },

  async runRagPlayground(params: {
    question: string;
    docTypeFilter?: 'both' | 'resume' | 'job_description';
    topK?: number;
  }): Promise<RagPlaygroundResult> {
    const res = await fetch(`${API_BASE}/admin/rag-playground`, {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        question: params.question,
        doc_type_filter: params.docTypeFilter || 'both',
        top_k: params.topK || 5,
      }),
    });
    return parseResponse<RagPlaygroundResult>(res, 'RAG Playground execution failed');
  },
};

from datetime import datetime
from typing import List, Optional, Any, Dict
from pydantic import BaseModel, EmailStr, Field, ConfigDict


# --- Auth Schemas ---
class UserRegister(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    email: EmailStr
    password: str = Field(..., min_length=6, max_length=128)
    target_role: Optional[str] = Field(default="Full Stack Engineer", max_length=150)
    target_company: Optional[str] = Field(default="Tech Company", max_length=150)


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class UserProfileUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    target_role: Optional[str] = Field(default=None, max_length=150)
    target_company: Optional[str] = Field(default=None, max_length=150)
    bio: Optional[str] = Field(default=None, max_length=2000)
    phone: Optional[str] = Field(default=None, max_length=50)
    linkedin_url: Optional[str] = Field(default=None, max_length=255)
    experience_years: Optional[int] = Field(default=None, ge=0, le=60)


class UserResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    name: str
    email: str
    role: str = "user"
    target_role: Optional[str] = None
    target_company: Optional[str] = None
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    name: str
    email: str
    role: str = "user"
    user: UserResponse


# --- Resume & Job Description Schemas ---
class DocumentChunkPreview(BaseModel):
    id: str
    document_id: str
    document_type: str
    content: str
    page_number: int = 1
    section_name: str = ""
    word_count: int = 0


class ResumeResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    filename: str
    file_size: int = 0
    chunk_count: int = 0
    extracted_text: Optional[str] = None
    skills_extracted: List[str] = []
    projects_extracted: List[str] = []
    experience_summary: List[str] = []
    education_extracted: List[str] = []
    missing_info: List[str] = []
    ats_score: Optional[float] = None
    chunks: List[DocumentChunkPreview] = []
    uploaded_at: datetime


class JDResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    title: str
    company: Optional[str] = None
    chunk_count: int = 0
    raw_text: Optional[str] = None
    required_skills: List[str] = []
    responsibilities: List[str] = []
    technical_requirements: List[str] = []
    chunks: List[DocumentChunkPreview] = []
    uploaded_at: datetime


class JDUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    company: Optional[str] = Field(default=None, max_length=255)
    raw_text: Optional[str] = Field(default=None, min_length=20)


class ATSReportResponse(BaseModel):
    resume_name: str
    job_title: str
    company: str
    ats_score: float
    formatting_score: float
    keyword_match_percentage: float
    matched_skills: List[str]
    missing_skills: List[str]
    strengths: List[str]
    weaknesses: List[str]
    actionable_recommendations: List[str]


class SkillGapResponse(BaseModel):
    match_percentage: float
    matched_skills: List[str]
    missing_skills: List[str]
    learning_priority: List[str]


# --- Question & Interview Schemas ---
class QuestionGenerateRequest(BaseModel):
    category: str = Field(default="System Design", min_length=1, max_length=100)
    difficulty: str = Field(default="Medium", min_length=1, max_length=32)
    count: int = Field(default=3, ge=1, le=20)
    custom_topic: Optional[str] = Field(default="", max_length=1000)
    rag_mode: str = Field(default="both")  # both | resume | job_description | llm_only


class RetrievedChunkPreview(BaseModel):
    chunk_id: str
    document_id: str
    document_type: str
    source: str
    similarity_score: float
    snippet: str


class QuestionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    session_id: str
    question_text: str
    category: str
    difficulty: str
    rag_mode: str = "both"
    expected_topics: List[str] = []
    rag_citations: List[str] = []
    retrieved_chunks: List[str] = []


class QuestionBatchResponse(BaseModel):
    session_id: str
    rag_mode: str
    top_chunks_retrieved: List[RetrievedChunkPreview] = []
    questions: List[QuestionResponse]


class AnswerSubmitRequest(BaseModel):
    question_id: str
    user_answer: str = Field(..., min_length=1, max_length=15000)


class AnswerEvaluationResponse(BaseModel):
    id: str
    question_id: str
    question_text: str
    category: str
    difficulty: str
    user_answer: str
    accuracy_score: float
    communication_score: float
    overall_score: float
    technical_correctness: str
    strengths: List[str] = []
    weaknesses: List[str] = []
    missing_concepts: List[str] = []
    feedback: str
    improvement_tips: str
    ideal_sample_answer: str
    followup_question: Optional[str] = None
    citation_sources: List[str] = []
    is_ai_evaluated: bool = True
    evaluation_status: str = "evaluated"


class SessionCreateRequest(BaseModel):
    session_title: str = Field(..., min_length=1, max_length=255)
    category: str = Field(..., min_length=1, max_length=100)
    difficulty: str = Field(default="Medium", max_length=32)
    company_name: Optional[str] = Field(default=None, max_length=150)
    role_name: Optional[str] = Field(default=None, max_length=150)


class SessionCompleteRequest(BaseModel):
    session_id: Optional[str] = None
    session_title: Optional[str] = Field(default=None, max_length=255)
    company_name: Optional[str] = Field(default=None, max_length=150)
    role_name: Optional[str] = Field(default=None, max_length=150)


class SessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    user_id: str
    session_title: str
    company_name: Optional[str] = None
    role_name: Optional[str] = None
    category: str
    difficulty: str
    status: str
    overall_score: Optional[float] = None
    accuracy_avg: Optional[float] = None
    communication_avg: Optional[float] = None
    created_at: datetime
    completed_at: Optional[datetime] = None


# --- Admin RAG Playground Schemas ---
class RagPlaygroundRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=2000)
    doc_type_filter: str = Field(default="both")  # both | resume | job_description
    top_k: int = Field(default=5, ge=1, le=10)


class RagPlaygroundResponse(BaseModel):
    question: str
    retrieval_latency_ms: float
    llm_latency_ms: float
    model_used: str
    embedding_model: str
    retrieved_chunks: List[Dict[str, Any]]
    context_passed_to_gemini: str
    final_answer: str

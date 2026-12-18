from datetime import datetime
import uuid
from sqlalchemy import (
    Column,
    String,
    Integer,
    Float,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    JSON,
    Index,
    CheckConstraint,
)
from sqlalchemy.orm import relationship
from backend.api.database.session import Base


def generate_uuid() -> str:
    return str(uuid.uuid4())


class User(Base):
    __tablename__ = "users"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=True)
    role = Column(String(32), nullable=False, default="user", index=True)  # user | admin
    is_active = Column(Boolean, nullable=False, default=True)
    target_role = Column(String(150), nullable=True)
    target_company = Column(String(150), nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    profile = relationship("Profile", back_populates="user", uselist=False, cascade="all, delete-orphan")
    resumes = relationship("Resume", back_populates="user", cascade="all, delete-orphan")
    job_descriptions = relationship("JobDescription", back_populates="user", cascade="all, delete-orphan")
    interview_sessions = relationship("InterviewSession", back_populates="user", cascade="all, delete-orphan")


class Profile(Base):
    __tablename__ = "profiles"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    bio = Column(Text, nullable=True)
    phone = Column(String(50), nullable=True)
    linkedin_url = Column(String(255), nullable=True)
    experience_years = Column(Integer, nullable=False, default=0)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="profile")


class Resume(Base):
    __tablename__ = "resumes"
    __table_args__ = (
        Index("ix_resumes_user_uploaded", "user_id", "uploaded_at"),
    )

    id = Column(String(64), primary_key=True, default=generate_uuid)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    filename = Column(String(255), nullable=False)
    file_size = Column(Integer, nullable=False, default=0)
    chunk_count = Column(Integer, nullable=False, default=0)
    extracted_text = Column(Text, nullable=False)
    skills_extracted = Column(JSON, nullable=True)
    projects_extracted = Column(JSON, nullable=True)
    experience_summary = Column(JSON, nullable=True)
    education_extracted = Column(JSON, nullable=True)
    missing_info = Column(JSON, nullable=True)
    ats_score = Column(Float, nullable=True)
    uploaded_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="resumes")


class JobDescription(Base):
    __tablename__ = "job_descriptions"
    __table_args__ = (
        Index("ix_jds_user_uploaded", "user_id", "uploaded_at"),
    )

    id = Column(String(64), primary_key=True, default=generate_uuid)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    company = Column(String(255), nullable=True)
    chunk_count = Column(Integer, nullable=False, default=0)
    raw_text = Column(Text, nullable=False)
    required_skills = Column(JSON, nullable=True)
    responsibilities = Column(JSON, nullable=True)
    technical_requirements = Column(JSON, nullable=True)
    uploaded_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="job_descriptions")


class InterviewSession(Base):
    __tablename__ = "interview_sessions"
    __table_args__ = (
        Index("ix_sessions_user_created", "user_id", "created_at"),
        CheckConstraint("overall_score IS NULL OR (overall_score >= 0 AND overall_score <= 100)", name="ck_session_score_range"),
    )

    id = Column(String(64), primary_key=True, default=generate_uuid)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    resume_id = Column(String(64), ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True)
    job_description_id = Column(String(64), ForeignKey("job_descriptions.id", ondelete="SET NULL"), nullable=True)
    session_title = Column(String(255), nullable=False)
    company_name = Column(String(150), nullable=True)
    role_name = Column(String(150), nullable=True)
    category = Column(String(100), nullable=False)
    difficulty = Column(String(32), nullable=False)
    status = Column(String(32), nullable=False, default="in_progress")  # in_progress | completed
    overall_score = Column(Float, nullable=True)
    accuracy_avg = Column(Float, nullable=True)
    communication_avg = Column(Float, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    user = relationship("User", back_populates="interview_sessions")
    questions = relationship("Question", back_populates="session", cascade="all, delete-orphan")
    report = relationship("Report", back_populates="session", uselist=False, cascade="all, delete-orphan")


class Question(Base):
    __tablename__ = "questions"
    __table_args__ = (
        Index("ix_questions_session_order", "session_id", "order_index"),
    )

    id = Column(String(64), primary_key=True, default=generate_uuid)
    session_id = Column(String(64), ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    order_index = Column(Integer, nullable=False, default=0)
    question_text = Column(Text, nullable=False)
    category = Column(String(100), nullable=False)
    difficulty = Column(String(32), nullable=False)
    rag_mode = Column(String(32), nullable=False, default="both")
    expected_topics = Column(JSON, nullable=True)
    rag_citations = Column(JSON, nullable=True)
    retrieved_chunks = Column(JSON, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    session = relationship("InterviewSession", back_populates="questions")
    answer = relationship("Answer", back_populates="question", uselist=False, cascade="all, delete-orphan")


class Answer(Base):
    __tablename__ = "answers"
    __table_args__ = (
        CheckConstraint("overall_score >= 0 AND overall_score <= 100", name="ck_answer_score_range"),
    )

    id = Column(String(64), primary_key=True, default=generate_uuid)
    question_id = Column(String(64), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    user_answer = Column(Text, nullable=False)
    accuracy_score = Column(Float, nullable=False, default=0.0)
    communication_score = Column(Float, nullable=False, default=0.0)
    overall_score = Column(Float, nullable=False, default=0.0)
    technical_correctness = Column(String(100), nullable=True)
    missing_concepts = Column(JSON, nullable=True)
    feedback = Column(Text, nullable=True)
    improvement_tips = Column(Text, nullable=True)
    ideal_sample_answer = Column(Text, nullable=True)
    is_ai_evaluated = Column(Boolean, nullable=False, default=True)
    evaluation_status = Column(String(32), nullable=False, default="evaluated")  # evaluated | ai_unavailable
    submitted_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    question = relationship("Question", back_populates="answer")


class Report(Base):
    __tablename__ = "reports"

    id = Column(String(64), primary_key=True, default=generate_uuid)
    session_id = Column(String(64), ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False, unique=True, index=True)
    user_id = Column(String(64), ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    overall_score = Column(Float, nullable=False)
    accuracy_avg = Column(Float, nullable=False)
    communication_avg = Column(Float, nullable=False)
    strong_areas = Column(JSON, nullable=True)
    weak_areas = Column(JSON, nullable=True)
    learning_roadmap = Column(JSON, nullable=True)
    recommended_questions = Column(JSON, nullable=True)
    hiring_recommendation = Column(String(64), nullable=True)
    is_ai_generated = Column(Boolean, nullable=False, default=True)
    generated_at = Column(DateTime, nullable=False, default=datetime.utcnow)
    updated_at = Column(DateTime, nullable=False, default=datetime.utcnow, onupdate=datetime.utcnow)

    session = relationship("InterviewSession", back_populates="report")


class AIEventLog(Base):
    __tablename__ = "ai_event_logs"
    __table_args__ = (
        Index("ix_ai_logs_created", "created_at"),
    )

    id = Column(String(64), primary_key=True, default=generate_uuid)
    operation = Column(String(64), nullable=False)  # embedding | retrieval | generate_questions | evaluate_answer | generate_report | ats_analysis
    model_name = Column(String(128), nullable=True)
    status = Column(String(32), nullable=False)  # success | error | degraded
    latency_ms = Column(Float, nullable=True)
    retrieved_chunk_count = Column(Integer, nullable=True)
    retrieved_doc_ids = Column(JSON, nullable=True)
    similarity_scores = Column(JSON, nullable=True)
    prompt_tokens = Column(Integer, nullable=True)
    output_tokens = Column(Integer, nullable=True)
    error_message = Column(Text, nullable=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

"""Initial schema & non-destructive column upgrades for InterviewPrep v2.0

Revision ID: 0001_v2_schema
Revises:
Create Date: 2026-12-10
"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy import inspect

revision: str = "0001_v2_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _existing_tables(bind) -> set[str]:
    return set(inspect(bind).get_table_names())


def _existing_columns(bind, table_name: str) -> set[str]:
    return {col["name"] for col in inspect(bind).get_columns(table_name)}


def _add_column_if_missing(bind, table_name: str, column: sa.Column) -> None:
    if column.name not in _existing_columns(bind, table_name):
        with op.batch_alter_table(table_name) as batch_op:
            batch_op.add_column(column)


def upgrade() -> None:
    bind = op.get_bind()
    tables = _existing_tables(bind)

    if "users" not in tables:
        op.create_table(
            "users",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("email", sa.String(255), nullable=False, unique=True),
            sa.Column("password_hash", sa.String(255), nullable=False),
            sa.Column("full_name", sa.String(150), nullable=True),
            sa.Column("role", sa.String(32), nullable=False, server_default="user"),
            sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("target_role", sa.String(150), nullable=True),
            sa.Column("target_company", sa.String(150), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_users_email", "users", ["email"], unique=True)
        op.create_index("ix_users_role", "users", ["role"])
    else:
        _add_column_if_missing(bind, "users", sa.Column("role", sa.String(32), nullable=False, server_default="user"))
        _add_column_if_missing(bind, "users", sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true()))
        _add_column_if_missing(bind, "users", sa.Column("updated_at", sa.DateTime(), nullable=True))

    if "profiles" not in tables:
        op.create_table(
            "profiles",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True),
            sa.Column("bio", sa.Text(), nullable=True),
            sa.Column("phone", sa.String(50), nullable=True),
            sa.Column("linkedin_url", sa.String(255), nullable=True),
            sa.Column("experience_years", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
        )
    else:
        _add_column_if_missing(bind, "profiles", sa.Column("created_at", sa.DateTime(), nullable=True))
        _add_column_if_missing(bind, "profiles", sa.Column("updated_at", sa.DateTime(), nullable=True))

    if "resumes" not in tables:
        op.create_table(
            "resumes",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("filename", sa.String(255), nullable=False),
            sa.Column("file_size", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("chunk_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("extracted_text", sa.Text(), nullable=False),
            sa.Column("skills_extracted", sa.JSON(), nullable=True),
            sa.Column("projects_extracted", sa.JSON(), nullable=True),
            sa.Column("experience_summary", sa.JSON(), nullable=True),
            sa.Column("education_extracted", sa.JSON(), nullable=True),
            sa.Column("missing_info", sa.JSON(), nullable=True),
            sa.Column("ats_score", sa.Float(), nullable=True),
            sa.Column("uploaded_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_resumes_user_uploaded", "resumes", ["user_id", "uploaded_at"])
    else:
        for col in [
            sa.Column("file_size", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("chunk_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("projects_extracted", sa.JSON(), nullable=True),
            sa.Column("experience_summary", sa.JSON(), nullable=True),
            sa.Column("education_extracted", sa.JSON(), nullable=True),
            sa.Column("missing_info", sa.JSON(), nullable=True),
            sa.Column("ats_score", sa.Float(), nullable=True),
            sa.Column("updated_at", sa.DateTime(), nullable=True),
        ]:
            _add_column_if_missing(bind, "resumes", col)

    if "job_descriptions" not in tables:
        op.create_table(
            "job_descriptions",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("title", sa.String(255), nullable=False),
            sa.Column("company", sa.String(255), nullable=True),
            sa.Column("chunk_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("raw_text", sa.Text(), nullable=False),
            sa.Column("required_skills", sa.JSON(), nullable=True),
            sa.Column("responsibilities", sa.JSON(), nullable=True),
            sa.Column("technical_requirements", sa.JSON(), nullable=True),
            sa.Column("uploaded_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_jds_user_uploaded", "job_descriptions", ["user_id", "uploaded_at"])
    else:
        for col in [
            sa.Column("chunk_count", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("responsibilities", sa.JSON(), nullable=True),
            sa.Column("technical_requirements", sa.JSON(), nullable=True),
            sa.Column("updated_at", sa.DateTime(), nullable=True),
        ]:
            _add_column_if_missing(bind, "job_descriptions", col)

    if "interview_sessions" not in tables:
        op.create_table(
            "interview_sessions",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
            sa.Column("resume_id", sa.String(64), sa.ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True),
            sa.Column("job_description_id", sa.String(64), sa.ForeignKey("job_descriptions.id", ondelete="SET NULL"), nullable=True),
            sa.Column("session_title", sa.String(255), nullable=False),
            sa.Column("company_name", sa.String(150), nullable=True),
            sa.Column("role_name", sa.String(150), nullable=True),
            sa.Column("category", sa.String(100), nullable=False),
            sa.Column("difficulty", sa.String(32), nullable=False),
            sa.Column("status", sa.String(32), nullable=False, server_default="in_progress"),
            sa.Column("overall_score", sa.Float(), nullable=True),
            sa.Column("accuracy_avg", sa.Float(), nullable=True),
            sa.Column("communication_avg", sa.Float(), nullable=True),
            sa.Column("completed_at", sa.DateTime(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_sessions_user_created", "interview_sessions", ["user_id", "created_at"])
    else:
        for col in [
            sa.Column("resume_id", sa.String(64), nullable=True),
            sa.Column("job_description_id", sa.String(64), nullable=True),
            sa.Column("company_name", sa.String(150), nullable=True),
            sa.Column("role_name", sa.String(150), nullable=True),
            sa.Column("accuracy_avg", sa.Float(), nullable=True),
            sa.Column("communication_avg", sa.Float(), nullable=True),
            sa.Column("completed_at", sa.DateTime(), nullable=True),
            sa.Column("updated_at", sa.DateTime(), nullable=True),
        ]:
            _add_column_if_missing(bind, "interview_sessions", col)

    if "questions" not in tables:
        op.create_table(
            "questions",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("session_id", sa.String(64), sa.ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False),
            sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
            sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("question_text", sa.Text(), nullable=False),
            sa.Column("category", sa.String(100), nullable=False),
            sa.Column("difficulty", sa.String(32), nullable=False),
            sa.Column("rag_mode", sa.String(32), nullable=False, server_default="both"),
            sa.Column("expected_topics", sa.JSON(), nullable=True),
            sa.Column("rag_citations", sa.JSON(), nullable=True),
            sa.Column("retrieved_chunks", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_questions_session_order", "questions", ["session_id", "order_index"])
    else:
        for col in [
            sa.Column("user_id", sa.String(64), nullable=True),
            sa.Column("order_index", sa.Integer(), nullable=False, server_default="0"),
            sa.Column("retrieved_chunks", sa.JSON(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=True),
        ]:
            _add_column_if_missing(bind, "questions", col)

    if "answers" not in tables:
        op.create_table(
            "answers",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("question_id", sa.String(64), sa.ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, unique=True),
            sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
            sa.Column("user_answer", sa.Text(), nullable=False),
            sa.Column("accuracy_score", sa.Float(), nullable=False, server_default="0.0"),
            sa.Column("communication_score", sa.Float(), nullable=False, server_default="0.0"),
            sa.Column("overall_score", sa.Float(), nullable=False, server_default="0.0"),
            sa.Column("technical_correctness", sa.String(100), nullable=True),
            sa.Column("missing_concepts", sa.JSON(), nullable=True),
            sa.Column("feedback", sa.Text(), nullable=True),
            sa.Column("improvement_tips", sa.Text(), nullable=True),
            sa.Column("ideal_sample_answer", sa.Text(), nullable=True),
            sa.Column("is_ai_evaluated", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("evaluation_status", sa.String(32), nullable=False, server_default="evaluated"),
            sa.Column("submitted_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
        )
    else:
        for col in [
            sa.Column("user_id", sa.String(64), nullable=True),
            sa.Column("technical_correctness", sa.String(100), nullable=True),
            sa.Column("missing_concepts", sa.JSON(), nullable=True),
            sa.Column("is_ai_evaluated", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("evaluation_status", sa.String(32), nullable=False, server_default="evaluated"),
            sa.Column("updated_at", sa.DateTime(), nullable=True),
        ]:
            _add_column_if_missing(bind, "answers", col)

    if "reports" not in tables:
        op.create_table(
            "reports",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("session_id", sa.String(64), sa.ForeignKey("interview_sessions.id", ondelete="CASCADE"), nullable=False, unique=True),
            sa.Column("user_id", sa.String(64), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=True),
            sa.Column("overall_score", sa.Float(), nullable=False),
            sa.Column("accuracy_avg", sa.Float(), nullable=False),
            sa.Column("communication_avg", sa.Float(), nullable=False),
            sa.Column("strong_areas", sa.JSON(), nullable=True),
            sa.Column("weak_areas", sa.JSON(), nullable=True),
            sa.Column("learning_roadmap", sa.JSON(), nullable=True),
            sa.Column("recommended_questions", sa.JSON(), nullable=True),
            sa.Column("hiring_recommendation", sa.String(64), nullable=True),
            sa.Column("is_ai_generated", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("generated_at", sa.DateTime(), nullable=False),
            sa.Column("updated_at", sa.DateTime(), nullable=False),
        )
    else:
        for col in [
            sa.Column("user_id", sa.String(64), nullable=True),
            sa.Column("recommended_questions", sa.JSON(), nullable=True),
            sa.Column("is_ai_generated", sa.Boolean(), nullable=False, server_default=sa.true()),
            sa.Column("updated_at", sa.DateTime(), nullable=True),
        ]:
            _add_column_if_missing(bind, "reports", col)

    if "ai_event_logs" not in tables:
        op.create_table(
            "ai_event_logs",
            sa.Column("id", sa.String(64), primary_key=True),
            sa.Column("operation", sa.String(64), nullable=False),
            sa.Column("model_name", sa.String(128), nullable=True),
            sa.Column("status", sa.String(32), nullable=False),
            sa.Column("latency_ms", sa.Float(), nullable=True),
            sa.Column("retrieved_chunk_count", sa.Integer(), nullable=True),
            sa.Column("retrieved_doc_ids", sa.JSON(), nullable=True),
            sa.Column("similarity_scores", sa.JSON(), nullable=True),
            sa.Column("prompt_tokens", sa.Integer(), nullable=True),
            sa.Column("output_tokens", sa.Integer(), nullable=True),
            sa.Column("error_message", sa.Text(), nullable=True),
            sa.Column("created_at", sa.DateTime(), nullable=False),
        )
        op.create_index("ix_ai_logs_created", "ai_event_logs", ["created_at"])


def downgrade() -> None:
    op.drop_table("ai_event_logs")

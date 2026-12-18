from collections import defaultdict
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from backend.api.database.session import get_db
from backend.api.models.models import (
    User,
    InterviewSession,
    Resume,
    JobDescription,
    Question,
    Answer,
    Report,
)
from backend.api.auth.jwt import get_current_user
from backend.api.rag.vectorstore import vector_store_service
from backend.api.routers.interview import _serialize_session_detail

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("")
def get_dashboard_analytics(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sessions = (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == current_user.id)
        .order_by(InterviewSession.created_at.asc())
        .all()
    )
    resume = db.query(Resume).filter(Resume.user_id == current_user.id).first()
    jd = db.query(JobDescription).filter(JobDescription.user_id == current_user.id).first()

    completed_sessions = [
        s for s in sessions if s.status == "completed" and s.overall_score is not None
    ]
    total_interviews = len(completed_sessions)
    total_sessions = len(sessions)

    avg_score = (
        round(sum(s.overall_score for s in completed_sessions) / total_interviews, 1)
        if total_interviews > 0
        else 0.0
    )

    # Aggregate real category scores from user's evaluated answers
    user_answers = (
        db.query(Answer, Question)
        .join(Question, Answer.question_id == Question.id)
        .join(InterviewSession, Question.session_id == InterviewSession.id)
        .filter(InterviewSession.user_id == current_user.id, Answer.is_ai_evaluated.is_(True))
        .all()
    )

    total_questions_answered = len(user_answers)
    category_scores = defaultdict(list)
    for ans, q in user_answers:
        category_scores[q.category].append(ans.overall_score)

    topic_averages = [
        {
            "name": cat,
            "score": round(sum(scores) / len(scores), 1),
            "attempts": len(scores),
        }
        for cat, scores in category_scores.items()
    ]
    topic_averages.sort(key=lambda item: item["score"], reverse=True)

    strong_topics = [t for t in topic_averages if t["score"] >= 70][:4]
    weak_topics = sorted([t for t in topic_averages if t["score"] < 70], key=lambda x: x["score"])[:4]

    # If all topics >= 70 and user has multiple categories, highlight lowest scoring as growth area
    if not weak_topics and len(topic_averages) > 1:
        weak_topics = sorted(topic_averages, key=lambda x: x["score"])[:2]

    # Latest report recommended questions
    latest_report = (
        db.query(Report)
        .join(InterviewSession, Report.session_id == InterviewSession.id)
        .filter(InterviewSession.user_id == current_user.id)
        .order_by(Report.generated_at.desc())
        .first()
    )
    recommended_questions = (latest_report.recommended_questions or []) if latest_report else []

    score_trend = [
        {
            "date": s.created_at.strftime("%b %d"),
            "score": round(float(s.overall_score), 1),
            "label": s.session_title,
        }
        for s in completed_sessions[-10:]
    ]

    # Count ChromaDB chunks belonging strictly to this user
    user_chunk_count = 0
    try:
        collection = vector_store_service._ensure_collection()
        user_docs = collection.get(where={"user_id": current_user.id}, include=[])
        user_chunk_count = len(user_docs.get("ids") or [])
    except Exception:
        user_chunk_count = (resume.chunk_count if resume else 0) + (jd.chunk_count if jd else 0)

    # Real preparation progress (0-100): Resume (30%) + JD (25%) + ATS Check (15%) + >=1 Completed Interview (30%)
    progress = 0
    if resume is not None:
        progress += 30
    if jd is not None:
        progress += 25
    if resume is not None and resume.ats_score is not None:
        progress += 15
    if total_interviews > 0:
        progress += 30

    recent_sessions_serialized = [
        _serialize_session_detail(db, s) for s in reversed(completed_sessions[-5:])
    ]

    return {
        "userName": current_user.full_name or current_user.email,
        "targetRole": current_user.target_role,
        "targetCompany": current_user.target_company,
        "totalInterviews": total_interviews,
        "totalSessions": total_sessions,
        "totalQuestionsAnswered": total_questions_answered,
        "averageScore": avg_score,
        "atsScore": resume.ats_score if resume else None,
        "hasResume": resume is not None,
        "latestResumeName": resume.filename if resume else None,
        "latestResumeDate": resume.uploaded_at.isoformat() if resume else None,
        "hasJobDescription": jd is not None,
        "latestJobTitle": jd.title if jd else None,
        "latestJobCompany": jd.company if jd else None,
        "indexedChunksCount": user_chunk_count,
        "preparationProgress": progress,
        "strongTopics": strong_topics,
        "weakTopics": weak_topics,
        "recommendedQuestions": recommended_questions,
        "recentSessions": recent_sessions_serialized,
        "scoreTrend": score_trend,
    }

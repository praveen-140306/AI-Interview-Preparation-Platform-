from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.api.core.config import settings
from backend.api.database.session import get_db
from backend.api.models.models import (
    User,
    Resume,
    JobDescription,
    InterviewSession,
    Question,
    Answer,
    Report,
)
from backend.api.auth.jwt import get_current_user
from backend.api.schemas.schemas import (
    SessionCreateRequest,
    SessionCompleteRequest,
    SessionResponse,
    QuestionGenerateRequest,
    QuestionResponse,
    QuestionBatchResponse,
    RetrievedChunkPreview,
    AnswerSubmitRequest,
    AnswerEvaluationResponse,
)
from backend.api.rag.vectorstore import vector_store_service
from backend.api.prompts.question_generator import build_question_generation_prompt
from backend.api.prompts.answer_evaluator import build_answer_evaluation_prompt
from backend.api.prompts.report_generator import build_report_generation_prompt
from backend.api.services.llm_service import llm_service, AIServiceError
from backend.api.services.telemetry import record_ai_event

router = APIRouter(prefix="/interview", tags=["Interview Engine"])


def _get_owned_session(db: Session, session_id: str, user_id: str) -> InterviewSession:
    session = db.query(InterviewSession).filter(InterviewSession.id == session_id).first()
    if not session:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interview session not found.")
    if session.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to access this interview session.",
        )
    return session


def _serialize_session_detail(db: Session, session: InterviewSession) -> dict:
    questions = (
        db.query(Question)
        .filter(Question.session_id == session.id)
        .order_by(Question.order_index.asc(), Question.created_at.asc())
        .all()
    )
    records = []
    for q in questions:
        ans = db.query(Answer).filter(Answer.question_id == q.id).first()
        if ans:
            records.append(
                {
                    "id": ans.id,
                    "questionId": q.id,
                    "questionText": q.question_text,
                    "category": q.category,
                    "difficulty": q.difficulty,
                    "userAnswer": ans.user_answer,
                    "accuracyScore": ans.accuracy_score,
                    "communicationScore": ans.communication_score,
                    "overallQuestionScore": ans.overall_score,
                    "technicalCorrectness": ans.technical_correctness or "Evaluated",
                    "missingConcepts": ans.missing_concepts or [],
                    "detailedFeedback": ans.feedback or "",
                    "improvementTips": ans.improvement_tips or "",
                    "idealSampleAnswer": ans.ideal_sample_answer or "",
                    "citationSources": q.rag_citations or [],
                    "isAiEvaluated": ans.is_ai_evaluated,
                }
            )

    report = db.query(Report).filter(Report.session_id == session.id).first()

    return {
        "id": session.id,
        "userId": session.user_id,
        "sessionTitle": session.session_title,
        "companyName": session.company_name,
        "roleName": session.role_name,
        "category": session.category,
        "difficulty": session.difficulty,
        "totalQuestionsCount": len(records) or len(questions),
        "completedAt": session.completed_at.isoformat() if session.completed_at else None,
        "status": session.status,
        "overallScore": session.overall_score,
        "accuracyAvg": session.accuracy_avg,
        "communicationAvg": session.communication_avg,
        "records": records,
        "strongTopics": report.strong_areas if report else [],
        "weakTopics": report.weak_areas if report else [],
        "studyRecommendations": report.learning_roadmap if report else [],
        "recommendedQuestions": report.recommended_questions if report else [],
        "hiringRecommendation": report.hiring_recommendation if report else None,
        "createdAt": session.created_at.isoformat(),
    }


@router.post("/start", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
def start_interview_session(
    data: SessionCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    latest_resume = db.query(Resume).filter(Resume.user_id == current_user.id).first()
    latest_jd = db.query(JobDescription).filter(JobDescription.user_id == current_user.id).first()

    session = InterviewSession(
        user_id=current_user.id,
        resume_id=latest_resume.id if latest_resume else None,
        job_description_id=latest_jd.id if latest_jd else None,
        session_title=data.session_title,
        company_name=data.company_name or current_user.target_company,
        role_name=data.role_name or current_user.target_role,
        category=data.category,
        difficulty=data.difficulty,
        status="in_progress",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.post("/question", response_model=QuestionBatchResponse)
def generate_questions(
    data: QuestionGenerateRequest,
    session_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    valid_modes = {"both", "resume", "job_description", "llm_only"}
    if data.rag_mode not in valid_modes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid rag_mode '{data.rag_mode}'. Must be one of {sorted(valid_modes)}.",
        )

    # Validate or create session owned by current_user
    if session_id:
        session = _get_owned_session(db, session_id, current_user.id)
    else:
        latest_resume = db.query(Resume).filter(Resume.user_id == current_user.id).first()
        latest_jd = db.query(JobDescription).filter(JobDescription.user_id == current_user.id).first()
        session = InterviewSession(
            user_id=current_user.id,
            resume_id=latest_resume.id if latest_resume else None,
            job_description_id=latest_jd.id if latest_jd else None,
            session_title=f"{data.category} Practice ({data.difficulty})",
            company_name=current_user.target_company,
            role_name=current_user.target_role,
            category=data.category,
            difficulty=data.difficulty,
            status="in_progress",
        )
        db.add(session)
        db.commit()
        db.refresh(session)

    # 1. User-isolated semantic retrieval from ChromaDB
    try:
        retrieval = vector_store_service.search_top_k(
            query=f"{data.category} {data.difficulty} {data.custom_topic or ''} skills projects experience",
            user_id=current_user.id,
            doc_type_filter=data.rag_mode,
            top_k=settings.TOP_K_RETRIEVAL,
        )
    except AIServiceError as exc:
        record_ai_event(
            db=db,
            operation="retrieval",
            model_name=settings.GEMINI_EMBEDDING_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    top_chunks = retrieval["results"]
    if data.rag_mode != "llm_only":
        record_ai_event(
            db=db,
            operation="retrieval",
            model_name=settings.GEMINI_EMBEDDING_MODEL,
            status="success",
            latency_ms=retrieval["latency_ms"],
            retrieved_chunk_count=len(top_chunks),
            retrieved_doc_ids=retrieval["doc_ids"],
            similarity_scores=retrieval["scores"],
        )

    retrieved_context = "\n\n".join(
        f"[{c['citation_source']} | score={c['similarity_score']}]\n{c['content']}"
        for c in top_chunks
    )
    citations = [c["citation_source"] for c in top_chunks] if top_chunks else (
        ["General Practice Mode"] if data.rag_mode == "llm_only" else ["No matching user documents uploaded"]
    )
    chunk_snippets = [c["snippet"] for c in top_chunks]

    # 2. Grounded Gemini Question Generation
    prompt = build_question_generation_prompt(
        category=data.category,
        difficulty=data.difficulty,
        count=data.count,
        custom_topic=data.custom_topic or "",
        rag_mode=data.rag_mode,
        retrieved_context=retrieved_context,
    )

    try:
        generated, ai_meta = llm_service.generate_json(prompt, operation="generate_questions")
        record_ai_event(
            db=db,
            operation="generate_questions",
            model_name=ai_meta.get("model"),
            status="success",
            latency_ms=ai_meta.get("latency_ms"),
            retrieved_chunk_count=len(top_chunks),
            retrieved_doc_ids=retrieval["doc_ids"],
            similarity_scores=retrieval["scores"],
            prompt_tokens=ai_meta.get("prompt_tokens"),
            output_tokens=ai_meta.get("output_tokens"),
        )
    except AIServiceError as exc:
        record_ai_event(
            db=db,
            operation="generate_questions",
            model_name=settings.GEMINI_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    if not isinstance(generated, list) or len(generated) == 0:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini returned an empty or invalid question list.",
        )

    existing_count = db.query(Question).filter(Question.session_id == session.id).count()
    created_questions: List[Question] = []

    for idx, q_item in enumerate(generated[: data.count]):
        if not isinstance(q_item, dict) or not q_item.get("question"):
            continue
        q_obj = Question(
            session_id=session.id,
            user_id=current_user.id,
            order_index=existing_count + idx,
            question_text=str(q_item["question"]).strip(),
            category=str(q_item.get("category") or data.category),
            difficulty=str(q_item.get("difficulty") or data.difficulty),
            rag_mode=data.rag_mode,
            expected_topics=q_item.get("expected_topics") or [],
            rag_citations=citations,
            retrieved_chunks=chunk_snippets,
        )
        db.add(q_obj)
        created_questions.append(q_obj)

    db.commit()
    for q_obj in created_questions:
        db.refresh(q_obj)

    return QuestionBatchResponse(
        session_id=session.id,
        rag_mode=data.rag_mode,
        top_chunks_retrieved=[
            RetrievedChunkPreview(
                chunk_id=c["chunk_id"],
                document_id=c["document_id"],
                document_type=c["document_type"],
                source=c["citation_source"],
                similarity_score=c["similarity_score"],
                snippet=c["snippet"],
            )
            for c in top_chunks
        ],
        questions=[QuestionResponse.model_validate(q) for q in created_questions],
    )


@router.post("/answer", response_model=AnswerEvaluationResponse)
def evaluate_answer(
    data: AnswerSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    question = db.query(Question).filter(Question.id == data.question_id).first()
    if not question:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Question not found.")

    session = _get_owned_session(db, question.session_id, current_user.id)

    # Retrieve user-specific context from ChromaDB
    try:
        retrieval = vector_store_service.search_top_k(
            query=f"{question.question_text} {data.user_answer[:500]}",
            user_id=current_user.id,
            doc_type_filter="both" if question.rag_mode == "llm_only" else question.rag_mode,
            top_k=3,
        )
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    top_chunks = retrieval["results"]
    retrieved_context = "\n\n".join(
        f"[{c['citation_source']}]\n{c['content']}" for c in top_chunks
    )
    citations = [c["citation_source"] for c in top_chunks] if top_chunks else (question.rag_citations or [])

    prompt = build_answer_evaluation_prompt(
        question_text=question.question_text,
        user_answer=data.user_answer,
        category=question.category,
        difficulty=question.difficulty,
        expected_topics=", ".join(question.expected_topics or []),
        retrieved_context=retrieved_context,
    )

    try:
        eval_res, ai_meta = llm_service.generate_json(prompt, operation="evaluate_answer")
        record_ai_event(
            db=db,
            operation="evaluate_answer",
            model_name=ai_meta.get("model"),
            status="success",
            latency_ms=ai_meta.get("latency_ms"),
            retrieved_chunk_count=len(top_chunks),
            retrieved_doc_ids=retrieval["doc_ids"],
            similarity_scores=retrieval["scores"],
            prompt_tokens=ai_meta.get("prompt_tokens"),
            output_tokens=ai_meta.get("output_tokens"),
        )
    except AIServiceError as exc:
        record_ai_event(
            db=db,
            operation="evaluate_answer",
            model_name=settings.GEMINI_MODEL,
            status="error",
            error_message=exc.message,
        )
        # NEVER fabricate a fake 85/100 score on Gemini failure
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    if not isinstance(eval_res, dict) or "overall_score" not in eval_res:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini returned an invalid evaluation payload without scores.",
        )

    accuracy_score = round(float(max(0.0, min(100.0, eval_res.get("accuracy_score", 0.0)))), 1)
    communication_score = round(float(max(0.0, min(100.0, eval_res.get("communication_score", 0.0)))), 1)
    overall_score = round(float(max(0.0, min(100.0, eval_res.get("overall_score", 0.0)))), 1)

    answer = db.query(Answer).filter(Answer.question_id == question.id).first()
    if answer:
        answer.user_id = current_user.id
        answer.user_answer = data.user_answer
        answer.accuracy_score = accuracy_score
        answer.communication_score = communication_score
        answer.overall_score = overall_score
        answer.technical_correctness = str(eval_res.get("technical_correctness") or "Evaluated")
        answer.missing_concepts = eval_res.get("missing_concepts") or []
        answer.feedback = str(eval_res.get("feedback") or "")
        answer.improvement_tips = str(eval_res.get("improvement_tips") or "")
        answer.ideal_sample_answer = str(eval_res.get("ideal_sample_answer") or "")
        answer.is_ai_evaluated = True
        answer.evaluation_status = "evaluated"
    else:
        answer = Answer(
            question_id=question.id,
            user_id=current_user.id,
            user_answer=data.user_answer,
            accuracy_score=accuracy_score,
            communication_score=communication_score,
            overall_score=overall_score,
            technical_correctness=str(eval_res.get("technical_correctness") or "Evaluated"),
            missing_concepts=eval_res.get("missing_concepts") or [],
            feedback=str(eval_res.get("feedback") or ""),
            improvement_tips=str(eval_res.get("improvement_tips") or ""),
            ideal_sample_answer=str(eval_res.get("ideal_sample_answer") or ""),
            is_ai_evaluated=True,
            evaluation_status="evaluated",
        )
        db.add(answer)

    db.commit()
    db.refresh(answer)

    return AnswerEvaluationResponse(
        id=answer.id,
        question_id=question.id,
        question_text=question.question_text,
        category=question.category,
        difficulty=question.difficulty,
        user_answer=answer.user_answer,
        accuracy_score=answer.accuracy_score,
        communication_score=answer.communication_score,
        overall_score=answer.overall_score,
        technical_correctness=answer.technical_correctness or "Evaluated",
        strengths=eval_res.get("strengths") or [],
        weaknesses=eval_res.get("weaknesses") or [],
        missing_concepts=answer.missing_concepts or [],
        feedback=answer.feedback or "",
        improvement_tips=answer.improvement_tips or "",
        ideal_sample_answer=answer.ideal_sample_answer or "",
        followup_question=eval_res.get("followup_question"),
        citation_sources=citations,
        is_ai_evaluated=True,
        evaluation_status="evaluated",
    )


@router.get("/report/{session_id}")
def generate_session_report(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = _get_owned_session(db, session_id, current_user.id)

    questions = (
        db.query(Question)
        .filter(Question.session_id == session_id)
        .order_by(Question.order_index.asc())
        .all()
    )
    answers: List[Answer] = []
    q_summaries: List[str] = []

    for q in questions:
        ans = db.query(Answer).filter(Answer.question_id == q.id).first()
        if ans and ans.is_ai_evaluated:
            answers.append(ans)
            q_summaries.append(
                f"Question ({q.category}, {q.difficulty}): {q.question_text}\n"
                f"Answer: {ans.user_answer}\n"
                f"Scores: overall={ans.overall_score}, accuracy={ans.accuracy_score}, comm={ans.communication_score}\n"
                f"Missing Concepts: {', '.join(ans.missing_concepts or [])}\n"
                f"Feedback: {ans.feedback}"
            )

    if not answers:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot generate report because no answers have been evaluated in this session yet.",
        )

    avg_score = round(sum(a.overall_score for a in answers) / len(answers), 1)
    accuracy_avg = round(sum(a.accuracy_score for a in answers) / len(answers), 1)
    communication_avg = round(sum(a.communication_score for a in answers) / len(answers), 1)

    prompt = build_report_generation_prompt(
        session_title=session.session_title,
        overall_score=avg_score,
        accuracy_avg=accuracy_avg,
        communication_avg=communication_avg,
        questions_summary="\n---\n".join(q_summaries),
    )

    try:
        rep_data, ai_meta = llm_service.generate_json(prompt, operation="generate_report")
        record_ai_event(
            db=db,
            operation="generate_report",
            model_name=ai_meta.get("model"),
            status="success",
            latency_ms=ai_meta.get("latency_ms"),
            prompt_tokens=ai_meta.get("prompt_tokens"),
            output_tokens=ai_meta.get("output_tokens"),
        )
    except AIServiceError as exc:
        record_ai_event(
            db=db,
            operation="generate_report",
            model_name=settings.GEMINI_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    if not isinstance(rep_data, dict):
        raise HTTPException(status_code=502, detail="Invalid report JSON returned by Gemini.")

    db_report = db.query(Report).filter(Report.session_id == session_id).first()
    if db_report:
        db_report.user_id = current_user.id
        db_report.overall_score = avg_score
        db_report.accuracy_avg = accuracy_avg
        db_report.communication_avg = communication_avg
        db_report.strong_areas = rep_data.get("strong_areas") or []
        db_report.weak_areas = rep_data.get("weak_areas") or []
        db_report.learning_roadmap = rep_data.get("learning_roadmap") or []
        db_report.recommended_questions = rep_data.get("recommended_questions") or []
        db_report.hiring_recommendation = rep_data.get("hiring_recommendation") or "Hire"
        db_report.is_ai_generated = True
    else:
        db_report = Report(
            session_id=session_id,
            user_id=current_user.id,
            overall_score=avg_score,
            accuracy_avg=accuracy_avg,
            communication_avg=communication_avg,
            strong_areas=rep_data.get("strong_areas") or [],
            weak_areas=rep_data.get("weak_areas") or [],
            learning_roadmap=rep_data.get("learning_roadmap") or [],
            recommended_questions=rep_data.get("recommended_questions") or [],
            hiring_recommendation=rep_data.get("hiring_recommendation") or "Hire",
            is_ai_generated=True,
        )
        db.add(db_report)

    session.status = "completed"
    session.overall_score = avg_score
    session.accuracy_avg = accuracy_avg
    session.communication_avg = communication_avg
    session.completed_at = datetime.utcnow()

    db.commit()
    db.refresh(session)

    return _serialize_session_detail(db, session)


@router.post("/sessions/complete")
def complete_session(
    data: SessionCompleteRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not data.session_id:
        raise HTTPException(status_code=400, detail="session_id is required to complete a session.")
    session = _get_owned_session(db, data.session_id, current_user.id)
    if data.session_title:
        session.session_title = data.session_title
    if data.company_name:
        session.company_name = data.company_name
    if data.role_name:
        session.role_name = data.role_name
    db.commit()
    return generate_session_report(session_id=session.id, current_user=current_user, db=db)


@router.get("/history")
def get_interview_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    sessions = (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == current_user.id)
        .order_by(InterviewSession.created_at.desc())
        .all()
    )
    return {"sessions": [_serialize_session_detail(db, s) for s in sessions]}


@router.get("/sessions/{session_id}")
def get_session_detail(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = _get_owned_session(db, session_id, current_user.id)
    return {"session": _serialize_session_detail(db, session)}


@router.get("/sessions/{session_id}/questions")
def get_session_questions(
    session_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    session = _get_owned_session(db, session_id, current_user.id)
    questions = (
        db.query(Question)
        .filter(Question.session_id == session.id)
        .order_by(Question.order_index.asc(), Question.created_at.asc())
        .all()
    )
    return {
        "session_id": session.id,
        "questions": [QuestionResponse.model_validate(q) for q in questions],
    }

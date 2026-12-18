from typing import Optional
from fastapi import APIRouter, Depends, UploadFile, File, Form, HTTPException, status
from sqlalchemy.orm import Session

from backend.api.core.config import settings
from backend.api.database.session import get_db
from backend.api.models.models import User, Resume, JobDescription
from backend.api.auth.jwt import get_current_user
from backend.api.schemas.schemas import (
    DocumentChunkPreview,
    ResumeResponse,
    JDResponse,
    JDUpdateRequest,
    ATSReportResponse,
    SkillGapResponse,
)
from backend.api.rag.parser import extract_text_from_uploaded_bytes, normalize_text
from backend.api.rag.chunker import chunk_document_text
from backend.api.rag.vectorstore import vector_store_service
from backend.api.prompts.document_analyzer import (
    build_resume_analysis_prompt,
    build_jd_analysis_prompt,
    build_ats_comparison_prompt,
)
from backend.api.services.llm_service import llm_service, AIServiceError
from backend.api.services.telemetry import record_ai_event

router = APIRouter(tags=["Documents & Analysis"])


def _format_chunk_previews(chunks: Optional[list]) -> list[DocumentChunkPreview]:
    if not chunks:
        return []
    return [
        DocumentChunkPreview(
            id=c["chunk_id"],
            document_id=c["document_id"],
            document_type=c["document_type"],
            content=c["content"],
            page_number=int(c.get("page_number", 1)),
            section_name=c.get("citation_source", ""),
            word_count=int(c.get("word_count", 0)),
        )
        for c in chunks
    ]


def _to_resume_response(r: Resume, chunks: Optional[list] = None) -> ResumeResponse:
    return ResumeResponse(
        id=r.id,
        user_id=r.user_id,
        filename=r.filename,
        file_size=r.file_size or 0,
        chunk_count=r.chunk_count or 0,
        extracted_text=r.extracted_text,
        skills_extracted=r.skills_extracted or [],
        projects_extracted=r.projects_extracted or [],
        experience_summary=r.experience_summary or [],
        education_extracted=r.education_extracted or [],
        missing_info=r.missing_info or [],
        ats_score=r.ats_score,
        chunks=_format_chunk_previews(chunks),
        uploaded_at=r.uploaded_at,
    )


def _to_jd_response(jd: JobDescription, chunks: Optional[list] = None) -> JDResponse:
    return JDResponse(
        id=jd.id,
        user_id=jd.user_id,
        title=jd.title,
        company=jd.company,
        chunk_count=jd.chunk_count or 0,
        raw_text=jd.raw_text,
        required_skills=jd.required_skills or [],
        responsibilities=jd.responsibilities or [],
        technical_requirements=jd.technical_requirements or [],
        chunks=_format_chunk_previews(chunks),
        uploaded_at=jd.uploaded_at,
    )


@router.get("/documents/current")
def get_current_documents(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.uploaded_at.desc())
        .first()
    )
    jd = (
        db.query(JobDescription)
        .filter(JobDescription.user_id == current_user.id)
        .order_by(JobDescription.uploaded_at.desc())
        .first()
    )
    return {
        "has_resume": resume is not None,
        "has_job_description": jd is not None,
        "resume": _to_resume_response(resume) if resume else None,
        "job_description": _to_jd_response(jd) if jd else None,
    }


@router.get("/resume")
def list_user_resumes(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resumes = (
        db.query(Resume)
        .filter(Resume.user_id == current_user.id)
        .order_by(Resume.uploaded_at.desc())
        .all()
    )
    return {"resumes": [_to_resume_response(r) for r in resumes]}


@router.get("/job")
def list_user_job_descriptions(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    jds = (
        db.query(JobDescription)
        .filter(JobDescription.user_id == current_user.id)
        .order_by(JobDescription.uploaded_at.desc())
        .all()
    )
    return {"job_descriptions": [_to_jd_response(j) for j in jds]}


@router.post("/resume/upload", response_model=ResumeResponse)
async def upload_resume(
    file: Optional[UploadFile] = File(None),
    raw_text: Optional[str] = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    extracted_text = ""
    filename = "Pasted_Resume.txt"
    file_size = 0
    pages = None

    if file and file.filename:
        filename = file.filename
        content = await file.read()
        file_size = len(content)
        extracted_text, pages = extract_text_from_uploaded_bytes(
            filename=filename,
            content=content,
            max_bytes=settings.max_upload_bytes,
        )
    elif raw_text:
        extracted_text = normalize_text(raw_text)
        file_size = len(extracted_text.encode("utf-8"))

    if not extracted_text or len(extracted_text) < 20:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract valid text from resume. Upload a readable PDF/TXT or paste at least 20 characters.",
        )

    # Analyze resume structure via Gemini (strictly grounded in text)
    analysis: dict = {}
    try:
        analysis_raw, ai_meta = llm_service.generate_json(
            build_resume_analysis_prompt(extracted_text),
            operation="resume_analysis",
        )
        if isinstance(analysis_raw, dict):
            analysis = analysis_raw
        record_ai_event(
            db=db,
            operation="resume_analysis",
            model_name=ai_meta.get("model"),
            status="success",
            latency_ms=ai_meta.get("latency_ms"),
            prompt_tokens=ai_meta.get("prompt_tokens"),
            output_tokens=ai_meta.get("output_tokens"),
        )
    except AIServiceError as exc:
        record_ai_event(
            db=db,
            operation="resume_analysis",
            model_name=settings.GEMINI_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    db_resume = db.query(Resume).filter(Resume.user_id == current_user.id).first()
    if db_resume:
        db_resume.filename = filename
        db_resume.file_size = file_size
        db_resume.extracted_text = extracted_text
        db_resume.skills_extracted = analysis.get("skills_extracted") or []
        db_resume.projects_extracted = analysis.get("projects_extracted") or []
        db_resume.experience_summary = analysis.get("experience_summary") or []
        db_resume.education_extracted = analysis.get("education_extracted") or []
        db_resume.missing_info = analysis.get("missing_info") or []
        db_resume.ats_score = None
    else:
        db_resume = Resume(
            user_id=current_user.id,
            filename=filename,
            file_size=file_size,
            extracted_text=extracted_text,
            skills_extracted=analysis.get("skills_extracted") or [],
            projects_extracted=analysis.get("projects_extracted") or [],
            experience_summary=analysis.get("experience_summary") or [],
            education_extracted=analysis.get("education_extracted") or [],
            missing_info=analysis.get("missing_info") or [],
        )
        db.add(db_resume)

    db.flush()

    chunks = chunk_document_text(
        text=extracted_text,
        user_id=current_user.id,
        doc_id=db_resume.id,
        doc_type="resume",
        source=filename,
        chunk_size=settings.CHUNK_SIZE,
        chunk_overlap=settings.CHUNK_OVERLAP,
        pages=pages,
    )

    try:
        index_res = vector_store_service.upsert_document_chunks(chunks, replace_doc_type=True)
        embed_meta = index_res.get("embedding_meta") or {}
        record_ai_event(
            db=db,
            operation="embedding",
            model_name=embed_meta.get("model", settings.GEMINI_EMBEDDING_MODEL),
            status="success",
            latency_ms=embed_meta.get("latency_ms"),
            retrieved_chunk_count=index_res.get("stored_count", 0),
            retrieved_doc_ids=[db_resume.id],
        )
    except AIServiceError as exc:
        db.rollback()
        record_ai_event(
            db=db,
            operation="embedding",
            model_name=settings.GEMINI_EMBEDDING_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    db_resume.chunk_count = len(chunks)
    db.commit()
    db.refresh(db_resume)
    return _to_resume_response(db_resume, chunks=chunks)


@router.post("/job/upload", response_model=JDResponse)
async def upload_job_description(
    file: Optional[UploadFile] = File(None),
    raw_text: Optional[str] = Form(None),
    title: Optional[str] = Form("Target Role"),
    company: Optional[str] = Form("Target Company"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    extracted_text = ""
    pages = None
    source_name = f"{title or 'Job Description'} ({company or 'Company'})"

    if file and file.filename:
        source_name = file.filename
        content = await file.read()
        extracted_text, pages = extract_text_from_uploaded_bytes(
            filename=file.filename,
            content=content,
            max_bytes=settings.max_upload_bytes,
        )
    elif raw_text:
        extracted_text = normalize_text(raw_text)

    if not extracted_text or len(extracted_text) < 20:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please provide a valid Job Description PDF/TXT or at least 20 characters of text.",
        )

    jd_analysis: dict = {}
    try:
        analysis_raw, ai_meta = llm_service.generate_json(
            build_jd_analysis_prompt(title or "Target Role", company or "Target Company", extracted_text),
            operation="jd_analysis",
        )
        if isinstance(analysis_raw, dict):
            jd_analysis = analysis_raw
        record_ai_event(
            db=db,
            operation="jd_analysis",
            model_name=ai_meta.get("model"),
            status="success",
            latency_ms=ai_meta.get("latency_ms"),
            prompt_tokens=ai_meta.get("prompt_tokens"),
            output_tokens=ai_meta.get("output_tokens"),
        )
    except AIServiceError as exc:
        record_ai_event(
            db=db,
            operation="jd_analysis",
            model_name=settings.GEMINI_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    db_jd = db.query(JobDescription).filter(JobDescription.user_id == current_user.id).first()
    if db_jd:
        db_jd.title = title or "Target Role"
        db_jd.company = company or "Target Company"
        db_jd.raw_text = extracted_text
        db_jd.required_skills = jd_analysis.get("required_skills") or []
        db_jd.responsibilities = jd_analysis.get("responsibilities") or []
        db_jd.technical_requirements = jd_analysis.get("technical_requirements") or []
    else:
        db_jd = JobDescription(
            user_id=current_user.id,
            title=title or "Target Role",
            company=company or "Target Company",
            raw_text=extracted_text,
            required_skills=jd_analysis.get("required_skills") or [],
            responsibilities=jd_analysis.get("responsibilities") or [],
            technical_requirements=jd_analysis.get("technical_requirements") or [],
        )
        db.add(db_jd)

    db.flush()

    chunks = chunk_document_text(
        text=extracted_text,
        user_id=current_user.id,
        doc_id=db_jd.id,
        doc_type="job_description",
        source=source_name,
        chunk_size=settings.CHUNK_SIZE,
        chunk_overlap=settings.CHUNK_OVERLAP,
        pages=pages,
    )

    try:
        index_res = vector_store_service.upsert_document_chunks(chunks, replace_doc_type=True)
        embed_meta = index_res.get("embedding_meta") or {}
        record_ai_event(
            db=db,
            operation="embedding",
            model_name=embed_meta.get("model", settings.GEMINI_EMBEDDING_MODEL),
            status="success",
            latency_ms=embed_meta.get("latency_ms"),
            retrieved_chunk_count=index_res.get("stored_count", 0),
            retrieved_doc_ids=[db_jd.id],
        )
    except AIServiceError as exc:
        db.rollback()
        record_ai_event(
            db=db,
            operation="embedding",
            model_name=settings.GEMINI_EMBEDDING_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    db_jd.chunk_count = len(chunks)
    db.commit()
    db.refresh(db_jd)
    return _to_jd_response(db_jd, chunks=chunks)


@router.put("/job/{jd_id}", response_model=JDResponse)
def update_job_description(
    jd_id: str,
    payload: JDUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db_jd = db.query(JobDescription).filter(JobDescription.id == jd_id).first()
    if not db_jd:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job description not found.")
    if db_jd.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to update this job description.")

    if payload.title is not None:
        db_jd.title = payload.title.strip()
    if payload.company is not None:
        db_jd.company = payload.company.strip()

    chunks = None
    if payload.raw_text is not None:
        cleaned = normalize_text(payload.raw_text)
        if len(cleaned) < 20:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Job description text is too short.")
        db_jd.raw_text = cleaned

        try:
            analysis_raw, ai_meta = llm_service.generate_json(
                build_jd_analysis_prompt(db_jd.title, db_jd.company or "Target Company", cleaned),
                operation="jd_analysis",
            )
            if isinstance(analysis_raw, dict):
                db_jd.required_skills = analysis_raw.get("required_skills") or []
                db_jd.responsibilities = analysis_raw.get("responsibilities") or []
                db_jd.technical_requirements = analysis_raw.get("technical_requirements") or []
            record_ai_event(
                db=db,
                operation="jd_analysis",
                model_name=ai_meta.get("model"),
                status="success",
                latency_ms=ai_meta.get("latency_ms"),
            )
        except AIServiceError as exc:
            raise HTTPException(status_code=exc.status_code, detail=exc.message)

        chunks = chunk_document_text(
            text=cleaned,
            user_id=current_user.id,
            doc_id=db_jd.id,
            doc_type="job_description",
            source=f"{db_jd.title} ({db_jd.company or 'Company'})",
            chunk_size=settings.CHUNK_SIZE,
            chunk_overlap=settings.CHUNK_OVERLAP,
        )
        try:
            vector_store_service.upsert_document_chunks(chunks, replace_doc_type=True)
            db_jd.chunk_count = len(chunks)
        except AIServiceError as exc:
            db.rollback()
            raise HTTPException(status_code=exc.status_code, detail=exc.message)

    db.commit()
    db.refresh(db_jd)
    return _to_jd_response(db_jd, chunks=chunks)


@router.delete("/resume/{resume_id}")
def delete_resume(
    resume_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Resume not found.")
    if resume.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this resume.")

    vector_store_service.delete_document_chunks(user_id=current_user.id, document_id=resume.id)
    db.delete(resume)
    db.commit()
    return {"message": "Resume and its vector chunks deleted.", "deleted_id": resume_id}


@router.delete("/job/{jd_id}")
def delete_job_description(
    jd_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    jd = db.query(JobDescription).filter(JobDescription.id == jd_id).first()
    if not jd:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Job description not found.")
    if jd.user_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to delete this job description.")

    vector_store_service.delete_document_chunks(user_id=current_user.id, document_id=jd.id)
    db.delete(jd)
    db.commit()
    return {"message": "Job description and its vector chunks deleted.", "deleted_id": jd_id}


@router.post("/ats-score", response_model=ATSReportResponse)
def compute_ats_score(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume = db.query(Resume).filter(Resume.user_id == current_user.id).first()
    jd = db.query(JobDescription).filter(JobDescription.user_id == current_user.id).first()

    if not resume or not jd:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Both a Resume and a Job Description must be uploaded before running ATS compatibility scoring.",
        )

    # Retrieve user-specific semantic chunks from ChromaDB
    try:
        resume_search = vector_store_service.search_top_k(
            query=f"{jd.title} {' '.join(jd.required_skills or [])}",
            user_id=current_user.id,
            doc_type_filter="resume",
            top_k=5,
        )
        jd_search = vector_store_service.search_top_k(
            query=f"{jd.title} requirements skills responsibilities",
            user_id=current_user.id,
            doc_type_filter="job_description",
            top_k=5,
        )
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    resume_ctx = "\n\n".join(c["content"] for c in resume_search["results"]) or resume.extracted_text[:5000]
    jd_ctx = "\n\n".join(c["content"] for c in jd_search["results"]) or jd.raw_text[:5000]

    try:
        ats_raw, ai_meta = llm_service.generate_json(
            build_ats_comparison_prompt(
                resume_context=resume_ctx,
                jd_context=jd_ctx,
                resume_skills=resume.skills_extracted or [],
                jd_skills=jd.required_skills or [],
            ),
            operation="ats_analysis",
        )
        record_ai_event(
            db=db,
            operation="ats_analysis",
            model_name=ai_meta.get("model"),
            status="success",
            latency_ms=ai_meta.get("latency_ms"),
            retrieved_chunk_count=len(resume_search["results"]) + len(jd_search["results"]),
            retrieved_doc_ids=list({*resume_search["doc_ids"], *jd_search["doc_ids"]}),
            similarity_scores=[*resume_search["scores"], *jd_search["scores"]],
            prompt_tokens=ai_meta.get("prompt_tokens"),
            output_tokens=ai_meta.get("output_tokens"),
        )
    except AIServiceError as exc:
        record_ai_event(
            db=db,
            operation="ats_analysis",
            model_name=settings.GEMINI_MODEL,
            status="error",
            error_message=exc.message,
        )
        raise HTTPException(status_code=exc.status_code, detail=exc.message)

    if not isinstance(ats_raw, dict):
        raise HTTPException(status_code=502, detail="Invalid ATS evaluation payload returned by Gemini.")

    ats_score = float(max(0.0, min(100.0, ats_raw.get("ats_score", 0.0))))
    resume.ats_score = round(ats_score, 1)
    db.commit()

    return ATSReportResponse(
        resume_name=resume.filename,
        job_title=jd.title,
        company=jd.company or "Target Company",
        ats_score=round(ats_score, 1),
        formatting_score=round(float(ats_raw.get("formatting_score", 0.0)), 1),
        keyword_match_percentage=round(float(ats_raw.get("keyword_match_percentage", 0.0)), 1),
        matched_skills=ats_raw.get("matched_skills") or [],
        missing_skills=ats_raw.get("missing_skills") or [],
        strengths=ats_raw.get("strengths") or [],
        weaknesses=ats_raw.get("weaknesses") or [],
        actionable_recommendations=ats_raw.get("actionable_recommendations") or [],
    )


@router.post("/skill-gap", response_model=SkillGapResponse)
def compute_skill_gap(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resume = db.query(Resume).filter(Resume.user_id == current_user.id).first()
    jd = db.query(JobDescription).filter(JobDescription.user_id == current_user.id).first()

    if not resume or not jd:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Both a Resume and a Job Description must be uploaded before computing skill gaps.",
        )

    resume_skills_map = {s.lower(): s for s in (resume.skills_extracted or [])}
    jd_skills_map = {s.lower(): s for s in (jd.required_skills or [])}

    matched_keys = set(resume_skills_map).intersection(jd_skills_map)
    missing_keys = set(jd_skills_map).difference(resume_skills_map)

    matched = [jd_skills_map[k] for k in sorted(matched_keys)]
    missing = [jd_skills_map[k] for k in sorted(missing_keys)]
    match_pct = round((len(matched) / max(1, len(jd_skills_map))) * 100, 1) if jd_skills_map else 0.0

    return SkillGapResponse(
        match_percentage=match_pct,
        matched_skills=matched,
        missing_skills=missing,
        learning_priority=[f"Practice {skill} concepts and real project examples" for skill in missing],
    )

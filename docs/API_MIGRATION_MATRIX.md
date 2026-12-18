# API Migration Matrix — Express (`server.ts`) to FastAPI (`backend/main.py`)

Base URL configured via `VITE_API_BASE_URL=/api/v1` and Vite proxy (`/api` -> `http://127.0.0.1:8000`).

## Authentication

| Operation | Express Endpoint (Retired) | Method | Request Payload | Response Structure | Frontend Consumer | Canonical FastAPI Endpoint | Status | Test Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Register | `/api/register` | `POST` | `{ name, email, password, targetRole, targetCompany }` | `{ access_token, token_type, user_id, name, email, role, user }` | `AuthContext`, `AuthModal` | `POST /api/v1/auth/register` | Migrated | Passed (`pytest` + live) |
| Login | `/api/login` | `POST` | `{ email, password }` | `{ access_token, token_type, user_id, name, email, role, user }` | `AuthContext`, `AuthModal` | `POST /api/v1/auth/login` | Migrated | Passed (`pytest` + live) |
| Logout | *(Client-only)* | `POST` | Bearer JWT (optional) | `{ message }` | `AuthContext`, `Navbar`, `SettingsPage` | `POST /api/v1/auth/logout` | Added & Migrated | Passed (`pytest`) |
| Get Current User | `/api/me` | `GET` | Bearer JWT | `{ id, name, email, role, target_role, target_company, created_at }` | `AuthContext` | `GET /api/v1/auth/me` | Migrated (bypass removed) | Passed (`pytest` + live) |
| Update Profile | *(Not in Express)* | `PATCH` | `{ name?, target_role?, target_company?, bio?, phone?, linkedin_url?, experience_years? }` | `UserResponse` | `ProfilePage` | `PATCH /api/v1/auth/me` | Added & Migrated | Passed (`pytest` + live) |
| Forgot Password | `/api/forgot-password` | `POST` | `{ email }` | `{ message }` | `AuthModal` | `POST /api/v1/auth/forgot-password` | Migrated | Passed (`pytest`) |

## Resume & Job Description Management

| Operation | Express Endpoint (Retired) | Method | Request Payload | Response Structure | Frontend Consumer | Canonical FastAPI Endpoint | Status | Test Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Get Current Docs | *(Not in Express)* | `GET` | Bearer JWT | `{ has_resume, has_job_description, resume, job_description }` | `App.tsx` | `GET /api/v1/documents/current` | Added & Migrated | Passed (`pytest`) |
| Upload Resume | `/api/upload/resume` | `POST` | `multipart/form-data` (`file` / `raw_text`) | `ResumeResponse` (incl. `skills_extracted`, `projects_extracted`, `experience_summary`, `education_extracted`, `missing_info`, `chunks`) | `ResumeUpload` | `POST /api/v1/resume/upload` | Migrated (PyMuPDF + ChromaDB + Gemini) | Passed (`pytest`) |
| Get Uploaded Resumes | *(Not in Express)* | `GET` | Bearer JWT | `{ resumes: ResumeResponse[] }` | API / Swagger | `GET /api/v1/resume` | Added | Passed (`pytest`) |
| Delete Resume | *(Not in Express)* | `DELETE` | Path `resume_id` | `{ message, deleted_id }` | API / Ownership cleanup | `DELETE /api/v1/resume/{resume_id}` | Added | Passed (`pytest`) |
| ATS Compatibility Score | `/api/ats-score` | `POST` | Bearer JWT | `ATSReportResponse` (`ats_score`, `formatting_score`, `keyword_match_percentage`, `matched_skills`, `missing_skills`, `strengths`, `weaknesses`, `actionable_recommendations`) | `AtsAnalysis` | `POST /api/v1/ats-score` | Migrated (ChromaDB + Gemini) | Passed (`pytest`) |
| Skill Gap Summary | *(FastAPI-only)* | `POST` | Bearer JWT | `SkillGapResponse` | API / Swagger | `POST /api/v1/skill-gap` | Retained & Hardened | Covered in FastAPI |
| Add Job Description | `/api/upload/job-description` | `POST` | `multipart/form-data` (`file` / `raw_text`, `title`, `company`) | `JDResponse` (incl. `required_skills`, `responsibilities`, `technical_requirements`, `chunks`) | `ResumeUpload` | `POST /api/v1/job/upload` | Migrated (ChromaDB + Gemini) | Passed (`pytest`) |
| Get Job Descriptions | *(Not in Express)* | `GET` | Bearer JWT | `{ job_descriptions: JDResponse[] }` | API / Swagger | `GET /api/v1/job` | Added | Passed (`pytest`) |
| Update Job Description | *(Not in Express)* | `PUT` | `{ title?, company?, raw_text? }` | `JDResponse` (re-analyzed & re-indexed) | API / Swagger | `PUT /api/v1/job/{jd_id}` | Added | Passed (`pytest`) |
| Delete Job Description | *(Not in Express)* | `DELETE` | Path `jd_id` | `{ message, deleted_id }` | API / Ownership cleanup | `DELETE /api/v1/job/{jd_id}` | Added | Passed (`pytest`) |

## Interview Engine, Evaluation, Reports & History

| Operation | Express Endpoint (Retired) | Method | Request Payload | Response Structure | Frontend Consumer | Canonical FastAPI Endpoint | Status | Test Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Create Interview Session | *(Implicit in Express)* | `POST` | `{ session_title, category, difficulty, company_name?, role_name? }` | `SessionResponse` | API / Swagger | `POST /api/v1/interview/start` | Retained & Enhanced | Passed (`pytest`) |
| Generate RAG Questions | `/api/generate-questions` | `POST` | `{ category, difficulty, count, custom_topic, rag_mode }` | `{ session_id, rag_mode, top_chunks_retrieved, questions }` | `QuestionGenerator`, `PersonalExperience`, `CompanyPrep` | `POST /api/v1/interview/question` | Migrated (ChromaDB + Gemini) | Passed (`pytest`) |
| Get Session Questions | *(Not in Express)* | `GET` | Path `session_id` | `{ session_id, questions: QuestionResponse[] }` | API / Swagger | `GET /api/v1/interview/sessions/{session_id}/questions` | Added | Passed (`pytest`) |
| Submit & Evaluate Answer | `/api/evaluate-answer` | `POST` | `{ question_id, user_answer }` | `AnswerEvaluationResponse` (incl. `followup_question`, `is_ai_evaluated`) | `MockInterview` | `POST /api/v1/interview/answer` | Migrated (No fake fallback scores) | Passed (`pytest`) |
| Complete Session & Report | `/api/sessions` | `POST` | `{ session_id, session_title?, company_name?, role_name? }` | Serialized `InterviewSession` + `Report` | `MockInterview` | `POST /api/v1/interview/sessions/complete` | Migrated | Passed (`pytest`) |
| Generate/Fetch Report | *(FastAPI-only)* | `GET` | Path `session_id` | Serialized `InterviewSession` + `Report` | `FinalReport` | `GET /api/v1/interview/report/{session_id}` | Hardened (Ownership + real scores) | Passed (`pytest`) |
| Get Interview History | `/api/history` | `GET` | Bearer JWT | `{ sessions: InterviewSession[] }` | `HistoryPage` | `GET /api/v1/interview/history` | Migrated | Passed (`pytest`) |
| Get Single Session | `/api/sessions/:id` | `GET` | Path `session_id` | `{ session: InterviewSession }` | `HistoryPage`, `FinalReport` | `GET /api/v1/interview/sessions/{session_id}` | Migrated (Ownership enforced) | Passed (`pytest`) |

## Dashboard Analytics

| Operation | Express Endpoint (Retired) | Method | Request Payload | Response Structure | Frontend Consumer | Canonical FastAPI Endpoint | Status | Test Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Overview, Analytics, Strong/Weak Skills, Progress & Recent Sessions | `/api/dashboard` | `GET` | Bearer JWT | `{ totalInterviews, totalSessions, totalQuestionsAnswered, averageScore, atsScore, hasResume, hasJobDescription, indexedChunksCount, preparationProgress, strongTopics, weakTopics, recommendedQuestions, recentSessions, scoreTrend }` | `Dashboard` | `GET /api/v1/dashboard` | Migrated (100% SQLAlchemy queries, real empty state) | Passed (`pytest`) |

## System Health & Admin Monitoring (RBAC-Protected)

| Operation | Express Endpoint (Retired) | Method | Request Payload | Response Structure | Frontend Consumer | Canonical FastAPI Endpoint | Status | Test Result |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| System Health Check | *(Not in Express)* | `GET` | Public | `{ status, project, version, environment, database, vector_store, gemini_configured }` | Health probes | `GET /api/v1/health` | Retained & Enhanced | Passed (`pytest` + live proxy) |
| RAG, Vector DB & DB Monitoring | *(Not in Express)* | `GET` | Admin Bearer JWT | `{ rag_monitoring, database_monitoring, recent_events }` | `AdminMonitor` | `GET /api/v1/admin/monitor` | Added (RBAC) | Passed (`pytest`) |
| RAG Playground Retrieval Test | *(Not in Express)* | `POST` | `{ question, doc_type_filter, top_k }` | `{ question, retrieval_latency_ms, llm_latency_ms, model_used, embedding_model, retrieved_chunks, context_passed_to_gemini, final_answer }` | `AdminMonitor` | `POST /api/v1/admin/rag-playground` | Added (RBAC + User-isolated) | Passed (`pytest`) |

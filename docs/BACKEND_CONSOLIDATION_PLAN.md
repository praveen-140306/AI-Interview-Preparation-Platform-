# Backend Consolidation Plan — InterviewPrep

## 1. Existing Backend Architecture (Pre-Consolidation)
Prior to consolidation, the repository contained two disconnected backend servers:
1. **Node.js + Express (`server.ts`, port 3000):** Served Vite middleware in development and exposed `/api/*` endpoints backed by an in-memory JavaScript object (`db = { users, resumes, jobDescriptions, allChunks, sessions }`). It used `pdf-parse`, custom `64`-dim local hash vectors (`src/lib/vectorStore.ts`), silent fallback scores (`82–85`), and a JWT middleware (`authenticateToken`) that silently fell back to `demo-user-1` (`alex@example.com`) whenever a token was missing or invalid.
2. **Python + FastAPI (`backend/main.py`, port 8000):** Modular FastAPI application using SQLAlchemy (`SQLite` locally, `PostgreSQL` in production), Pydantic schemas, ChromaDB, PyMuPDF, and `google-genai`. Originally unused by the React frontend (`src/services/api.ts`), and also contained a `demo-user-1` fallback in `backend/api/auth/jwt.py`, an in-memory `chunks_memory` search path in `vectorstore.py`, hardcoded skill lists, and hardcoded dashboard/evaluation fallbacks.

## 2. Existing Express Endpoints (`server.ts`, Retired)
- `POST /api/register` — In-memory user registration + 7d JWT.
- `POST /api/login` — In-memory credential check + 7d JWT.
- `GET /api/me` — Returned current user (or `demo-user-1` fallback).
- `POST /api/forgot-password` — Simulated recovery message.
- `POST /api/upload/resume` — `multer` memory upload -> `pdf-parse` -> in-memory chunking/vectors.
- `POST /api/upload/job-description` — `multer` memory upload -> `pdf-parse` -> in-memory chunking/vectors.
- `POST /api/generate-questions` — In-memory cosine search + Gemini / hardcoded template fallback.
- `POST /api/evaluate-answer` — In-memory search + Gemini / hardcoded `82/85/80` fallback.
- `POST /api/ats-score` — Resume vs JD comparison via Gemini / hardcoded `84` fallback.
- `POST /api/sessions` — Saved completed session array in memory.
- `GET /api/dashboard` — Computed averages from in-memory `db.sessions` with hardcoded strong/weak topic lists.
- `GET /api/history` — Returned in-memory `db.sessions[userId]`.
- `GET /api/sessions/:id` — Returned single session from `db.sessions[userId]`.

## 3. Canonical FastAPI Endpoints (`backend/main.py`, `/api/v1`)
- **Health (`routers/health.py`):** `GET /api/v1/health`
- **Auth (`routers/auth.py`):** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `POST /api/v1/auth/forgot-password`, `GET /api/v1/auth/me`, `PATCH /api/v1/auth/me`
- **Documents & ATS (`routers/documents.py`):** `GET /api/v1/documents/current`, `GET /api/v1/resume`, `POST /api/v1/resume/upload`, `DELETE /api/v1/resume/{resume_id}`, `GET /api/v1/job`, `POST /api/v1/job/upload`, `PUT /api/v1/job/{jd_id}`, `DELETE /api/v1/job/{jd_id}`, `POST /api/v1/ats-score`, `POST /api/v1/skill-gap`
- **Interview (`routers/interview.py`):** `POST /api/v1/interview/start`, `POST /api/v1/interview/question`, `GET /api/v1/interview/sessions/{session_id}/questions`, `POST /api/v1/interview/answer`, `POST /api/v1/interview/sessions/complete`, `GET /api/v1/interview/report/{session_id}`, `GET /api/v1/interview/history`, `GET /api/v1/interview/sessions/{session_id}`
- **Dashboard (`routers/dashboard.py`):** `GET /api/v1/dashboard`
- **Admin (`routers/admin.py`):** `GET /api/v1/admin/monitor`, `POST /api/v1/admin/rag-playground`

## 4. Frontend API Dependencies (`src/`)
- Centralized in `src/services/api.ts`, configured via `VITE_API_BASE_URL` (default `/api/v1`) and proxied in `vite.config.ts` to `http://127.0.0.1:8000`.
- Consumers:
  - `src/context/AuthContext.tsx` & `src/components/AuthModal.tsx` (Register, Login, Logout, GetMe, Forgot Password)
  - `src/components/ProfilePage.tsx` (Update Profile via `PATCH /api/v1/auth/me`)
  - `src/components/ResumeUpload.tsx` & `src/App.tsx` (GetCurrentDocuments, UploadResume, UploadJobDescription, DeleteResume/JD)
  - `src/components/AtsAnalysis.tsx` (GetAtsScore)
  - `src/components/QuestionGenerator.tsx`, `src/components/PersonalExperience.tsx`, `src/components/CompanyPrep.tsx` (GenerateQuestions)
  - `src/components/MockInterview.tsx` (EvaluateAnswer, CompleteSession/Report)
  - `src/components/HistoryPage.tsx` & `src/components/FinalReport.tsx` (GetHistory, GetSessionById)
  - `src/components/Dashboard.tsx` (GetDashboard)
  - `src/components/AdminMonitor.tsx` (GetAdminMonitor, RunRagPlayground)

## 5. Missing FastAPI Functionality Identified & Resolved
- Missing `logout`, `forgot-password`, `PATCH /auth/me`, `GET /resume`, `GET /job`, `PUT /job/{jd_id}`, `DELETE /resume/{id}`, `DELETE /job/{id}`, `GET /documents/current`, `GET /interview/sessions/{id}/questions`, `POST /interview/sessions/complete`, `GET /interview/history`, `GET /interview/sessions/{id}`, `POST /ats-score`, and `/admin/*` endpoints—all implemented in FastAPI with full SQLAlchemy persistence and ownership checks.
- Missing `chunks` preview array in `ResumeResponse`/`JDResponse` and `followup_question` in `AnswerEvaluationResponse`—added to maintain 100% parity with `ResumeUpload.tsx` and `MockInterview.tsx`.

## 6. Endpoint Migration Mapping
See [docs/API_MIGRATION_MATRIX.md](./API_MIGRATION_MATRIX.md) for the complete per-operation mapping, payloads, responses, frontend consumers, and test verification status.

## 7. Database Dependencies
- **SQLAlchemy (`backend/api/database/session.py`, `backend/api/models/models.py`):** Single relational data access layer supporting SQLite (development/testing with `PRAGMA foreign_keys=ON`) and PostgreSQL (`pool_pre_ping=True`, `pool_size=10`, `max_overflow=20`).
- **Alembic (`alembic.ini`, `backend/alembic/`):** Non-destructive migrations (`0001_v2_schema`).
- **ChromaDB (`backend/api/rag/vectorstore.py`):** Separate persistent vector store (`PersistentClient`) with strict `user_id` metadata filtering.

## 8. Authentication Dependencies
- `bcrypt` password hashing and `python-jose` HS256 JWT tokens with numeric `iat` and `exp` claims.
- `get_current_user` strictly raises `401 Unauthorized` on missing, invalid, or expired tokens (no `demo-user-1` bypass).
- `require_admin` enforces `role == "admin"` (or configured `ADMIN_EMAILS`) and raises `403 Forbidden` otherwise.
- `src/context/AuthContext.tsx` restores sessions solely by verifying stored tokens against `GET /api/v1/auth/me` and clears tokens on `401`.

## 9. Risks & Compatibility Issues
- **Snake-case vs Camel-case Payloads:** FastAPI Pydantic schemas return `snake_case` (e.g., `access_token`, `skills_extracted`, `question_text`), while React components expect `camelCase` (`token`, `skillsExtracted`, `question`). Mitigated cleanly by mapping payloads inside `src/services/api.ts` and returning normalized session objects on `/interview/sessions/*`.
- **Gemini Key Requirement:** Unlike Express (which masked failures with fake `85/100` scores), FastAPI requires a valid `GEMINI_API_KEY` for live embeddings/LLM generation and returns `503`/`429` errors transparently when unavailable.
- **No `.git` Repository in Workspace:** The workspace root does not have a `.git` repository; `server.ts` was retired only after verifying all frontend features against FastAPI.

## 10. Implementation Sequence
1. Inspect full repository, Express endpoints, FastAPI routers, and frontend `api.ts` consumers.
2. Document consolidation plan and full API migration matrix (`docs/`).
3. Harden FastAPI auth, exception handling, logging, database pooling/Alembic, ChromaDB RAG, and Gemini service.
4. Implement all missing FastAPI endpoints (`logout`, `forgot-password`, `GET /resume`, `GET /job`, `PUT /job/{id}`, `GET /interview/sessions/{id}/questions`, `/admin/*`, etc.).
5. Configure Vite `/api` proxy (`vite.config.ts`) and `VITE_API_BASE_URL=/api/v1`, migrate `src/services/api.ts`, and remove demo auth from `AuthContext.tsx`/`AuthModal.tsx`.
6. Execute `pytest` parity, security, RAG, and DB tests + TypeScript/Vite build + live FastAPI/Vite proxy smoke tests.
7. Retire obsolete `server.ts`, `src/lib/vectorStore.ts`, and unused Express npm packages, and update `README.md`.

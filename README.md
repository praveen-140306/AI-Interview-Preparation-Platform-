# InterviewPrep AI — Full-Stack RAG Interview Preparation Platform

**InterviewPrep AI** is a full-stack AI-powered technical and behavioral interview preparation platform built with **React + Vite**, **Python + FastAPI**, **SQLAlchemy** (SQLite for local development, PostgreSQL for production), **ChromaDB** persistent vector storage, and **Google Gemini** for semantic embeddings, ATS resume evaluation, context-grounded question generation, and answer scoring.

---

## Key Features

- **Secure JWT Authentication & Ownership Isolation:** Strict `bcrypt` password hashing, signed HS256 JWT tokens with expiration, and per-user ownership checks across resumes, job descriptions, interview sessions, and reports.
- **Document Processing (PyMuPDF):** Validates and extracts page-numbered text from Resume and Job Description PDFs/TXT files with configurable chunking and overlap.
- **Persistent ChromaDB RAG Pipeline:** Generates semantic embeddings (`gemini-embedding-001` / `text-embedding-004`), persists vectors on disk via `chromadb.PersistentClient`, deduplicates unchanged chunks by SHA-256 content hash, and enforces strict `user_id` metadata filtering.
- **ATS Resume Checker:** Compares uploaded resume chunks and extracted skills against target job requirements to compute ATS alignment, matched/missing skills, and actionable improvements.
- **RAG-Grounded Question Studio & Mock Interview:** Generates Technical, Programming, Project, System Design, HR, and Behavioral questions grounded in the candidate's actual resume and target job description, with text + Web Speech voice dictation, TTS playback, timer, and rubric-based AI evaluation (zero fabricated fallback scores if Gemini is unavailable).
- **Real Database Analytics Dashboard:** Aggregates real completed sessions, average scores, ATS score, strongest/weakest categories, preparation progress, and recent sessions directly from SQLAlchemy.
- **Modern SaaS UI & Themes:** Responsive desktop/tablet/mobile layout with collapsible grouped sidebar, Quick Jump (`Ctrl+K`), Clean Daylight, Ocean Breeze, Warm Paper, and Midnight Dark themes.
- **Admin-Only AI System Monitor & RAG Playground:** Role-protected (`/api/v1/admin/*`) monitoring dashboard displaying RAG telemetry, database counts, error logs, and an interactive RAG Playground inspecting retrieved chunks, similarity scores, and the exact context passed to Gemini.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, jsPDF |
| **Backend** | Python 3.10+, FastAPI, Pydantic v2, Pydantic Settings |
| **ORM & Migrations** | SQLAlchemy 2.0, Alembic |
| **Databases** | SQLite (local dev), PostgreSQL 15 (production / Docker) |
| **Vector Store** | ChromaDB (`PersistentClient` with cosine HNSW index) |
| **AI & Embeddings** | Google Gemini API (`google-genai` SDK: `gemini-3.5-flash-lite`, `gemini-embedding-001`) |
| **Document Parsing** | PyMuPDF (`fitz`) |
| **Auth & Security** | `bcrypt`, `python-jose` (HS256 JWT), Role-Based Access Control (RBAC) |
| **Testing** | `pytest`, FastAPI `TestClient` (`httpx`), TypeScript `tsc`, Vite build |

---

## System Architecture Diagram

```mermaid
flowchart LR
    U["React + Vite Frontend<br/>(Port 3000)"] -->|"/api/v1/* (JWT Bearer)"| API["FastAPI Backend<br/>(Port 8000)"]

    subgraph Backend Services
        API --> Auth["JWT Auth & RBAC<br/>(bcrypt + python-jose)"]
        API --> Parser["PyMuPDF Parser<br/>& Chunker"]
        API --> LLM["Gemini Service<br/>(Retries, Timeouts, Telemetry)"]
        API --> Admin["Admin Monitor<br/>& RAG Playground"]
    end

    API <--> DB[("SQLAlchemy ORM<br/>SQLite / PostgreSQL")]
    Parser -->|"Chunks + user_id metadata"| LLM
    LLM <-->|"Semantic Embeddings"| Chroma[("ChromaDB<br/>PersistentClient")]
    API -->|"User-filtered top-K query"| Chroma
    Chroma -->|"Retrieved Chunks + Citations"| LLM
    LLM -->|"Grounded JSON / Answers"| API
```

---

## RAG Pipeline Architecture

1. **Ingestion:** User uploads a Resume PDF/TXT or Job Description -> `validate_uploaded_file` verifies extension, size limit, and `%PDF` magic bytes -> PyMuPDF extracts page-aware text -> `normalize_text` cleans whitespace.
2. **Chunking:** `chunk_document_text` splits text into overlapping word windows (`CHUNK_SIZE=400`, `CHUNK_OVERLAP=80`) with metadata: `user_id`, `document_id`, `document_type`, `source`, `chunk_id`, `page_number`, `content_hash`, and `citation_source`.
3. **Embedding & Storage:** `llm_service.embed_texts` calls Gemini's embedding model (reusing cached vectors for unchanged `content_hash`), validates vector dimensions, and stores records in ChromaDB (`PersistentClient`) under `CHROMA_PERSIST_DIR`.
4. **User-Isolated Retrieval:** Every query (`search_top_k`) requires `user_id` and executes `collection.query(..., where={"user_id": user_id})` (or `$and` with `document_type`), preventing cross-user retrieval.
5. **Grounded Generation:** Retrieved chunks and source citations are injected directly into the Gemini prompt with explicit instructions not to fabricate skills or experience absent from the context.

---

## Database Architecture

Managed by SQLAlchemy (`backend/api/models/models.py`) and Alembic (`backend/alembic/`):

- `users`: Account credentials (`password_hash`), `role` (`user` | `admin`), `is_active`, target role/company, timestamps.
- `profiles`: Extended candidate bio, phone, LinkedIn URL, experience years (`1:1` with `users`).
- `resumes`: Uploaded filename, file size, chunk count, extracted text, structured skills/projects/experience/education/missing_info, latest `ats_score`.
- `job_descriptions`: Target role, company, chunk count, raw text, required skills, responsibilities, technical requirements.
- `interview_sessions`: Links `user_id`, optional `resume_id`/`job_description_id`, status (`in_progress` | `completed`), overall/accuracy/communication averages.
- `questions`: Session-ordered questions, `rag_mode`, `expected_topics`, `rag_citations`, `retrieved_chunks`.
- `answers`: Candidate response, rubric scores, feedback, improvement tips, ideal sample answer, `is_ai_evaluated`, `evaluation_status`.
- `reports`: Aggregated session report, strong/weak areas, recommended questions, learning roadmap, hiring recommendation.
- `ai_event_logs`: Sanitized telemetry (`operation`, `model_name`, `status`, `latency_ms`, `retrieved_chunk_count`, `retrieved_doc_ids`, `similarity_scores`, token counts, errors) for Admin Monitoring.

---

## Setup & Installation

### 1. Environment Variables
Copy `.env.example` to `.env` and configure your values:

```bash
cp .env.example .env
```

Required / important variables in `.env`:
- `GEMINI_API_KEY`: Your Google Gemini API key from Google AI Studio (required for live embeddings and AI generation).
- `JWT_SECRET`: Strong random secret key (`python -c "import secrets; print(secrets.token_urlsafe(48))"`). Required in `production`.
- `DATABASE_URL`: Defaults to `sqlite:///./ai_interview_prep.db`; use `postgresql://user:pass@host:5432/db` in production.
- `CHROMA_PERSIST_DIR`: Directory for persistent ChromaDB storage (default `./chroma_db_store`).
- `ADMIN_EMAILS`: Comma-separated emails automatically granted `admin` role upon registration.

### 2. Backend Setup & Database Migrations

```bash
# Install Python dependencies
pip install -r backend/requirements.txt

# Apply Alembic database migrations
python -m alembic upgrade head

# Start the FastAPI backend (http://localhost:8000)
python -m uvicorn backend.main:app --host 0.0.0.0 --port 8000 --reload
```

Swagger API documentation is available at: `http://localhost:8000/docs`.

### 3. Frontend Setup

```bash
# Install Node dependencies
npm install

# Start Vite dev server (http://localhost:3000, proxies /api -> http://127.0.0.1:8000)
npm run dev
```

### 4. Production Build & Docker Deployment

```bash
# Build frontend static bundle
npm run build

# Or run PostgreSQL + FastAPI backend via Docker Compose (requires .env with POSTGRES_PASSWORD, JWT_SECRET, GEMINI_API_KEY)
docker compose up --build -d
```

---

## API Overview (`/api/v1`)

| Group | Endpoints |
| --- | --- |
| **Health** | `GET /api/v1/health` |
| **Auth** | `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `PATCH /api/v1/auth/me` |
| **Documents & ATS** | `GET /api/v1/documents/current`, `POST /api/v1/resume/upload`, `POST /api/v1/job/upload`, `DELETE /api/v1/resume/{id}`, `DELETE /api/v1/job/{id}`, `POST /api/v1/ats-score`, `POST /api/v1/skill-gap` |
| **Interview Engine** | `POST /api/v1/interview/start`, `POST /api/v1/interview/question`, `POST /api/v1/interview/answer`, `POST /api/v1/interview/sessions/complete`, `GET /api/v1/interview/report/{session_id}`, `GET /api/v1/interview/history`, `GET /api/v1/interview/sessions/{session_id}` |
| **Dashboard** | `GET /api/v1/dashboard` |
| **Admin (RBAC)** | `GET /api/v1/admin/monitor`, `POST /api/v1/admin/rag-playground` |

---

## Testing Instructions

### Backend Tests (Auth, Security, RAG Persistence & Isolation, Dashboard, Gemini Failures)
```bash
python -m pytest -v backend/tests
```

### Frontend Typecheck & Production Build
```bash
npm run lint
npm run build
```

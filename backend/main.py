from contextlib import asynccontextmanager
import importlib
from pathlib import Path
import sys
import time
import types
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

# Support both repo-root (`backend.main:app`) and Vercel `root: "backend"` (`main:app`)
_BACKEND_DIR = Path(__file__).resolve().parent
if "backend" not in sys.modules:
    try:
        importlib.import_module("backend.api")
    except ModuleNotFoundError:
        _backend_pkg = types.ModuleType("backend")
        _backend_pkg.__path__ = [str(_BACKEND_DIR)]
        sys.modules["backend"] = _backend_pkg

from backend.api.core.config import settings
from backend.api.core.exceptions import register_exception_handlers
from backend.api.core.logging import logger
from backend.api.database.session import engine, Base
from backend.api.routers import health, auth, documents, interview, dashboard, admin


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info(f"Starting {settings.PROJECT_NAME} v{settings.VERSION} [{settings.ENV}]")
    # Ensure database schema exists (Alembic handles incremental migrations in deployment)
    Base.metadata.create_all(bind=engine)
    logger.info("Database connection verified and schema ready.")
    yield
    logger.info(f"Shutting down {settings.PROJECT_NAME}")


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Production-grade AI Interview Preparation Platform powered by FastAPI, SQLAlchemy, ChromaDB RAG, and Google Gemini.",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

register_exception_handlers(app)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    start_time = time.perf_counter()
    response = await call_next(request)
    process_time = (time.perf_counter() - start_time) * 1000.0
    logger.info(
        f"{request.method} {request.url.path} - Status {response.status_code} - {process_time:.2f}ms"
    )
    return response


app.include_router(health.router, prefix=settings.API_V1_STR)
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(documents.router, prefix=settings.API_V1_STR)
app.include_router(interview.router, prefix=settings.API_V1_STR)
app.include_router(dashboard.router, prefix=settings.API_V1_STR)
app.include_router(admin.router, prefix=settings.API_V1_STR)


@app.get("/")
def root():
    return {
        "message": f"Welcome to {settings.PROJECT_NAME} API",
        "version": settings.VERSION,
        "docs": "/api/docs",
        "health": f"{settings.API_V1_STR}/health",
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host="0.0.0.0", port=settings.PORT, reload=settings.DEBUG)

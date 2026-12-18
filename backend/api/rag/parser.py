import re
from typing import List, Tuple
from fastapi import HTTPException, status

ALLOWED_EXTENSIONS = {".pdf", ".txt"}


def normalize_text(text: str) -> str:
    if not text:
        return ""
    cleaned = text.replace("\r\n", "\n").replace("\r", "\n").replace("\t", " ")
    # Remove non-printable control characters except newline
    cleaned = re.sub(r"[\x00-\x09\x0b-\x1f\x7f]", " ", cleaned)
    cleaned = re.sub(r" {2,}", " ", cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip()


def validate_uploaded_file(filename: str, content: bytes, max_bytes: int) -> str:
    safe_name = (filename or "").strip()
    if not safe_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file must have a valid filename.",
        )

    lower_name = safe_name.lower()
    ext = "." + lower_name.rsplit(".", 1)[-1] if "." in lower_name else ""
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Only PDF (.pdf) and plain text (.txt) files are allowed.",
        )

    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    if len(content) > max_bytes:
        max_mb = round(max_bytes / (1024 * 1024), 1)
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {max_mb} MB.",
        )

    if ext == ".pdf" and not content.lstrip().startswith(b"%PDF"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid PDF file header. Please upload a genuine, uncorrupted PDF document.",
        )

    return ext


def extract_pages_from_pdf_bytes(pdf_bytes: bytes) -> List[Tuple[int, str]]:
    try:
        import fitz  # PyMuPDF
    except ImportError as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"PyMuPDF (fitz) is not installed on the server: {exc}",
        )

    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not parse PDF file. It may be corrupted or password-protected: {exc}",
        )

    pages: List[Tuple[int, str]] = []
    try:
        for page_idx in range(len(doc)):
            page = doc.load_page(page_idx)
            page_text = normalize_text(page.get_text("text"))
            if page_text:
                pages.append((page_idx + 1, page_text))
    finally:
        doc.close()

    return pages


def extract_text_from_uploaded_bytes(filename: str, content: bytes, max_bytes: int) -> Tuple[str, List[Tuple[int, str]]]:
    ext = validate_uploaded_file(filename, content, max_bytes)
    if ext == ".pdf":
        pages = extract_pages_from_pdf_bytes(content)
        full_text = "\n\n".join(text for _, text in pages).strip()
        return full_text, pages

    try:
        decoded = content.decode("utf-8")
    except UnicodeDecodeError:
        decoded = content.decode("latin-1", errors="ignore")
    cleaned = normalize_text(decoded)
    pages = [(1, cleaned)] if cleaned else []
    return cleaned, pages

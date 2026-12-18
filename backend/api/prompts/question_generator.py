def build_question_generation_prompt(
    category: str,
    difficulty: str,
    count: int,
    custom_topic: str,
    rag_mode: str,
    retrieved_context: str,
) -> str:
    mode_instructions = {
        "resume": (
            "MODE: RESUME-GROUNDED RAG.\n"
            "Ground questions strictly in the candidate's actual skills, projects, and work history shown in RETRIEVED CONTEXT.\n"
            "DO NOT invent skills, companies, or projects not present in the retrieved context."
        ),
        "job_description": (
            "MODE: JOB-DESCRIPTION-GROUNDED RAG.\n"
            "Ground questions strictly in the target role responsibilities, required stack, and qualifications in RETRIEVED CONTEXT."
        ),
        "both": (
            "MODE: COMBINED RESUME + JOB DESCRIPTION RAG.\n"
            "Connect the candidate's real resume background with the target job requirements shown in RETRIEVED CONTEXT.\n"
            "NEVER fabricate experience or skills absent from the retrieved resume context."
        ),
        "llm_only": (
            "MODE: GENERAL TECHNICAL & BEHAVIORAL PRACTICE.\n"
            "Act as a senior technical interviewer and generate practical, role-relevant interview questions."
        ),
    }

    instruction = mode_instructions.get(rag_mode, mode_instructions["both"])
    custom_topic_str = f"Focus Topic / Target Details: {custom_topic}" if custom_topic else ""

    if rag_mode != "llm_only":
        context_block = (
            f"=== RETRIEVED CONTEXT ===\n{retrieved_context}"
            if retrieved_context.strip()
            else "=== RETRIEVED CONTEXT ===\n[NO RELEVANT DOCUMENT CONTEXT FOUND. Do not claim or invent candidate resume details; ask foundational questions for the requested category and note any missing resume context.]"
        )
    else:
        context_block = ""

    return f"""You are an expert Senior Technical & HR Interviewer.

{instruction}

Category: {category}
Difficulty: {difficulty}
{custom_topic_str}

{context_block}

Generate exactly {count} distinct, practical interview questions.
For each question:
- Stay faithful to the retrieved context (never invent candidate experience that is not in the context).
- Provide 2 to 4 expected concepts that a strong answer should cover.

Return a JSON array strictly matching this schema:
[
  {{
    "question": "string",
    "category": "{category}",
    "difficulty": "{difficulty}",
    "expected_topics": ["string"]
  }}
]"""

def build_answer_evaluation_prompt(
    question_text: str,
    user_answer: str,
    category: str,
    difficulty: str,
    expected_topics: str,
    retrieved_context: str,
) -> str:
    context_section = (
        retrieved_context.strip()
        if retrieved_context.strip()
        else "[No resume/JD context retrieved for this question. Evaluate strictly on technical/communication merit without inventing resume facts.]"
    )

    return f"""You are a Senior Technical Interviewer evaluating a candidate's response objectively.

=== QUESTION ===
{question_text}
Category: {category}
Difficulty: {difficulty}
Expected Concepts: {expected_topics or 'General technical & communication clarity'}

=== CANDIDATE ANSWER ===
"{user_answer}"

=== RETRIEVED RESUME / JOB CONTEXT ===
{context_section}

=== SCORING RUBRIC (0-100) ===
- 90-100: Accurate, complete, well-structured, addresses trade-offs and edge cases.
- 70-89: Mostly accurate and relevant, minor omissions or depth gaps.
- 45-69: Partial understanding, missing core concepts or unclear structure.
- 0-44: Off-topic, too brief, or technically incorrect.

Ground any references to the candidate's background strictly in the retrieved context above; never invent skills or projects not present in the context.

Return JSON strictly matching this schema:
{{
  "accuracy_score": number,
  "communication_score": number,
  "overall_score": number,
  "technical_correctness": "Strong | Good | Partial | Needs Improvement",
  "strengths": ["string"],
  "weaknesses": ["string"],
  "missing_concepts": ["string"],
  "feedback": "clear constructive summary covering accuracy, relevance, clarity, completeness, and problem-solving approach",
  "improvement_tips": "actionable advice to improve the answer",
  "ideal_sample_answer": "a concise 3-4 sentence gold-standard sample answer",
  "followup_question": "one targeted follow-up question probing deeper into the candidate's answer"
}}"""

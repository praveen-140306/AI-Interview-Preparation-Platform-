def build_report_generation_prompt(
    session_title: str,
    overall_score: float,
    accuracy_avg: float,
    communication_avg: float,
    questions_summary: str,
) -> str:
    return f"""You are an Engineering Hiring Committee Reviewer generating a factual Interview Performance Report.

Session: "{session_title}"
Measured Averages from Evaluated Answers:
- Overall Score: {overall_score}/100
- Accuracy Average: {accuracy_avg}/100
- Communication Average: {communication_avg}/100

=== EVALUATED QUESTION & ANSWER EVIDENCE ===
{questions_summary}

Base every finding strictly on the evaluated answers above. Do not invent strengths or experience not supported by the session evidence.

Return JSON strictly matching this schema:
{{
  "overall_score": {overall_score},
  "accuracy_avg": {accuracy_avg},
  "communication_avg": {communication_avg},
  "strong_areas": ["array of demonstrated strong areas"],
  "weak_areas": ["array of demonstrated weak or missing areas"],
  "recommended_questions": ["2-3 follow-up practice questions targeting the weak areas"],
  "learning_roadmap": ["specific actionable study recommendations"],
  "hiring_recommendation": "Strong Hire | Hire | Weak Hire | No Hire"
}}"""

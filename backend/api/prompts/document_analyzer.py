def build_resume_analysis_prompt(resume_text: str) -> str:
    return f"""Analyze the following resume text carefully.
Extract ONLY facts explicitly stated in the text. NEVER invent skills, projects, experience, or education that are not present.

=== RESUME TEXT ===
{resume_text[:10000]}

Return JSON strictly matching this schema:
{{
  "candidate_name": "string or null",
  "skills_extracted": ["list of explicit technical skills, languages, frameworks, databases, and tools"],
  "projects_extracted": ["short 1-line summary of each stated project"],
  "experience_summary": ["short 1-line summary of each stated work role"],
  "education_extracted": ["degree / institution entries explicitly stated"],
  "missing_info": ["important resume sections or details that appear missing, e.g. GitHub link, quantified metrics, testing experience"]
}}"""


def build_jd_analysis_prompt(title: str, company: str, jd_text: str) -> str:
    return f"""Analyze the following Job Description carefully.
Extract ONLY requirements and responsibilities stated in the text.

Target Role: {title}
Company: {company}

=== JOB DESCRIPTION ===
{jd_text[:10000]}

Return JSON strictly matching this schema:
{{
  "required_skills": ["list of required/preferred technical skills and tools"],
  "responsibilities": ["key role responsibilities"],
  "technical_requirements": ["system, architecture, scale, or domain requirements"]
}}"""


def build_ats_comparison_prompt(
    resume_context: str,
    jd_context: str,
    resume_skills: list,
    jd_skills: list,
) -> str:
    return f"""You are an ATS (Applicant Tracking System) & Technical Recruiter Auditor.
Compare the candidate's resume context against the job description context strictly using the text provided below.
Never fabricate skills on the resume that are not present.

=== RESUME CONTEXT ===
{resume_context[:6000]}

Extracted Resume Skills: {resume_skills}

=== JOB DESCRIPTION CONTEXT ===
{jd_context[:6000]}

Extracted Job Skills: {jd_skills}

Return JSON strictly matching this schema:
{{
  "ats_score": number,
  "formatting_score": number,
  "keyword_match_percentage": number,
  "matched_skills": ["skills present in both resume and JD"],
  "missing_skills": ["JD skills not clearly evidenced in the resume"],
  "strengths": ["specific alignment strengths"],
  "weaknesses": ["specific gaps relative to the JD"],
  "actionable_recommendations": ["concrete steps to improve resume alignment"]
}}"""

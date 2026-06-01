"""OpenAI-powered AI service for resume optimization, cover letters, and matching."""
import json
import re
from typing import List, Dict, Tuple, Any
from openai import OpenAI
from app.config import OPENAI_API_KEY

client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY and OPENAI_API_KEY != "sk-your-openai-api-key-here" else None


import logging

logger = logging.getLogger("autoapply.ai_service")


def _call_openai(system_prompt: str, user_prompt: str, max_tokens: int = 2000, json_format: bool = False) -> str:
    """Make a ChatGPT API call with error handling, logging, and JSON mode support."""
    if not client:
        logger.warning("OpenAI client not configured. Falling back to mock engine.")
        return _mock_response(system_prompt, user_prompt)
    
    try:
        logger.info(f"Initiating OpenAI API request (max_tokens={max_tokens}, json_format={json_format})...")
        params = {
            "model": "gpt-3.5-turbo",
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "max_tokens": max_tokens,
            "temperature": 0.7,
        }
        if json_format:
            params["response_format"] = {"type": "json_object"}
            
        response = client.chat.completions.create(**params)
        logger.info("OpenAI API request completed successfully.")
        return response.choices[0].message.content.strip()
    except Exception as e:
        logger.error(f"OpenAI API call failed: {str(e)}. Falling back to mock engine.")
        return _mock_response(system_prompt, user_prompt)


def optimize_resume(resume_text: str, job_description: str) -> Dict:
    """Optimize resume text for a specific job description. Returns optimized text, ATS score, and suggestions."""
    system_prompt = """You are an expert resume optimizer and ATS specialist.
Analyze the resume against the job description and return a JSON object with:
{
    "optimized_text": "The rewritten resume with improved bullet points and ATS keywords",
    "ats_score": 85,
    "keyword_matches": ["keyword1", "keyword2"],
    "missing_keywords": ["keyword3", "keyword4"],
    "suggestions": ["suggestion1", "suggestion2"]
}
Return ONLY valid JSON, no markdown."""

    user_prompt = f"RESUME:\n{resume_text}\n\nJOB DESCRIPTION:\n{job_description}"
    raw = _call_openai(system_prompt, user_prompt, max_tokens=3000, json_format=True)

    try:
        # Try to extract JSON from the response
        json_match = re.search(r'\{.*\}', raw, re.DOTALL)
        if json_match:
            return json.loads(json_match.group())
        return json.loads(raw)
    except (json.JSONDecodeError, AttributeError):
        return {
            "optimized_text": raw,
            "ats_score": 72.0,
            "keyword_matches": [],
            "missing_keywords": [],
            "suggestions": ["Could not parse structured response. See optimized text above."]
        }


def generate_cover_letter(resume_text: str, job_description: str, company: str, title: str) -> str:
    """Generate a personalized cover letter."""
    system_prompt = """You are an expert career consultant. Write a compelling, professional cover letter.
- Be specific to the company and role
- Reference relevant experience from the resume
- Keep it under 400 words
- Use a confident but professional tone
- Do NOT include placeholder brackets like [Your Name]"""

    user_prompt = f"""Write a cover letter for:
Company: {company or 'the company'}
Position: {title or 'the role'}

MY RESUME:
{resume_text}

JOB DESCRIPTION:
{job_description}"""

    return _call_openai(system_prompt, user_prompt, max_tokens=1500)


def calculate_match_score(resume_text: str, job_description: str) -> Dict:
    """Calculate how well a resume matches a job description."""
    system_prompt = """You are a recruitment matching engine. Analyze resume-job fit and return JSON:
{
    "overall_score": 78,
    "skill_matches": ["Python", "React", "SQL"],
    "missing_skills": ["Kubernetes", "GraphQL"],
    "recommendations": ["Add cloud experience", "Highlight leadership"]
}
Return ONLY valid JSON."""

    user_prompt = f"RESUME:\n{resume_text}\n\nJOB:\n{job_description}"
    raw = _call_openai(system_prompt, user_prompt, max_tokens=1000, json_format=True)

    try:
        json_match = re.search(r'\{.*\}', raw, re.DOTALL)
        if json_match:
            return json.loads(json_match.group())
        return json.loads(raw)
    except (json.JSONDecodeError, AttributeError):
        return {
            "overall_score": 65.0,
            "skill_matches": [],
            "missing_skills": [],
            "recommendations": ["Unable to parse. Please try again."]
        }


def generate_interview_prep(job_description: str, title: str) -> List[Dict]:
    """Generate interview preparation questions with sample answers."""
    system_prompt = """You are an interview coach. Generate 8 interview questions with sample answers.
Return a JSON object with a 'questions' key:
{
    "questions": [
        {"question": "...", "category": "technical|behavioral|situational", "sample_answer": "...", "tip": "..."}
    ]
}
Return ONLY valid JSON."""

    user_prompt = f"Position: {title or 'Software Engineer'}\n\nJOB DESCRIPTION:\n{job_description}"
    raw = _call_openai(system_prompt, user_prompt, max_tokens=3000, json_format=True)

    try:
        json_match = re.search(r'\{.*\}', raw, re.DOTALL)
        data = json.loads(json_match.group() if json_match else raw)
        return data.get("questions", [])
    except (json.JSONDecodeError, AttributeError, KeyError):
        return [{"question": "Tell me about yourself", "category": "behavioral",
                 "sample_answer": "Focus on relevant experience.", "tip": "Keep it under 2 minutes."}]


def extract_skills_from_text(text: str) -> List[str]:
    """Extract technical and professional skills from text."""
    # Pattern-based extraction (works without API)
    common_skills = [
        "python", "javascript", "typescript", "react", "angular", "vue", "node.js",
        "java", "c++", "c#", "go", "rust", "ruby", "php", "swift", "kotlin",
        "sql", "postgresql", "mongodb", "mysql", "redis", "elasticsearch",
        "aws", "azure", "gcp", "docker", "kubernetes", "terraform", "jenkins",
        "git", "ci/cd", "rest", "graphql", "microservices", "agile", "scrum",
        "machine learning", "deep learning", "nlp", "computer vision", "pytorch",
        "tensorflow", "pandas", "numpy", "scikit-learn", "spark", "hadoop",
        "html", "css", "tailwind", "bootstrap", "figma", "ui/ux",
        "fastapi", "flask", "django", "spring", "express", ".net",
        "linux", "bash", "powershell", "networking", "security",
        "data analysis", "data engineering", "data science", "analytics",
        "project management", "leadership", "communication", "problem solving",
    ]
    text_lower = text.lower()
    found = [s for s in common_skills if s in text_lower]
    return list(set(found))


def parse_resume_text(resume_text: str) -> Dict:
    """Parse resume text using LLM to extract structured skills, education, and experience."""
    system_prompt = """You are an advanced resume parser. Extract structured details from the resume text and return a JSON object with:
{
    "skills": ["Skill1", "Skill2"],
    "education": [
        {
            "school": "University/College Name",
            "degree": "Bachelor of Science / Master etc.",
            "major": "Computer Science / Physics etc.",
            "graduation_year": "2023"
        }
    ],
    "experience": [
        {
            "company": "Company Name",
            "title": "Job Title",
            "start_date": "YYYY-MM or Present",
            "end_date": "YYYY-MM or Present",
            "description": "Responsibilities and bullet points"
        }
    ]
}
Return ONLY valid JSON, no markdown formatting or comments."""

    user_prompt = f"RESUME TEXT:\n{resume_text}"
    
    if not client:
        # Generate smart mock parsing based on text patterns
        skills = extract_skills_from_text(resume_text)
        
        # Simple heuristics for Mock Education
        education = []
        edu_keywords = ["university", "college", "institute", "school", "bs", "ms", "phd", "bachelor", "master", "degree"]
        lines = resume_text.split("\n")
        for line in lines:
            if any(k in line.lower() for k in edu_keywords) and len(line.strip()) > 5:
                # Mock school extraction
                education.append({
                    "school": line.strip()[:100],
                    "degree": "Degree",
                    "major": "Field of Study",
                    "graduation_year": "2020-2024"
                })
                if len(education) >= 2:
                    break
        if not education:
            education = [{
                "school": "Example University",
                "degree": "Bachelor of Science",
                "major": "Computer Science",
                "graduation_year": "2024"
            }]

        # Simple heuristics for Mock Experience
        experience = []
        exp_keywords = ["engineer", "developer", "manager", "intern", "architect", "analyst", "specialist"]
        for line in lines:
            if any(k in line.lower() for k in exp_keywords) and len(line.strip()) > 5:
                experience.append({
                    "company": "Example Company",
                    "title": line.strip()[:100],
                    "start_date": "2021",
                    "end_date": "Present",
                    "description": "Contributed to backend API development, deployment, and testing."
                })
                if len(experience) >= 2:
                    break
        if not experience:
            experience = [{
                "company": "Example Tech Corp",
                "title": "Software Engineer",
                "start_date": "2022-06",
                "end_date": "Present",
                "description": "Developed web applications and scalable database APIs."
            }]
            
        return {
            "skills": [s.title() for s in skills[:15]],
            "education": education,
            "experience": experience
        }
        
    raw = _call_openai(system_prompt, user_prompt, max_tokens=2500, json_format=True)
    try:
        json_match = re.search(r'\{.*\}', raw, re.DOTALL)
        if json_match:
            return json.loads(json_match.group())
        return json.loads(raw)
    except (json.JSONDecodeError, AttributeError):
        return {
            "skills": [],
            "education": [],
            "experience": []
        }


# ── Mock responses when no API key is configured ──────────────────────────────
def _mock_response(system_prompt: str, user_prompt: str) -> str:
    """Generate realistic mock responses for demo mode."""
    if "cover letter" in system_prompt.lower():
        return """Dear Hiring Manager,

I am writing to express my strong interest in this position. With my background in software development and data analysis, I am confident I can make a meaningful contribution to your team.

Throughout my career, I have developed expertise in building scalable applications and working with cross-functional teams. My experience aligns well with the requirements outlined in your job description.

I am particularly drawn to this opportunity because of the innovative work your company is doing. I believe my technical skills combined with my passion for solving complex problems make me an ideal candidate.

I would welcome the opportunity to discuss how my experience and skills can benefit your team. Thank you for considering my application.

Best regards"""

    if "matching" in system_prompt.lower() or "recruitment" in system_prompt.lower():
        return json.dumps({
            "overall_score": 76,
            "skill_matches": ["Python", "JavaScript", "SQL", "React", "Git"],
            "missing_skills": ["Kubernetes", "GraphQL", "AWS Certification"],
            "recommendations": [
                "Add more cloud infrastructure experience",
                "Highlight any DevOps or CI/CD pipeline work",
                "Quantify achievements with metrics where possible"
            ]
        })

    if "interview" in system_prompt.lower():
        return json.dumps([
            {"question": "Tell me about a challenging project you've worked on.", "category": "behavioral",
             "sample_answer": "Describe the project, your role, challenges faced, and outcomes achieved.", "tip": "Use the STAR method."},
            {"question": "How do you handle tight deadlines?", "category": "behavioral",
             "sample_answer": "Discuss prioritization, communication, and time management strategies.", "tip": "Give a specific example."},
            {"question": "Explain your experience with the technologies listed in the job description.", "category": "technical",
             "sample_answer": "Map your experience to each technology mentioned.", "tip": "Be honest about your proficiency level."},
            {"question": "How would you design a scalable system for this use case?", "category": "technical",
             "sample_answer": "Discuss architecture, tradeoffs, and scalability considerations.", "tip": "Think aloud and show your reasoning."},
            {"question": "Where do you see yourself in 5 years?", "category": "behavioral",
             "sample_answer": "Show ambition while aligning with the company's growth.", "tip": "Be genuine and realistic."},
        ])

    # Default: resume optimization mock
    return json.dumps({
        "optimized_text": user_prompt.split("RESUME:")[-1].split("JOB")[0].strip() if "RESUME:" in user_prompt else "Optimized resume content would appear here.",
        "ats_score": 78,
        "keyword_matches": ["Python", "JavaScript", "Data Analysis", "API Development"],
        "missing_keywords": ["Cloud Computing", "CI/CD", "Agile Methodology"],
        "suggestions": [
            "Add quantifiable metrics to bullet points (e.g., 'Improved performance by 40%')",
            "Include relevant certifications",
            "Use action verbs at the start of each bullet point",
            "Add keywords from the job description naturally"
        ]
    })


def generate_interview_questions(job_title: str, session_type: str, resume_text: str = "") -> List[Dict[str, Any]]:
    """Generate tailored mock interview questions based on job description, session types, and resumes."""
    system_prompt = """You are an elite tech recruiter and interviewer.
Generate exactly 5 mock interview questions tailored to the specified job title and interview type (technical, behavioral, or mixed).
If a resume is provided, customize the questions to check specific skills or background listed in the resume.
Return a JSON object containing a "questions" key with a list of objects. Each object MUST have:
{
    "questions": [
        {
            "question_text": "The actual question here",
            "model_answer": "An exemplary response explaining what a strong candidate would highlight"
        }
    ]
}
Return ONLY valid JSON, no markdown."""

    user_prompt = f"Job Title: {job_title}\nSession Type: {session_type}\nResume Profile:\n{resume_text}"
    raw = _call_openai(system_prompt, user_prompt, max_tokens=2500, json_format=True)
    try:
        json_match = re.search(r'\{.*\}', raw, re.DOTALL)
        data = json.loads(json_match.group() if json_match else raw)
        return data.get("questions", [])
    except Exception as e:
        logger.error(f"Failed to generate interview questions: {e}")
        # Return fallback questions
        fallback = [
            {"question_text": f"Tell me about your experience working as a {job_title}.", "model_answer": "Describe your background, core technical skills, and how they relate to the role."},
            {"question_text": "Explain a time you had to troubleshoot a difficult bug or complex issue.", "model_answer": "Use the STAR method: describe the Situation, Task, Action you took, and final Result."},
            {"question_text": "How do you stay up-to-date with new technologies and frameworks?", "model_answer": "Mention newsletters, blogs, side projects, online courses, and community events."},
            {"question_text": "Describe your experience working in an Agile/Scrum team environment.", "model_answer": "Discuss standups, retrospectives, sprints, and collaborating with product managers."},
            {"question_text": "What is your approach to code reviews and ensuring code quality?", "model_answer": "Explain constructive feedback, linters, tests, and standard patterns."}
        ]
        return fallback


def evaluate_interview_answer(question_text: str, user_answer: str) -> Dict[str, Any]:
    """Evaluate the user's answer, returning feedback score and ideal model answers."""
    system_prompt = """You are an expert AI technical interviewer.
Evaluate the user's response to the interview question. Provide constructive feedback, a score from 0.0 to 10.0, and an improved ideal model answer.
Return a JSON object with:
{
    "score": 8.5,
    "feedback": "Constructive feedback details...",
    "model_answer": "An optimized, high-impact version of how the user could answer this question"
}
Return ONLY valid JSON, no markdown."""

    user_prompt = f"QUESTION: {question_text}\nUSER ANSWER: {user_answer}"
    raw = _call_openai(system_prompt, user_prompt, max_tokens=1500, json_format=True)
    try:
        json_match = re.search(r'\{.*\}', raw, re.DOTALL)
        return json.loads(json_match.group() if json_match else raw)
    except Exception as e:
        logger.error(f"Failed to evaluate interview answer: {e}")
        return {
            "score": 7.0,
            "feedback": "Your answer is reasonable but could be expanded with more specific details and impact metrics.",
            "model_answer": "Use the STAR method: Situation, Task, Action, Result. Highlight direct contributions."
        }


import httpx
import json
import os

from pathlib import Path
from dotenv import load_dotenv

from review_models import PullRequestReview


# ==========================================
# Groq Configuration
# ==========================================

# Load environment variables from backend/.env
load_dotenv(
    dotenv_path=Path(__file__).with_name(".env")
)

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"

GROQ_API_KEY = os.getenv("GROQ_API_KEY")

MODEL_NAME = "openai/gpt-oss-20b"


# ==========================================
# Generate AI Response using Groq
# ==========================================

def generate_ai_response(prompt: str, output_format=None):

    if not GROQ_API_KEY:
        raise ValueError(
            "GROQ_API_KEY is not configured. "
            "Check the backend/.env file."
        )

    payload = {
        "model": MODEL_NAME,
        "messages": [
            {
                "role": "user",
                "content": prompt
            }
        ],
        "temperature": 0.2
    }

    # Request JSON output when required
    if output_format == "json":
        payload["response_format"] = {
            "type": "json_object"
        }

    response = httpx.post(
        GROQ_API_URL,
        headers={
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json"
        },
        json=payload,
        timeout=120.0
    )

    response.raise_for_status()

    result = response.json()

    return result["choices"][0]["message"]["content"]


# ==========================================
# Review GitHub Pull Request
# ==========================================

def review_pull_request(files: list):

    review_prompt = """
You are a security-focused senior software engineer.

Your task is to review GitHub Pull Request code changes
and identify REAL security vulnerabilities and bugs.

IMPORTANT:
Analyze the actual code in each provided diff.
Do not make assumptions about code that is not shown.

SECURITY CHECKS:

1. HARDCODED CREDENTIALS
Look for passwords, API keys, access tokens,
and other sensitive credentials directly written in code.

2. SQL INJECTION
Look for SQL queries that directly concatenate
or interpolate untrusted user input.

3. COMMAND INJECTION
Look for user-controlled input passed directly
to operating system commands.

4. UNSAFE INPUT HANDLING
Look for user input used without appropriate
validation or sanitization where it creates a
demonstrable security risk.

STRICT REVIEW RULES:

1. Report only issues supported by actual code evidence.
2. Every finding MUST include an exact code snippet
   copied from the provided diff.
3. Every finding MUST explain why the code is vulnerable.
4. Identify the exact filename containing the issue.
5. Do not report a file as vulnerable simply because
   it introduces a new function or feature.
6. Do not report missing tests or documentation as
   security vulnerabilities.
7. Do not invent requirements or vulnerabilities.
8. Do not report optional improvements as bugs.
9. Do not report the same issue multiple times.
10. If no demonstrable issue exists, return an empty
    findings array.

SEVERITY:

High:
A vulnerability that could directly expose sensitive
data, allow unauthorized access, or compromise the system.

Medium:
A real security weakness with limited or conditional impact.

Low:
A minor, demonstrable security issue with limited impact.

OUTPUT FORMAT:

Return ONLY valid JSON.

Use exactly these fields:

{
    "summary": "Short review summary",
    "findings": [
        {
            "severity": "High",
            "filename": "path/to/file.py",
            "evidence": "Exact vulnerable code snippet",
            "explanation": "Why this code creates a vulnerability",
            "suggested_fix": "A practical way to fix the issue"
        }
    ],
    "overall_assessment": "Overall security assessment"
}

IMPORTANT:
Do not create findings based on assumptions.
If the provided code does not demonstrate a vulnerability,
return an empty findings array.
"""

    # Add changed files and code diffs to the review prompt
    for file in files:

        review_prompt += f"""

Filename: {file['filename']}
Status: {file['status']}
Additions: {file['additions']}
Deletions: {file['deletions']}

Code Diff:
{file['patch'] or 'No diff available'}
"""

    # Generate JSON response from Groq
    ai_response = generate_ai_response(
        review_prompt,
        output_format="json"
    )

    # Print raw AI response for debugging
    print("\n========== RAW AI RESPONSE ==========")
    print(ai_response)
    print("========== END RAW AI RESPONSE ==========\n")

    # Convert JSON string into Python dictionary
    try:
        review_data = json.loads(ai_response)

    except json.JSONDecodeError as error:
        raise ValueError(
            f"AI returned invalid JSON: {error}"
        ) from error

    # Validate AI response using Pydantic
    validated_review = PullRequestReview.model_validate(review_data)

    return validated_review


import httpx
import json

from review_models import PullRequestReview


# Ollama Configuration
OLLAMA_API_URL = "http://127.0.0.1:11434/api/generate"
MODEL_NAME = "qwen2.5:1.5b"


# Generate AI Response
def generate_ai_response(prompt: str, output_format=None):

    payload = {
        "model": MODEL_NAME,
        "prompt": prompt,
        "stream": False
    }

    if output_format:
        payload["format"] = output_format

    response = httpx.post(
        OLLAMA_API_URL,
        json=payload,
        timeout=300.0
    )

    response.raise_for_status()

    result = response.json()

    return result["response"]


# Review GitHub Pull Request
def review_pull_request(files: list):

    review_prompt = """
You are a careful senior software engineer performing
a GitHub Pull Request code review.

Analyze ONLY the actual code changes provided.

STRICT RULES:
1. Report only issues supported by clear evidence in the provided diff.
2. Never report something as missing if it already exists in the provided code.
3. Do not invent requirements that were not provided.
4. Do not report missing permissions, licenses, version numbers,
   or documentation unless the changes create a specific demonstrated problem.
5. Do not classify optional improvements as bugs.
6. Do not invent security vulnerabilities.
7. If there are no clear bugs or security issues, return an empty findings array.

Return ONLY valid JSON using these fields:
- summary: string
- findings: array
- overall_assessment: string

Each finding must contain:
- severity: High, Medium, or Low
- filename: string
- evidence: string
- explanation: string
- suggested_fix: string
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

    # Generate JSON response from AI
    ai_response = generate_ai_response(
        review_prompt,
        output_format="json"
    )

    # Convert JSON string into Python dictionary
    review_data = json.loads(ai_response)

    # Validate AI response using Pydantic
    validated_review = PullRequestReview.model_validate(review_data)

    return validated_review

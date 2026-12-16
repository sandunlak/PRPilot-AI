
from fastapi import FastAPI
from pydantic import BaseModel

from github_service import (
    get_pull_requests,
    get_pull_request_files,
    get_clean_pull_request_files
)

from ai_service import (
    generate_ai_response,
    review_pull_request
)


# Create the FastAPI application
app = FastAPI(
    title="PRPilot AI API",
    description="AI-powered Pull Request Analysis Platform",
    version="1.0.0"
)


# Request Models
class AIRequest(BaseModel):
    prompt: str


# Root endpoint
@app.get("/")
def home():

    return {
        "message": "Welcome to PRPilot AI",
        "status": "running"
    }


# Health check endpoint
@app.get("/health")
def health_check():

    return {
        "status": "healthy",
        "service": "PRPilot Backend"
    }


# Dashboard endpoint
@app.get("/api/v1/dashboard")
def dashboard():

    return {
        "total_pull_requests": 0,
        "analyzed_pull_requests": 0,
        "failed_builds": 0,
        "status": "operational"
    }


# GitHub Pull Requests endpoint
@app.get("/api/v1/github/pulls")
def github_pulls():

    pulls = get_pull_requests(
        owner="sandunlak",
        repo="PRPilot-AI"
    )

    return {
        "repository": "sandunlak/PRPilot-AI",
        "total_pull_requests": len(pulls),
        "pull_requests": pulls
    }


# GitHub Pull Request Files endpoint
@app.get("/api/v1/github/pulls/{pull_number}/files")
def github_pull_files(pull_number: int):

    files = get_pull_request_files(
        owner="sandunlak",
        repo="PRPilot-AI",
        pull_number=pull_number
    )

    return {
        "pull_request_number": pull_number,
        "total_files": len(files),
        "files": files
    }


# Clean Pull Request Review Input endpoint
@app.get("/api/v1/github/pulls/{pull_number}/review-input")
def github_review_input(pull_number: int):

    files = get_clean_pull_request_files(
        owner="sandunlak",
        repo="PRPilot-AI",
        pull_number=pull_number
    )

    return {
        "pull_request_number": pull_number,
        "total_files": len(files),
        "review_input": files
    }


# General AI Generation endpoint
@app.post("/api/v1/ai/generate")
def generate_ai(request: AIRequest):

    ai_response = generate_ai_response(request.prompt)

    return {
        "prompt": request.prompt,
        "ai_response": ai_response,
        "model": "qwen2.5:1.5b"
    }


# AI GitHub Pull Request Review endpoint
@app.post("/api/v1/github/pulls/{pull_number}/review")
def review_github_pull_request(pull_number: int):

    files = get_clean_pull_request_files(
        owner="sandunlak",
        repo="PRPilot-AI",
        pull_number=pull_number
    )

    review = review_pull_request(files)

    return {
        "repository": "sandunlak/PRPilot-AI",
        "pull_request_number": pull_number,
        "total_files": len(files),
        "ai_review": review,
        "model": "qwen2.5:1.5b"
    }

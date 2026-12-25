
from fastapi import FastAPI, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db

from models import (
    PullRequest,
    Review,
    AIReviewFinding,
    SecurityFinding
)

from github_service import (
    get_pull_requests,
    get_pull_request_files,
    get_clean_pull_request_files
)

from ai_service import (
    generate_ai_response,
    review_pull_request,
    MODEL_NAME
)

from security_service import (
    scan_github_pull_request
)

from repository_service import (
    save_pull_request
)

from review_service import (
    save_ai_review,
    save_ai_review_findings,
    save_security_findings
)


# ==========================================
# Create the FastAPI Application
# ==========================================

app = FastAPI(
    title="PRPilot AI API",
    description="AI-powered Pull Request Analysis Platform",
    version="1.0.0"
)


# ==========================================
# Request Models
# ==========================================

class AIRequest(BaseModel):
    prompt: str


# ==========================================
# Root Endpoint
# ==========================================

@app.get("/")
def home():

    return {
        "message": "Welcome to PRPilot AI",
        "status": "running"
    }


# ==========================================
# Health Check Endpoint
# ==========================================

@app.get("/health")
def health_check():

    return {
        "status": "healthy",
        "service": "PRPilot Backend"
    }


# ==========================================
# Dashboard Statistics Endpoint
# ==========================================

@app.get("/api/v1/dashboard")
def dashboard(
    db: Session = Depends(get_db)
):

    # Total Pull Requests
    total_pull_requests = db.query(
        PullRequest
    ).count()

    # Total Analyzed Pull Requests
    analyzed_pull_requests = db.query(
        Review.pull_request_id
    ).distinct().count()

    # Total AI Findings
    total_ai_findings = db.query(
        AIReviewFinding
    ).count()

    # Total Bandit Security Findings
    total_security_findings = db.query(
        SecurityFinding
    ).count()

    # AI Findings by Severity
    high_ai_findings = db.query(
        AIReviewFinding
    ).filter(
        AIReviewFinding.severity == "High"
    ).count()

    medium_ai_findings = db.query(
        AIReviewFinding
    ).filter(
        AIReviewFinding.severity == "Medium"
    ).count()

    low_ai_findings = db.query(
        AIReviewFinding
    ).filter(
        AIReviewFinding.severity == "Low"
    ).count()

    # Bandit Findings by Severity
    high_security_findings = db.query(
        SecurityFinding
    ).filter(
        SecurityFinding.severity == "HIGH"
    ).count()

    medium_security_findings = db.query(
        SecurityFinding
    ).filter(
        SecurityFinding.severity == "MEDIUM"
    ).count()

    low_security_findings = db.query(
        SecurityFinding
    ).filter(
        SecurityFinding.severity == "LOW"
    ).count()

    # Combined Severity Statistics
    total_high_findings = (
        high_ai_findings + high_security_findings
    )

    total_medium_findings = (
        medium_ai_findings + medium_security_findings
    )

    total_low_findings = (
        low_ai_findings + low_security_findings
    )

    return {
        "total_pull_requests": total_pull_requests,

        "analyzed_pull_requests": analyzed_pull_requests,

        "ai_findings": total_ai_findings,

        "security_findings": total_security_findings,

        "total_findings": (
            total_ai_findings + total_security_findings
        ),

        "severity_statistics": {
            "high": total_high_findings,
            "medium": total_medium_findings,
            "low": total_low_findings
        },

        "ai_severity_statistics": {
            "high": high_ai_findings,
            "medium": medium_ai_findings,
            "low": low_ai_findings
        },

        "security_severity_statistics": {
            "high": high_security_findings,
            "medium": medium_security_findings,
            "low": low_security_findings
        },

        # Placeholder until CI/CD integration
        "failed_builds": 0,

        "status": "operational"
    }


# ==========================================
# Recent Pull Requests Dashboard Endpoint
# ==========================================

@app.get("/api/v1/dashboard/recent-pulls")
def get_recent_pull_requests(
    db: Session = Depends(get_db)
):

    # Retrieve latest 5 Pull Requests
    pull_requests = (
        db.query(PullRequest)
        .order_by(
            PullRequest.created_at.desc()
        )
        .limit(5)
        .all()
    )

    return {
        "total": len(pull_requests),

        "pull_requests": [
            {
                "id": pr.id,
                "repository": pr.repository,
                "pr_number": pr.pr_number,
                "title": pr.title,
                "source_branch": pr.source_branch,
                "target_branch": pr.target_branch,
                "status": pr.status,
                "head_sha": pr.head_sha,

                "created_at": (
                    pr.created_at.isoformat()
                    if pr.created_at else None
                )
            }

            for pr in pull_requests
        ]
    }


# ==========================================
# Individual Pull Request Details Endpoint
# ==========================================

@app.get("/api/v1/dashboard/pulls/{pull_number}")
def get_pull_request_details(
    pull_number: int,
    db: Session = Depends(get_db)
):

    # Step 1: Find Pull Request
    pull_request = db.query(PullRequest).filter(
        PullRequest.pr_number == pull_number,
        PullRequest.repository == "sandunlak/PRPilot-AI"
    ).first()

    if pull_request is None:
        raise HTTPException(
            status_code=404,
            detail="Pull Request not found"
        )

    # Step 2: Get Review History
    reviews = db.query(Review).filter(
        Review.pull_request_id == pull_request.id
    ).order_by(
        Review.created_at.desc()
    ).all()

    review_history = []

    # Step 3: Get AI Findings for Each Review
    for review in reviews:

        findings = db.query(AIReviewFinding).filter(
            AIReviewFinding.review_id == review.id
        ).all()

        review_history.append({
            "review_id": review.id,
            "summary": review.summary,
            "overall_assessment": review.overall_assessment,
            "model": review.model,

            "created_at": (
                review.created_at.isoformat()
                if review.created_at else None
            ),

            "findings": [
                {
                    "id": finding.id,
                    "severity": finding.severity,
                    "filename": finding.filename,
                    "evidence": finding.evidence,
                    "explanation": finding.explanation,
                    "suggested_fix": finding.suggested_fix
                }

                for finding in findings
            ]
        })

    # Step 4: Get Bandit Security Findings
    security_findings = db.query(
        SecurityFinding
    ).filter(
        SecurityFinding.pull_request_id == pull_request.id
    ).all()

    # Step 5: Get Latest Review
    latest_review = (
        review_history[0]
        if review_history else None
    )

    # Step 6: Return Complete PR Details
    return {
        "status": "success",

        "pull_request": {
            "id": pull_request.id,
            "repository": pull_request.repository,
            "pr_number": pull_request.pr_number,
            "title": pull_request.title,
            "source_branch": pull_request.source_branch,
            "target_branch": pull_request.target_branch,
            "status": pull_request.status,
            "head_sha": pull_request.head_sha,

            "created_at": (
                pull_request.created_at.isoformat()
                if pull_request.created_at else None
            )
        },

        "latest_review": latest_review,

        "review_history": review_history,

        "security_findings": [
            {
                "id": finding.id,
                "test_id": finding.test_id,
                "severity": finding.severity,
                "confidence": finding.confidence,
                "filename": finding.filename,
                "line_number": finding.line_number,
                "issue_text": finding.issue_text,
                "evidence": finding.evidence
            }

            for finding in security_findings
        ],

        "statistics": {
            "total_reviews": len(review_history),

            "total_ai_findings": sum(
                len(review["findings"])
                for review in review_history
            ),

            "total_security_findings": len(
                security_findings
            )
        }
    }


# ==========================================
# GitHub Pull Requests Endpoint
# ==========================================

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


# ==========================================
# GitHub Pull Request Files Endpoint
# ==========================================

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


# ==========================================
# Clean Pull Request Review Input Endpoint
# ==========================================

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


# ==========================================
# General AI Generation Endpoint
# ==========================================

@app.post("/api/v1/ai/generate")
def generate_ai(request: AIRequest):

    ai_response = generate_ai_response(
        request.prompt
    )

    return {
        "prompt": request.prompt,
        "ai_response": ai_response,
        "model": MODEL_NAME
    }


# ==========================================
# Combined AI + Security + Database Review
# ==========================================

@app.post("/api/v1/github/pulls/{pull_number}/review")
def review_github_pull_request(
    pull_number: int,
    db: Session = Depends(get_db)
):

    owner = "sandunlak"
    repo = "PRPilot-AI"

    # Step 1: Save GitHub Pull Request details
    pull_request = save_pull_request(
        db=db,
        owner=owner,
        repo=repo,
        pull_number=pull_number
    )

    # Step 2: Get Pull Request Files
    files = get_clean_pull_request_files(
        owner=owner,
        repo=repo,
        pull_number=pull_number
    )

    # Step 3: Perform AI Code Review
    ai_review = review_pull_request(files)

    # Step 4: Perform Bandit Security Scan
    security_results = scan_github_pull_request(
        owner=owner,
        repo=repo,
        pull_number=pull_number
    )

    # Step 5: Save AI Review Summary
    saved_review = save_ai_review(
        db=db,
        pull_request_id=pull_request.id,
        ai_review=ai_review,
        model=MODEL_NAME
    )

    # Step 6: Save Individual AI Findings
    saved_ai_findings = save_ai_review_findings(
        db=db,
        review_id=saved_review.id,
        ai_review=ai_review
    )

    # Step 7: Save Bandit Security Findings
    saved_findings = save_security_findings(
        db=db,
        pull_request_id=pull_request.id,
        security_results=security_results
    )

    # Step 8: Return Combined Results
    return {
        "repository": f"{owner}/{repo}",
        "pull_request_number": pull_number,
        "database_pull_request_id": pull_request.id,
        "total_files": len(files),

        "ai_review": ai_review,

        "security_scan": security_results,

        "database": {
            "review_id": saved_review.id,
            "saved_ai_findings": len(saved_ai_findings),
            "saved_security_findings": len(saved_findings),
            "status": "saved"
        },

        "model": MODEL_NAME
    }


# ==========================================
# GitHub Pull Request Security Scan Endpoint
# ==========================================

@app.get("/api/v1/github/pulls/{pull_number}/security-scan")
def github_pull_security_scan(pull_number: int):

    result = scan_github_pull_request(
        owner="sandunlak",
        repo="PRPilot-AI",
        pull_number=pull_number
    )

    return result


from sqlalchemy.orm import Session

from models import (
    PullRequest,
    Review,
    AIReviewFinding,
    SecurityFinding
)


# Save AI Review Results
def save_ai_review(
    db: Session,
    pull_request_id: int,
    ai_review,
    model: str
):
    # Find the related Pull Request
    pull_request = db.query(PullRequest).filter(
        PullRequest.id == pull_request_id
    ).first()

    if pull_request is None:
        raise ValueError(
            f"Pull Request ID {pull_request_id} not found"
        )

    # Support Pydantic models and dictionaries
    if hasattr(ai_review, "model_dump"):
        review_data = ai_review.model_dump()
    else:
        review_data = ai_review

    # Create Review database record
    review = Review(
        pull_request_id=pull_request_id,
        summary=review_data.get("summary"),
        overall_assessment=review_data.get(
            "overall_assessment"
        ),
        model=model
    )

    try:
        db.add(review)
        db.commit()
        db.refresh(review)

    except Exception:
        db.rollback()
        raise

    return review


# Save Individual AI Review Findings
def save_ai_review_findings(
    db: Session,
    review_id: int,
    ai_review
):
    # Find the related AI Review
    review = db.query(Review).filter(
        Review.id == review_id
    ).first()

    if review is None:
        raise ValueError(
            f"Review ID {review_id} not found"
        )

    # Support Pydantic models and dictionaries
    if hasattr(ai_review, "model_dump"):
        review_data = ai_review.model_dump()
    else:
        review_data = ai_review

    # Get AI findings
    findings = review_data.get("findings", [])

    saved_findings = []

    try:
        # Save each AI finding
        for finding in findings:

            ai_finding = AIReviewFinding(
                review_id=review_id,
                severity=finding.get("severity"),
                filename=finding.get("filename"),
                evidence=finding.get("evidence"),
                explanation=finding.get("explanation"),
                suggested_fix=finding.get("suggested_fix")
            )

            db.add(ai_finding)
            saved_findings.append(ai_finding)

        # Commit all findings
        db.commit()

        # Refresh saved records
        for finding in saved_findings:
            db.refresh(finding)

    except Exception:
        db.rollback()
        raise

    return saved_findings


# Save Bandit Security Findings
def save_security_findings(
    db: Session,
    pull_request_id: int,
    security_results: dict
):
    # Find the related Pull Request
    pull_request = db.query(PullRequest).filter(
        PullRequest.id == pull_request_id
    ).first()

    if pull_request is None:
        raise ValueError(
            f"Pull Request ID {pull_request_id} not found"
        )

    # Get new security findings
    findings = security_results.get("findings", [])

    saved_findings = []

    try:
        # Remove previous findings for this Pull Request
        db.query(SecurityFinding).filter(
            SecurityFinding.pull_request_id == pull_request_id
        ).delete(synchronize_session=False)

        # Save new security findings
        for finding in findings:

            security_finding = SecurityFinding(
                pull_request_id=pull_request_id,
                test_id=finding.get("test_id"),
                severity=finding.get("issue_severity"),
                confidence=finding.get("issue_confidence"),
                filename=finding.get("filename"),
                line_number=finding.get("line_number"),
                issue_text=finding.get("issue_text"),
                evidence=finding.get("code")
            )

            db.add(security_finding)
            saved_findings.append(security_finding)

        # Commit deletion and insertion together
        db.commit()

        # Refresh saved records
        for finding in saved_findings:
            db.refresh(finding)

    except Exception:
        db.rollback()
        raise

    return saved_findings

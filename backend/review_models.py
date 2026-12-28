
from pydantic import BaseModel
from typing import Literal


class ReviewFinding(BaseModel):
    severity: Literal["High", "Medium", "Low"]
    filename: str
    evidence: str
    explanation: str
    suggested_fix: str


class PullRequestReview(BaseModel):
    summary: str
    findings: list[ReviewFinding]
    overall_assessment: str

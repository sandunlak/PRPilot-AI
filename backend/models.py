
from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    Text,
    ForeignKey
)

from sqlalchemy.sql import func
from sqlalchemy.orm import relationship

from database import Base


# Pull Request Database Model
class PullRequest(Base):

    __tablename__ = "pull_requests"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    repository = Column(
        String(255),
        nullable=False
    )

    pr_number = Column(
        Integer,
        nullable=False,
        index=True
    )

    title = Column(
        String(500),
        nullable=True
    )

    source_branch = Column(
        String(255),
        nullable=True
    )

    target_branch = Column(
        String(255),
        nullable=True
    )

    status = Column(
        String(50),
        nullable=True
    )

    head_sha = Column(
        String(100),
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    # Relationships
    reviews = relationship(
        "Review",
        back_populates="pull_request",
        cascade="all, delete-orphan"
    )

    security_findings = relationship(
        "SecurityFinding",
        back_populates="pull_request",
        cascade="all, delete-orphan"
    )


# AI Review Database Model
class Review(Base):

    __tablename__ = "reviews"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    pull_request_id = Column(
        Integer,
        ForeignKey("pull_requests.id"),
        nullable=False
    )

    summary = Column(
        Text,
        nullable=True
    )

    overall_assessment = Column(
        Text,
        nullable=True
    )

    model = Column(
        String(100),
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    # Relationships
    pull_request = relationship(
        "PullRequest",
        back_populates="reviews"
    )

    findings = relationship(
        "AIReviewFinding",
        back_populates="review",
        cascade="all, delete-orphan"
    )


# AI Review Finding Database Model
class AIReviewFinding(Base):

    __tablename__ = "ai_review_findings"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    review_id = Column(
        Integer,
        ForeignKey("reviews.id"),
        nullable=False,
        index=True
    )

    severity = Column(
        String(50),
        nullable=False
    )

    filename = Column(
        String(500),
        nullable=False
    )

    evidence = Column(
        Text,
        nullable=False
    )

    explanation = Column(
        Text,
        nullable=False
    )

    suggested_fix = Column(
        Text,
        nullable=False
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    # Relationship
    review = relationship(
        "Review",
        back_populates="findings"
    )


# Security Finding Database Model
class SecurityFinding(Base):

    __tablename__ = "security_findings"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    pull_request_id = Column(
        Integer,
        ForeignKey("pull_requests.id"),
        nullable=False
    )

    test_id = Column(
        String(50),
        nullable=True
    )

    severity = Column(
        String(50),
        nullable=True
    )

    confidence = Column(
        String(50),
        nullable=True
    )

    filename = Column(
        String(500),
        nullable=True
    )

    line_number = Column(
        Integer,
        nullable=True
    )

    issue_text = Column(
        Text,
        nullable=True
    )

    evidence = Column(
        Text,
        nullable=True
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now()
    )

    # Relationship
    pull_request = relationship(
        "PullRequest",
        back_populates="security_findings"
    )

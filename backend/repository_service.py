
from sqlalchemy.orm import Session

from models import PullRequest
from github_service import get_pull_request_details


# Save or Update GitHub Pull Request in Database
def save_pull_request(
    db: Session,
    owner: str,
    repo: str,
    pull_number: int
):

    # Step 1: Get Pull Request details from GitHub
    pr_data = get_pull_request_details(
        owner,
        repo,
        pull_number
    )

    # Step 2: Check whether Pull Request already exists
    pull_request = db.query(PullRequest).filter(
        PullRequest.repository == f"{owner}/{repo}",
        PullRequest.pr_number == pr_data["number"]
    ).first()

    # Step 3: Create a new record if it does not exist
    if pull_request is None:

        pull_request = PullRequest(
            repository=f"{owner}/{repo}",
            pr_number=pr_data["number"]
        )

        db.add(pull_request)

    # Step 4: Update Pull Request details
    pull_request.title = pr_data["title"]

    pull_request.source_branch = pr_data["head"]["ref"]

    pull_request.target_branch = pr_data["base"]["ref"]

    pull_request.status = pr_data["state"]

    pull_request.head_sha = pr_data["head"]["sha"]

    # Step 5: Save changes to PostgreSQL
    try:

        db.commit()

        db.refresh(pull_request)

    except Exception:

        db.rollback()

        raise

    # Step 6: Return saved Pull Request
    return pull_request

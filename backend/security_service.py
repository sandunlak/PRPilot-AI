
import subprocess
import json
import tempfile

from pathlib import Path

from github_service import (
    get_pull_request_details,
    get_clean_pull_request_files,
    get_file_content
)


# Run Bandit Security Scan on a Local File
def run_security_scan(file_path: str):

    result = subprocess.run(
        [
            "bandit",
            "-f", "json",
            file_path
        ],
        capture_output=True,
        text=True,
        timeout=30
    )

    if not result.stdout.strip():
        raise RuntimeError(
            f"Bandit scan failed: {result.stderr}"
        )

    report = json.loads(result.stdout)

    return report["results"]


# Scan Python Files in a GitHub Pull Request
def scan_github_pull_request(
    owner: str,
    repo: str,
    pull_number: int
):

    # Step 1: Get Pull Request Details
    pr_details = get_pull_request_details(
        owner,
        repo,
        pull_number
    )

    # Get the exact commit SHA of the PR
    commit_sha = pr_details["head"]["sha"]

    # Step 2: Get Changed Files
    files = get_clean_pull_request_files(
        owner,
        repo,
        pull_number
    )

    # Step 3: Filter Python Files
    python_files = [
        file for file in files
        if file["filename"].endswith(".py")
        and file["status"] != "removed"
    ]

    all_findings = []

    # Step 4: Create Temporary Directory
    with tempfile.TemporaryDirectory() as temp_dir:

        temp_path = Path(temp_dir)

        # Step 5: Download and Scan Each Python File
        for file in python_files:

            filename = file["filename"]

            # Validate the GitHub file path
            relative_path = Path(filename)

            if (
                relative_path.is_absolute()
                or ".." in relative_path.parts
            ):
                raise ValueError(
                    f"Invalid file path: {filename}"
                )

            # Get complete file content from GitHub
            content = get_file_content(
                owner,
                repo,
                filename,
                commit_sha
            )

            # Create a temporary file
            local_file = temp_path / relative_path

            local_file.parent.mkdir(
                parents=True,
                exist_ok=True
            )

            local_file.write_text(
                content,
                encoding="utf-8"
            )

            # Run Bandit
            findings = run_security_scan(
                str(local_file)
            )

            # Add filename to each finding
            for finding in findings:

                finding["filename"] = filename

                all_findings.append(finding)

    # Step 6: Return Security Results
    return {
        "pull_request_number": pull_number,
        "commit_sha": commit_sha,
        "scanned_python_files": len(python_files),
        "total_findings": len(all_findings),
        "findings": all_findings
    }

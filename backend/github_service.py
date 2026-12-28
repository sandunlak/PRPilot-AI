
import httpx
import base64


GITHUB_API_URL = "https://api.github.com"


# Get all Pull Requests
def get_pull_requests(owner: str, repo: str):

    url = f"{GITHUB_API_URL}/repos/{owner}/{repo}/pulls"

    response = httpx.get(
        url,
        timeout=30.0
    )

    response.raise_for_status()

    return response.json()


# Get Pull Request Files
def get_pull_request_files(owner: str, repo: str, pull_number: int):

    url = f"{GITHUB_API_URL}/repos/{owner}/{repo}/pulls/{pull_number}/files"

    response = httpx.get(
        url,
        timeout=30.0
    )

    response.raise_for_status()

    return response.json()


# Get Clean Pull Request Files
def get_clean_pull_request_files(owner: str, repo: str, pull_number: int):

    files = get_pull_request_files(
        owner,
        repo,
        pull_number
    )

    clean_files = []

    for file in files:

        clean_file = {
            "filename": file["filename"],
            "status": file["status"],
            "additions": file["additions"],
            "deletions": file["deletions"],
            "patch": file.get("patch")
        }

        clean_files.append(clean_file)

    return clean_files


# Get Pull Request Details
def get_pull_request_details(owner: str, repo: str, pull_number: int):

    url = f"{GITHUB_API_URL}/repos/{owner}/{repo}/pulls/{pull_number}"

    response = httpx.get(
        url,
        timeout=30.0
    )

    response.raise_for_status()

    return response.json()


# Get Complete File Content from GitHub
def get_file_content(owner: str, repo: str, file_path: str, ref: str):

    url = f"{GITHUB_API_URL}/repos/{owner}/{repo}/contents/{file_path}"

    response = httpx.get(
        url,
        params={"ref": ref},
        timeout=30.0
    )

    response.raise_for_status()

    file_data = response.json()

    encoded_content = file_data["content"]

    decoded_content = base64.b64decode(encoded_content)

    return decoded_content.decode("utf-8")

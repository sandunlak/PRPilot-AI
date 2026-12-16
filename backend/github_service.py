import httpx

GITHUB_API_URL = "https://api.github.com"


def get_pull_requests(owner: str, repo: str):

    url = f"{GITHUB_API_URL}/repos/{owner}/{repo}/pulls"

    response = httpx.get(url)

    response.raise_for_status()

    return response.json()
def get_pull_request_files(owner: str, repo: str, pull_number: int):

    url = f"{GITHUB_API_URL}/repos/{owner}/{repo}/pulls/{pull_number}/files"

    response = httpx.get(url)

    response.raise_for_status()

    return response.json()
def get_clean_pull_request_files(owner: str, repo: str, pull_number: int):

    files = get_pull_request_files(owner, repo, pull_number)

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

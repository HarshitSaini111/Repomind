from __future__ import annotations

import re
from pathlib import Path
from typing import Tuple

import httpx

from app.core.config import settings


class InvalidRepositoryURL(Exception):
    pass


class RepositoryNotFound(Exception):
    pass


class GitHubRateLimited(Exception):
    pass


class RepositoryTooLarge(Exception):
    pass


GITHUB_URL_PATTERN = re.compile(
    r"^https?://(?:www\.)?github\.com/([a-zA-Z0-9_.\-]+)/([a-zA-Z0-9_.\-]+?)(?:\.git)?/?$"
)


def validate_github_url(url: str) -> Tuple[str, str]:
    """Validate a GitHub URL and return (owner, name)."""
    url = url.strip()
    match = GITHUB_URL_PATTERN.match(url)
    if not match:
        raise InvalidRepositoryURL(f"Invalid GitHub URL: {url!r}")
    owner = match.group(1)
    name = match.group(2)
    return owner, name


def _github_headers() -> dict:
    headers = {"Accept": "application/vnd.github.v3+json", "User-Agent": "RepoMind/1.0"}
    if settings.GITHUB_TOKEN:
        headers["Authorization"] = f"Bearer {settings.GITHUB_TOKEN}"
    return headers


def fetch_metadata(owner: str, name: str) -> dict:
    """Fetch repository metadata from GitHub API."""
    url = f"https://api.github.com/repos/{owner}/{name}"
    headers = _github_headers()
    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.get(url, headers=headers)
    except httpx.RequestError as e:
        raise RepositoryNotFound(f"Network error fetching metadata for {owner}/{name}: {e}") from e

    if response.status_code == 404:
        raise RepositoryNotFound(f"Repository {owner}/{name} not found")
    if response.status_code in (403, 429):
        raise GitHubRateLimited("GitHub API rate limit exceeded. Please try again shortly.")
    if response.status_code != 200:
        raise RepositoryNotFound(f"GitHub API error: {response.status_code}")

    data = response.json()
    return data


def fetch_head_commit(owner: str, name: str, branch: str) -> str:
    """Get the latest commit SHA for a branch."""
    url = f"https://api.github.com/repos/{owner}/{name}/commits/{branch}"
    headers = _github_headers()
    try:
        with httpx.Client(timeout=15.0) as client:
            response = client.get(url, headers=headers)
    except httpx.RequestError as e:
        raise RepositoryNotFound(f"Network error fetching commit for {owner}/{name}: {e}") from e

    if response.status_code == 404:
        raise RepositoryNotFound(f"Branch {branch} not found for {owner}/{name}")
    if response.status_code in (403, 429):
        raise GitHubRateLimited("GitHub API rate limit exceeded while fetching latest commit.")
    if response.status_code != 200:
        raise RepositoryNotFound(f"GitHub API error: {response.status_code}")

    data = response.json()
    return data["sha"]


def download_archive(owner: str, name: str, branch: str, dest_dir: str) -> str:
    """Download a tarball of the repository. Returns path to the saved archive."""
    dest = Path(dest_dir)
    dest.mkdir(parents=True, exist_ok=True)
    archive_path = dest / f"{owner}_{name}_{branch}.tar.gz"

    branches_to_try = [branch]
    if branch == "main":
        branches_to_try.append("master")
    elif branch == "master":
        branches_to_try.append("main")

    last_error = None
    for b in branches_to_try:
        url = f"https://github.com/{owner}/{name}/archive/refs/heads/{b}.tar.gz"
        max_bytes = settings.ARCHIVE_MAX_MB * 1024 * 1024

        try:
            with httpx.Client(timeout=httpx.Timeout(connect=15.0, read=120.0, write=30.0, pool=5.0)) as client:
                with client.stream("GET", url, headers={"User-Agent": "RepoMind/1.0"}, follow_redirects=True) as response:
                    if response.status_code == 404:
                        last_error = RepositoryNotFound(f"Archive not found for {owner}/{name}@{b}")
                        continue
                    if response.status_code in (403, 429):
                        raise GitHubRateLimited("GitHub rate limited during archive download")
                    if response.status_code != 200:
                        raise RepositoryNotFound(f"Download error: {response.status_code}")

                    downloaded = 0
                    with open(archive_path, "wb") as f:
                        for chunk in response.iter_bytes(chunk_size=65536):
                            downloaded += len(chunk)
                            if downloaded > max_bytes:
                                raise RepositoryTooLarge(
                                    f"Repository archive exceeds {settings.ARCHIVE_MAX_MB}MB limit"
                                )
                            f.write(chunk)
            return str(archive_path)
        except (httpx.TimeoutException, httpx.NetworkError) as e:
            last_error = RepositoryNotFound(f"Network error downloading archive: {e}")

    if last_error:
        raise last_error
    return str(archive_path)


def extract_archive(tar_path: str, dest_dir: str) -> str:
    """
    Safely extract a tar.gz archive. Rejects path traversal, absolute paths, and symlinks.
    Returns the path to the extracted top-level directory.
    """
    import tarfile

    dest = Path(dest_dir)
    dest.mkdir(parents=True, exist_ok=True)
    dest_resolved = dest.resolve()

    top_level_dirs = set()

    with tarfile.open(tar_path, "r:gz") as tf:
        members = tf.getmembers()

        # Safety check: validate every member before extraction
        safe_members = []
        for member in members:
            # Reject symlinks and hard links
            if member.issym() or member.islnk():
                continue

            # Reject absolute paths
            if member.name.startswith("/"):
                continue

            # Reject path traversal
            if ".." in member.name.split("/"):
                continue

            # Verify the resolved target is within dest
            target = (dest_resolved / member.name).resolve()
            try:
                target.relative_to(dest_resolved)
            except ValueError:
                continue

            safe_members.append(member)

            # Track top-level directory
            parts = member.name.split("/")
            if parts:
                top_level_dirs.add(parts[0])

        # Extract safe members one by one
        for member in safe_members:
            tf.extract(member, path=dest_dir)

    # Return top-level extracted directory
    if top_level_dirs:
        top = sorted(top_level_dirs)[0]
        return str(dest / top)
    return dest_dir

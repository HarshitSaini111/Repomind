from __future__ import annotations

import re
import time
import uuid
from pathlib import Path
from typing import Tuple
from urllib.parse import quote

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


# Owner must start with an alphanumeric (so "." / ".." can never be an owner);
# repo names may contain dots but "." and ".." are rejected below.
GITHUB_URL_PATTERN = re.compile(
    r"^https?://(?:www\.)?github\.com/([A-Za-z0-9][A-Za-z0-9_-]{0,38})/([A-Za-z0-9._-]{1,100}?)(?:\.git)?/?\Z"
)

# Hosts GitHub legitimately redirects archive downloads to.
_ALLOWED_DOWNLOAD_HOSTS = {"github.com", "codeload.github.com"}


def _only_github_hosts(request: httpx.Request) -> None:
    """httpx request hook: runs before every request, including each redirect hop,
    so a redirect can never make us connect to a non-GitHub host (SSRF guard)."""
    if request.url.scheme != "https" or request.url.host not in _ALLOWED_DOWNLOAD_HOSTS:
        raise RepositoryNotFound("Archive download redirected outside GitHub")


def validate_github_url(url: str) -> Tuple[str, str]:
    """Validate a public github.com repository URL and return (owner, name).

    Only https?://github.com/<owner>/<repo> is accepted: no other hosts, ports,
    credentials, query strings, fragments, local paths or file:// URLs. We never
    fetch the user's URL itself; all outbound URLs are rebuilt from owner/name.
    """
    url = (url or "").strip()
    if len(url) > 200:
        raise InvalidRepositoryURL("URL is too long")
    match = GITHUB_URL_PATTERN.match(url)
    if not match or match.group(2) in {".", ".."}:
        raise InvalidRepositoryURL("Only public repository URLs like https://github.com/owner/repo are supported")
    return match.group(1), match.group(2)


_HEAD_RE = re.compile(rb"([0-9a-f]{40}) HEAD\x00([^\n]*)")
_SYMREF_RE = re.compile(rb"symref=HEAD:refs/heads/(\S+)")


def parse_head_refs(payload: bytes) -> Tuple[str, str]:
    """Read (default_branch, head_sha) from a git smart-HTTP ref advertisement."""
    m = _HEAD_RE.search(payload)
    if not m:
        raise RepositoryNotFound("Repository is empty or has no default branch")
    sym = _SYMREF_RE.search(m.group(2))
    return (sym.group(1).decode() if sym else "main"), m.group(1).decode()


def fetch_repo_head(owner: str, name: str) -> Tuple[str, str]:
    """Return (default_branch, head_commit_sha) for a public repo.

    Uses git's own smart-HTTP ref listing on github.com instead of api.github.com,
    so it does not count against the 60 req/hour anonymous REST API limit.
    Private and missing repos both answer 401, which we report as not found.
    """
    url = f"https://github.com/{quote(owner, safe='')}/{quote(name, safe='')}.git/info/refs?service=git-upload-pack"
    try:
        with httpx.Client(timeout=15.0, event_hooks={"request": [_only_github_hosts]}) as client:
            with client.stream("GET", url, headers={"User-Agent": "git/2.40 RepoMind/1.0"}) as response:
                status = response.status_code
                payload = b""
                if status == 200:
                    for chunk in response.iter_bytes():
                        payload += chunk
                        if len(payload) >= 16384:  # HEAD is always in the first pkt-line
                            break
    except httpx.RequestError as e:
        raise RepositoryNotFound(f"Could not reach GitHub to fetch {owner}/{name}") from e

    if status in (401, 404):
        raise RepositoryNotFound(f"Repository {owner}/{name} not found (it must be public)")
    if status in (403, 429):
        raise GitHubRateLimited("GitHub is throttling requests right now. Please try again shortly.")
    if status != 200:
        raise RepositoryNotFound(f"GitHub error: {status}")
    return parse_head_refs(payload)


def download_archive(owner: str, name: str, branch: str, dest_dir: str) -> str:
    """Download a tarball of the repository. Returns path to the saved archive."""
    dest = Path(dest_dir)
    dest.mkdir(parents=True, exist_ok=True)
    archive_path = dest / f"archive_{uuid.uuid4().hex}.tar.gz"  # never derive paths from repo names

    branches_to_try = [branch]
    if branch == "main":
        branches_to_try.append("master")
    elif branch == "master":
        branches_to_try.append("main")

    last_error = None
    deadline = time.monotonic() + settings.DOWNLOAD_TIMEOUT_SECONDS
    for b in branches_to_try:
        url = (
            f"https://github.com/{quote(owner, safe='')}/{quote(name, safe='')}"
            f"/archive/refs/heads/{quote(b, safe='/')}.tar.gz"
        )
        max_bytes = settings.ARCHIVE_MAX_MB * 1024 * 1024

        try:
            with httpx.Client(
                timeout=httpx.Timeout(connect=15.0, read=60.0, write=30.0, pool=5.0),
                event_hooks={"request": [_only_github_hosts]},
            ) as client:
                with client.stream("GET", url, headers={"User-Agent": "RepoMind/1.0"}, follow_redirects=True) as response:
                    if response.status_code == 404:
                        last_error = RepositoryNotFound(f"Archive not found for {owner}/{name}@{b}")
                        continue
                    if response.status_code in (403, 429):
                        raise GitHubRateLimited("GitHub rate limited during archive download")
                    if response.status_code != 200:
                        raise RepositoryNotFound(f"Download error: {response.status_code}")
                    declared = int(response.headers.get("content-length") or 0)
                    if declared > max_bytes:
                        raise RepositoryTooLarge(
                            f"Repository archive exceeds {settings.ARCHIVE_MAX_MB}MB limit"
                        )

                    downloaded = 0
                    with open(archive_path, "wb") as f:
                        for chunk in response.iter_bytes(chunk_size=65536):
                            downloaded += len(chunk)
                            if time.monotonic() > deadline:
                                raise RepositoryTooLarge(
                                    f"Archive download took longer than {settings.DOWNLOAD_TIMEOUT_SECONDS}s"
                                )
                            if downloaded > max_bytes:
                                raise RepositoryTooLarge(
                                    f"Repository archive exceeds {settings.ARCHIVE_MAX_MB}MB limit"
                                )
                            f.write(chunk)
            return str(archive_path)
        except (httpx.TimeoutException, httpx.NetworkError) as e:
            archive_path.unlink(missing_ok=True)
            last_error = RepositoryNotFound(f"Network error downloading archive ({type(e).__name__})")
        except Exception:
            archive_path.unlink(missing_ok=True)  # no partial archives left behind
            raise

    raise last_error or RepositoryNotFound(f"Archive not found for {owner}/{name}")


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

        if len(members) > settings.MAX_ARCHIVE_MEMBERS:
            raise RepositoryTooLarge(
                f"Repository archive has more than {settings.MAX_ARCHIVE_MEMBERS} entries"
            )

        # Safety check: validate every member before extraction
        safe_members = []
        max_file_bytes = settings.MAX_FILE_KB * 1024
        max_extracted = settings.MAX_EXTRACTED_MB * 1024 * 1024
        extracted_bytes = 0
        for member in members:
            # Only plain files and directories: no symlinks, hard links, devices or FIFOs
            if not (member.isfile() or member.isdir()):
                continue
            # Files we would never index are not written to disk (also defuses tar bombs)
            if member.isfile() and member.size > max_file_bytes:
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

            if member.isfile():
                extracted_bytes += member.size
                if extracted_bytes > max_extracted:
                    raise RepositoryTooLarge(
                        f"Repository contents exceed {settings.MAX_EXTRACTED_MB}MB uncompressed"
                    )
            safe_members.append(member)

            # Track top-level directory
            parts = member.name.split("/")
            if parts:
                top_level_dirs.add(parts[0])

        # Extract safe members one by one
        for member in safe_members:
            member.mode = 0o755 if member.isdir() else 0o644  # never keep exec/setuid bits
            if hasattr(tarfile, "data_filter"):  # stdlib's own safety filter as a second layer
                tf.extract(member, path=dest_dir, set_attrs=False, filter="data")
            else:
                tf.extract(member, path=dest_dir, set_attrs=False)

    # Return top-level extracted directory
    if top_level_dirs:
        top = sorted(top_level_dirs)[0]
        return str(dest / top)
    return dest_dir

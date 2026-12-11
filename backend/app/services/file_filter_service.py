from __future__ import annotations

import fnmatch
import os
import re
from dataclasses import dataclass, field
from pathlib import Path
from typing import List, Optional, Set

from app.core.config import settings


INCLUDED_EXTENSIONS: Set[str] = {
    '.py', '.js', '.jsx', '.ts', '.tsx', '.vue', '.java', '.c', '.cpp',
    '.h', '.hpp', '.go', '.rs', '.php', '.rb', '.html', '.css',
    '.scss', '.sql', '.json', '.yaml', '.yml', '.toml', '.md', '.mdx',
}

IMPORTANT_FILES: Set[str] = {
    'README', 'README.md', 'package.json', 'requirements.txt',
    'pyproject.toml', 'pom.xml', 'composer.json', 'go.mod',
    'Cargo.toml', 'Dockerfile', 'Makefile',
}

EXCLUDED_DIRS: Set[str] = {
    'node_modules', '.git', 'dist', 'build', '.next', '.venv',
    'venv', '__pycache__', 'vendor', 'coverage',
}

EXCLUDED_PATTERNS: List[str] = [
    '*.min.js',
    'package-lock.json',
    'yarn.lock',
    'pnpm-lock.yaml',
    'poetry.lock',
    '.env',
    '.env.*',
    '*.env',
    '*.env.*',
    '*.pem',
    '*.key',
    '*.pkcs12',
    '*.p12',
    '*.pfx',
    'id_rsa*',
    'id_dsa*',
    'id_ecdsa*',
    'id_ed25519*',
    '*.keystore',
    '*.jks',
    '*secret*',
    '*credential*',
    '*.secret',
    '*.credentials',
    '*.token',
    'serviceAccountKey*.json',
    'service_account*.json',
]

EXTENSION_TO_LANGUAGE = {
    '.py': 'python',
    '.js': 'javascript',
    '.jsx': 'javascript',
    '.ts': 'typescript',
    '.tsx': 'typescript',
    '.vue': 'vue',
    '.java': 'java',
    '.c': 'c',
    '.cpp': 'cpp',
    '.h': 'c',
    '.hpp': 'cpp',
    '.go': 'go',
    '.rs': 'rust',
    '.php': 'php',
    '.rb': 'ruby',
    '.html': 'html',
    '.css': 'css',
    '.scss': 'scss',
    '.sql': 'sql',
    '.json': 'json',
    '.yaml': 'yaml',
    '.yml': 'yaml',
    '.toml': 'toml',
    '.md': 'markdown',
    '.mdx': 'markdown',
}

SECRET_PATTERNS = [
    re.compile(r"-----BEGIN (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA |EC |DSA |OPENSSH )?PRIVATE KEY-----"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bghp_[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{20,}\b"),
    re.compile(r"\bAIza[0-9A-Za-z\-_]{32,}\b"),
    re.compile(r"\bsk-(?:proj-|live-|test-)?[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{10,}\b"),
]


def redact_secrets(content: str) -> str:
    """Detect and redact high-confidence secret literals before indexing."""
    if not content:
        return content
    redacted = content
    for pattern in SECRET_PATTERNS:
        redacted = pattern.sub("[REDACTED_SECRET]", redacted)
    return redacted


@dataclass
class FileCandidate:
    absolute_path: str
    relative_path: str
    language: Optional[str]
    size_bytes: int


def _is_binary(path: str) -> bool:
    """Check if a file is binary by sniffing for NUL bytes in first 1KB."""
    try:
        with open(path, "rb") as f:
            chunk = f.read(1024)
        return b"\x00" in chunk
    except OSError:
        return True


def _matches_excluded_pattern(filename: str) -> bool:
    """Check if a filename matches any excluded pattern."""
    for pattern in EXCLUDED_PATTERNS:
        if fnmatch.fnmatch(filename, pattern):
            return True
    return False


def filter_files(root_dir: str) -> List[FileCandidate]:
    """
    Walk root_dir and return sorted list of FileCandidate objects
    that pass all filters and limits.
    """
    root = Path(root_dir)
    candidates: List[FileCandidate] = []

    max_file_bytes = settings.MAX_FILE_KB * 1024
    max_total_bytes = settings.MAX_TOTAL_CONTENT_MB * 1024 * 1024

    total_bytes = 0
    file_count = 0

    for dirpath, dirnames, filenames in os.walk(root):
        # Prune excluded directories in-place
        dirnames[:] = [
            d for d in dirnames
            if d not in EXCLUDED_DIRS and not d.startswith('.')
        ]

        for filename in filenames:
            abs_path = os.path.join(dirpath, filename)
            rel_path = os.path.relpath(abs_path, root)
            # Normalize separators
            rel_path = rel_path.replace(os.sep, "/")

            ext = Path(filename).suffix.lower()
            is_important = filename in IMPORTANT_FILES or Path(filename).stem in IMPORTANT_FILES

            # Include by extension or important file name
            if not is_important and ext not in INCLUDED_EXTENSIONS:
                continue

            # Check excluded patterns
            if _matches_excluded_pattern(filename):
                continue

            # Check file size
            try:
                size = os.path.getsize(abs_path)
            except OSError:
                continue

            if size > max_file_bytes:
                continue

            # Binary detection
            if _is_binary(abs_path):
                continue

            # Apply total limits
            if file_count >= settings.MAX_FILES:
                break
            if total_bytes + size > max_total_bytes:
                break

            language = EXTENSION_TO_LANGUAGE.get(ext)

            candidates.append(FileCandidate(
                absolute_path=abs_path,
                relative_path=rel_path,
                language=language,
                size_bytes=size,
            ))
            total_bytes += size
            file_count += 1

        # Also break outer loop if limits hit
        if file_count >= settings.MAX_FILES or total_bytes >= max_total_bytes:
            break

    # Sort: important files first, then alphabetically
    candidates.sort(key=lambda c: (
        0 if (Path(c.relative_path).name in IMPORTANT_FILES or
               Path(c.relative_path).stem in IMPORTANT_FILES) else 1,
        c.relative_path
    ))

    return candidates

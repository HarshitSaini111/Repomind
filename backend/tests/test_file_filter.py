from __future__ import annotations

import os
import tempfile
from pathlib import Path

import pytest

from app.services.file_filter_service import filter_files


def _write_file(directory: str, rel_path: str, content: bytes = b"x = 1\n") -> str:
    full_path = os.path.join(directory, rel_path)
    os.makedirs(os.path.dirname(full_path), exist_ok=True)
    with open(full_path, "wb") as f:
        f.write(content)
    return full_path


class TestFileFilter:
    def test_includes_python_file(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "main.py", b"print('hello')\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert "main.py" in paths

    def test_includes_typescript_file(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "app.ts", b"const x = 1;\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert "app.ts" in paths

    def test_excludes_node_modules(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "node_modules/lodash/index.js", b"module.exports = {};\n")
            _write_file(tmpdir, "src/main.js", b"console.log('hi');\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert not any("node_modules" in p for p in paths)
            assert "src/main.js" in paths

    def test_excludes_git_dir(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, ".git/config", b"[core]\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert not any(".git" in p for p in paths)

    def test_excludes_dotenv(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, ".env", b"SECRET=abc123\n")
            _write_file(tmpdir, ".env.local", b"LOCAL=xyz\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert ".env" not in paths
            assert ".env.local" not in paths

    def test_excludes_minified_js(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "bundle.min.js", b"!function(e){}\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert "bundle.min.js" not in paths

    def test_excludes_lock_files(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "package-lock.json", b"{}\n")
            _write_file(tmpdir, "yarn.lock", b"# yarn\n")
            _write_file(tmpdir, "pnpm-lock.yaml", b"# pnpm\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert "package-lock.json" not in paths
            assert "yarn.lock" not in paths
            assert "pnpm-lock.yaml" not in paths

    def test_excludes_binary_files(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            # Binary file with NUL bytes
            _write_file(tmpdir, "binary.py", b"MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert "binary.py" not in paths

    def test_excludes_large_files(self, tmp_path):
        """Files over MAX_FILE_KB should be excluded."""
        from app.core.config import settings
        large_path = tmp_path / "large.py"
        large_content = b"x = 1\n" * (settings.MAX_FILE_KB * 200)  # Way over 500KB
        large_path.write_bytes(large_content)

        candidates = filter_files(str(tmp_path))
        paths = [c.relative_path for c in candidates]
        assert "large.py" not in paths

    def test_excludes_non_code_extensions(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "image.png", b"\x89PNG\r\n")
            _write_file(tmpdir, "archive.zip", b"PK\x03\x04")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert "image.png" not in paths
            assert "archive.zip" not in paths

    def test_excludes_venv_dir(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "venv/lib/python3.9/site-packages/pkg.py", b"x = 1\n")
            _write_file(tmpdir, ".venv/lib/python3.9/site-packages/pkg.py", b"x = 1\n")
            _write_file(tmpdir, "main.py", b"import pkg\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert not any("venv" in p for p in paths)
            assert "main.py" in paths

    def test_excludes_pem_key_files(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "cert.pem", b"-----BEGIN CERTIFICATE-----\n")
            _write_file(tmpdir, "private.key", b"-----BEGIN PRIVATE KEY-----\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert "cert.pem" not in paths
            assert "private.key" not in paths

    def test_includes_important_files(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "README.md", b"# My Project\n")
            _write_file(tmpdir, "Dockerfile", b"FROM python:3.9\n")
            _write_file(tmpdir, "Makefile", b"all:\n\techo done\n")
            candidates = filter_files(tmpdir)
            paths = [c.relative_path for c in candidates]
            assert "README.md" in paths
            assert "Dockerfile" in paths
            assert "Makefile" in paths

    def test_language_detection(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            _write_file(tmpdir, "script.py", b"x = 1\n")
            _write_file(tmpdir, "app.ts", b"const x = 1;\n")
            candidates = filter_files(tmpdir)
            lang_map = {c.relative_path: c.language for c in candidates}
            assert lang_map.get("script.py") == "python"
            assert lang_map.get("app.ts") == "typescript"

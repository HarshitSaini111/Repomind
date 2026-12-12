from __future__ import annotations

import pytest

from app.services.chunking_service import chunk_file, WINDOW_SIZE, STRIDE


class TestChunkingLineNumbers:
    """CRITICAL: Test that original line numbers are preserved."""

    def _make_lines(self, n: int) -> list:
        """Create n lines, each containing its 1-based line number."""
        return [f"line{i}\n" for i in range(1, n + 1)]

    def test_small_file_single_chunk(self):
        """Files < 140 lines should produce exactly 1 chunk."""
        lines = self._make_lines(50)
        chunks = chunk_file("repo1", "small.py", "python", lines)
        assert len(chunks) == 1
        assert chunks[0].start_line == 1
        assert chunks[0].end_line == 50

    def test_small_file_exact_start_end(self):
        """Single chunk should have correct start/end lines."""
        lines = self._make_lines(100)
        chunks = chunk_file("repo1", "file.py", "python", lines)
        assert len(chunks) == 1
        assert chunks[0].start_line == 1
        assert chunks[0].end_line == 100

    def test_boundary_139_lines(self):
        """139 lines should produce 1 chunk."""
        lines = self._make_lines(139)
        chunks = chunk_file("repo1", "file.py", "python", lines)
        assert len(chunks) == 1
        assert chunks[0].start_line == 1
        assert chunks[0].end_line == 139

    def test_boundary_140_lines(self):
        """140 lines triggers sliding window (< 140 is single chunk)."""
        lines = self._make_lines(140)
        chunks = chunk_file("repo1", "file.py", "python", lines)
        # 140 lines -> sliding window
        # First chunk: lines 1-120
        assert chunks[0].start_line == 1
        assert chunks[0].end_line == 120
        # Second chunk: lines 101-140 (stride=100)
        assert chunks[1].start_line == 101
        assert chunks[1].end_line == 140

    def test_large_file_first_chunk_line_numbers(self):
        """First chunk of a large file must start at line 1."""
        lines = self._make_lines(300)
        chunks = chunk_file("repo1", "large.py", "python", lines)
        assert len(chunks) > 1
        assert chunks[0].start_line == 1
        assert chunks[0].end_line == 120

    def test_large_file_second_chunk_line_numbers(self):
        """Second chunk starts at line 101 (stride=100)."""
        lines = self._make_lines(300)
        chunks = chunk_file("repo1", "large.py", "python", lines)
        assert chunks[1].start_line == 101
        assert chunks[1].end_line == 220

    def test_large_file_third_chunk_line_numbers(self):
        """Third chunk starts at line 201."""
        lines = self._make_lines(300)
        chunks = chunk_file("repo1", "large.py", "python", lines)
        assert chunks[2].start_line == 201
        assert chunks[2].end_line == 300

    def test_last_chunk_does_not_exceed_total_lines(self):
        """Last chunk's end_line must not exceed file length."""
        lines = self._make_lines(250)
        chunks = chunk_file("repo1", "file.py", "python", lines)
        assert chunks[-1].end_line <= 250

    def test_content_matches_lines(self):
        """Chunk content must match the lines indicated by start/end."""
        lines = [f"# Line {i}\n" for i in range(1, 201)]
        chunks = chunk_file("repo1", "file.py", "python", lines)

        for chunk in chunks:
            # Lines in chunk content should match position in file
            expected_lines = lines[chunk.start_line - 1:chunk.end_line]
            expected_content = "".join(expected_lines).rstrip()
            assert chunk.content == expected_content

    def test_overlap_exists(self):
        """Adjacent chunks should overlap (20-line overlap with stride=100, window=120)."""
        lines = self._make_lines(300)
        chunks = chunk_file("repo1", "file.py", "python", lines)
        # Chunk 1: 1-120, Chunk 2: 101-220 -> overlap at 101-120 (20 lines)
        assert chunks[0].end_line >= chunks[1].start_line

    def test_empty_file(self):
        """Empty file produces no chunks."""
        chunks = chunk_file("repo1", "empty.py", "python", [])
        assert chunks == []

    def test_whitespace_only_file(self):
        """File with only whitespace produces no chunks."""
        lines = ["\n", "   \n", "\t\n"]
        chunks = chunk_file("repo1", "whitespace.py", "python", lines)
        assert chunks == []

    def test_deterministic_ids(self):
        """Same inputs always produce same chunk IDs."""
        lines = self._make_lines(50)
        chunks1 = chunk_file("repo1", "file.py", "python", lines)
        chunks2 = chunk_file("repo1", "file.py", "python", lines)
        assert chunks1[0].id == chunks2[0].id

    def test_different_repos_different_ids(self):
        """Same file in different repos produces different chunk IDs."""
        lines = self._make_lines(50)
        chunks1 = chunk_file("repo1", "file.py", "python", lines)
        chunks2 = chunk_file("repo2", "file.py", "python", lines)
        assert chunks1[0].id != chunks2[0].id

    def test_chunk_contains_correct_content(self):
        """The first chunk of a 300-line file should contain lines 1-120."""
        lines = [f"CODE_LINE_{i}\n" for i in range(1, 301)]
        chunks = chunk_file("repo1", "big.py", "python", lines)

        first_chunk = chunks[0]
        assert "CODE_LINE_1" in first_chunk.content
        assert "CODE_LINE_120" in first_chunk.content
        # Line 121 should NOT be in first chunk
        assert "CODE_LINE_121" not in first_chunk.content

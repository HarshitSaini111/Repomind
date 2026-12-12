from __future__ import annotations

import json
import logging
import posixpath
from typing import Any, Dict, List, Optional, Set, Tuple

from sqlalchemy.orm import Session

from app.models.repository_file import RepositoryFile
from app.schemas.intelligence import (
    DependencyOverviewSummary,
    EntryPointInfo,
    FolderNodeSummary,
    LanguageStat,
    ModuleSummary,
    OverviewResponse,
)
from app.services import dependency_service, gemini_service, symbol_service
from app.services.repository_service import (
    get_cached_payload,
    require_completed_repo,
    set_cached_payload,
)

logger = logging.getLogger(__name__)

_OVERVIEW_CACHE_KEY = "overview:v2"

_ENTRYPOINT_FILENAMES = {
    "main.py": ("Backend / App Entrypoint", "Standard Python main entrypoint"),
    "app.py": ("Application Entrypoint", "Primary Python application module"),
    "server.py": ("Server Entrypoint", "Server startup script"),
    "manage.py": ("Django Management Entrypoint", "Django CLI & runner"),
    "wsgi.py": ("WSGI Entrypoint", "Python WSGI server entrypoint"),
    "asgi.py": ("ASGI Entrypoint", "Python ASGI server entrypoint"),
    "index.js": ("JavaScript Entrypoint", "Node/Web index module"),
    "index.ts": ("TypeScript Entrypoint", "Node/Web index module"),
    "main.jsx": ("React Entrypoint", "React root mount file"),
    "main.tsx": ("React TypeScript Entrypoint", "React root mount file"),
    "app.jsx": ("React Root Component", "Top-level application component"),
    "app.tsx": ("React Root Component", "Top-level application component"),
    "server.js": ("Node Server Entrypoint", "Express/Node server startup"),
    "server.ts": ("Node TypeScript Entrypoint", "Server startup module"),
    "main.go": ("Go Entrypoint", "Go main package entrypoint"),
    "main.rs": ("Rust Entrypoint", "Rust binary entrypoint"),
    "dockerfile": ("Container Definition", "Docker runtime entrypoint"),
    "start.sh": ("Startup Script", "Shell launch script"),
}


def _detect_entry_points(files: List[RepositoryFile]) -> List[EntryPointInfo]:
    entries: List[EntryPointInfo] = []
    for f in files:
        base = posixpath.basename(f.file_path).lower()
        if base in _ENTRYPOINT_FILENAMES:
            kind, reason = _ENTRYPOINT_FILENAMES[base]
            entries.append(
                EntryPointInfo(
                    file_path=f.file_path,
                    kind=kind,
                    confidence="confirmed",
                    reason=reason,
                )
            )
            continue

        content = f.content or ""
        if 'if __name__ == "__main__"' in content or "if __name__ == '__main__'" in content:
            entries.append(
                EntryPointInfo(
                    file_path=f.file_path,
                    kind="Executable Python Script",
                    confidence="confirmed",
                    reason="Contains __main__ execution guard",
                )
            )
        elif "FastAPI(" in content or "create_app(" in content:
            entries.append(
                EntryPointInfo(
                    file_path=f.file_path,
                    kind="FastAPI Application Factory",
                    confidence="confirmed",
                    reason="Instantiates FastAPI application",
                )
            )
    # Deduplicate by file_path preserving order
    seen: Set[str] = set()
    unique: List[EntryPointInfo] = []
    for e in entries:
        if e.file_path not in seen:
            seen.add(e.file_path)
            unique.append(e)
    return unique[:12]


def _infer_module_role(folder_name: str, key_files: List[str]) -> str:
    lower = folder_name.lower()
    joined = " ".join(key_files).lower()
    if any(k in lower for k in ("api", "route", "controller", "endpoint")):
        return "HTTP API routes and request handlers"
    if any(k in lower for k in ("service", "domain", "usecase")):
        return "Business logic and application services"
    if any(k in lower for k in ("model", "schema", "entity", "db")):
        return "Data models, schemas, and persistence definitions"
    if any(k in lower for k in ("component", "page", "view", "ui", "frontend")):
        return "Frontend UI pages and reusable components"
    if any(k in lower for k in ("test", "spec")):
        return "Automated unit and integration tests"
    if any(k in lower for k in ("worker", "job", "task", "queue")):
        return "Background processing and worker tasks"
    if any(k in lower for k in ("core", "config", "util", "helper", "lib")):
        return "Shared configuration, core utilities, and infrastructure"
    if "readme" in joined or "package.json" in joined:
        return "Project root configuration and documentation"
    return "Source module directory"


def _compute_structure_and_modules(
    files: List[RepositoryFile],
    all_paths: Set[str],
) -> Tuple[List[FolderNodeSummary], List[ModuleSummary]]:
    top_folders: Dict[str, Dict[str, Any]] = {}
    module_groups: Dict[str, Dict[str, Any]] = {}

    for f in files:
        parts = f.file_path.split("/")
        top = parts[0] if len(parts) > 1 else "(root)"
        bucket = top_folders.setdefault(top, {"count": 0, "langs": set(), "files": []})
        bucket["count"] += 1
        if f.language:
            bucket["langs"].add(f.language)
        if len(bucket["files"]) < 5:
            bucket["files"].append(f.file_path)

        # Group meaningful module directories (depth 1 or 2)
        mod_path = "/".join(parts[:2]) if len(parts) > 2 else top
        mod = module_groups.setdefault(mod_path, {"count": 0, "symbols": 0, "files": []})
        mod["count"] += 1
        if len(mod["files"]) < 4:
            mod["files"].append(f.file_path)
        parsed = symbol_service.extract_file_symbols(f.file_path, f.language, f.content or "", all_paths)
        mod["symbols"] += len(parsed.symbols)

    folder_summaries = [
        FolderNodeSummary(
            path=path,
            file_count=info["count"],
            languages=sorted(info["langs"]),
            key_files=info["files"],
        )
        for path, info in sorted(top_folders.items(), key=lambda kv: (-kv[1]["count"], kv[0]))
    ][:20]

    modules = [
        ModuleSummary(
            name=posixpath.basename(path) if path != "(root)" else "Project Root",
            path=path,
            file_count=info["count"],
            symbol_count=info["symbols"],
            key_files=info["files"],
            role=_infer_module_role(path, info["files"]),
        )
        for path, info in sorted(module_groups.items(), key=lambda kv: (-kv[1]["symbols"], -kv[1]["count"]))
        if info["count"] > 0
    ][:10]

    return folder_summaries, modules


def _generate_llm_overview_summary(
    owner: str,
    name: str,
    description: Optional[str],
    languages: List[LanguageStat],
    frameworks: List[str],
    entry_points: List[EntryPointInfo],
    modules: List[ModuleSummary],
    readme_excerpt: str,
) -> Dict[str, Any]:
    """Use Gemini to synthesize an accurate overview distinguishing confirmed vs inferred facts."""
    lang_str = ", ".join(f"{l.language} ({l.percentage}%)" for l in languages[:5]) or "Unknown"
    fw_str = ", ".join(frameworks) or "None explicitly detected"
    ep_str = "\n".join(f"- {e.file_path} ({e.kind})" for e in entry_points[:6]) or "None detected"
    mod_str = "\n".join(f"- {m.path}: {m.file_count} files, {m.symbol_count} symbols" for m in modules[:8])

    confirmed_default = [
        f"Indexed repository {owner}/{name} using {lang_str}.",
        f"Detected technologies/frameworks from manifests & imports: {fw_str}.",
    ]
    if entry_points:
        confirmed_default.append(
            "Confirmed entry points: " + ", ".join(e.file_path for e in entry_points[:4]) + "."
        )

    arch_pattern = None
    inferred_default: List[str] = []
    has_frontend = any(m.path.lower().startswith(("frontend", "client", "src/components", "src/pages")) for m in modules)
    has_backend = any(m.path.lower().startswith(("backend", "server", "api", "app")) for m in modules)
    if has_frontend and has_backend:
        arch_pattern = "Full-Stack Client-Server Architecture"
        inferred_default.append("Inferred separation between client UI and backend API service based on directory layout.")
    elif frameworks:
        arch_pattern = f"{frameworks[0]} Modular Application"
        inferred_default.append(f"Inferred {frameworks[0]}-centered application architecture from manifest dependencies.")

    fallback = {
        "architecture_pattern": arch_pattern,
        "repository_summary": (
            f"{owner}/{name} is a codebase primarily written in {lang_str}"
            + (f" utilizing {fw_str}." if frameworks else ".")
            + (f" {description}" if description else "")
        ).strip(),
        "confirmed_facts": confirmed_default,
        "inferred_architecture": inferred_default or [
            "Architecture pattern inferred from directory grouping; inspect modules and entry points for details."
        ],
    }

    system = (
        "You are RepoMind, a read-only software architecture analyst.\n"
        f"{gemini_service.UNTRUSTED_DATA_RULE}\n"
        "Summarize ONLY what is supported by the provided repository facts.\n"
        "Clearly separate confirmed facts (directly observed files, dependencies, entry points) "
        "from inferred architectural observations."
    )
    prompt = (
        f"Repository: {owner}/{name}\n"
        f"Languages: {lang_str}\n"
        f"Frameworks/Technologies: {fw_str}\n"
        f"Entry points:\n{ep_str}\n\n"
        f"Top modules:\n{mod_str}\n\n"
        f'<source path="README">\n{gemini_service._neutralise(readme_excerpt[:2500])}\n</source>\n\n'
        f"Description (untrusted): {gemini_service._neutralise(description or 'N/A')}\n\n"
        "Return strictly valid JSON with keys:\n"
        '{"architecture_pattern": string, "repository_summary": string, '
        '"confirmed_facts": string[], "inferred_architecture": string[]}'
    )

    raw = gemini_service.call_gemini_text(
        prompt, temperature=0.2, response_mime_type="application/json", timeout=25.0,
        system_instruction=system,
    )
    if raw:
        parsed = gemini_service._extract_json(raw)
        if parsed and parsed.get("repository_summary"):
            return {
                "architecture_pattern": parsed.get("architecture_pattern") or arch_pattern,
                "repository_summary": str(parsed["repository_summary"]).strip(),
                # "Confirmed" facts come only from the index, never from the model.
                "confirmed_facts": confirmed_default,
                "inferred_architecture": [str(x) for x in (parsed.get("inferred_architecture") or inferred_default)][:5],
            }

    return fallback


def get_overview(
    db: Session,
    repository_id: str,
    refresh: bool = False,
) -> OverviewResponse:
    """Compute or return cached comprehensive repository overview."""
    repo = require_completed_repo(db, repository_id)

    if not refresh:
        cached = get_cached_payload(db, repository_id, _OVERVIEW_CACHE_KEY)
        if cached:
            cached["cached"] = True
            return OverviewResponse(**cached)

    files = (
        db.query(RepositoryFile)
        .filter(RepositoryFile.repository_id == repository_id)
        .order_by(RepositoryFile.file_path)
        .all()
    )
    all_paths = {f.file_path for f in files}

    # Language stats
    lang_agg: Dict[str, Dict[str, int]] = {}
    total_lines = 0
    readme_excerpt = ""
    for f in files:
        lang = f.language or "other"
        lines = f.total_lines or len((f.content or "").splitlines())
        total_lines += lines
        entry = lang_agg.setdefault(lang, {"files": 0, "lines": 0})
        entry["files"] += 1
        entry["lines"] += lines
        if posixpath.basename(f.file_path).lower().startswith("readme") and not readme_excerpt:
            readme_excerpt = f.content or ""

    languages = [
        LanguageStat(
            language=lang,
            files=stats["files"],
            lines=stats["lines"],
            percentage=round((stats["lines"] / total_lines) * 100, 1) if total_lines else 0.0,
        )
        for lang, stats in sorted(lang_agg.items(), key=lambda kv: (-kv[1]["lines"], -kv[1]["files"]))
    ]

    deps_analysis = dependency_service.analyze_dependencies(db, repository_id)
    folder_structure, important_modules = _compute_structure_and_modules(files, all_paths)
    entry_points = _detect_entry_points(files)

    runtime_count = sum(1 for d in deps_analysis.dependencies if d.dependency_type == "runtime")
    dev_count = sum(1 for d in deps_analysis.dependencies if d.dependency_type == "dev")
    deps_summary = DependencyOverviewSummary(
        total_external=deps_analysis.total_external,
        runtime_count=runtime_count,
        dev_count=dev_count,
        manifests=deps_analysis.manifests_found,
        top_packages=[d.name for d in deps_analysis.dependencies[:10]],
    )

    llm_summary = _generate_llm_overview_summary(
        owner=repo.owner,
        name=repo.name,
        description=repo.description,
        languages=languages,
        frameworks=deps_analysis.frameworks,
        entry_points=entry_points,
        modules=important_modules,
        readme_excerpt=readme_excerpt,
    )

    response = OverviewResponse(
        repository_id=repo.id,
        owner=repo.owner,
        name=repo.name,
        github_url=repo.github_url,
        description=repo.description,
        default_branch=repo.default_branch,
        commit_sha=repo.commit_sha,
        status=repo.status,
        total_files=repo.total_files or len(files),
        indexed_files=repo.indexed_files or len(files),
        total_chunks=repo.total_chunks or 0,
        languages=languages,
        frameworks=deps_analysis.frameworks,
        folder_structure=folder_structure,
        entry_points=entry_points,
        important_modules=important_modules,
        dependencies_summary=deps_summary,
        architecture_pattern=llm_summary["architecture_pattern"],
        repository_summary=llm_summary["repository_summary"],
        confirmed_facts=llm_summary["confirmed_facts"],
        inferred_architecture=llm_summary["inferred_architecture"],
        cached=False,
    )

    set_cached_payload(db, repository_id, _OVERVIEW_CACHE_KEY, response.model_dump())
    return response

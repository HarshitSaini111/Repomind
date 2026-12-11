from __future__ import annotations

import json
import posixpath
import re
import xml.etree.ElementTree as ET
from typing import Dict, List, Optional, Set, Tuple

from sqlalchemy.orm import Session

from app.models.repository_file import RepositoryFile
from app.schemas.intelligence import DependenciesResponse, DependencyItem, InternalImportItem
from app.services import symbol_service
from app.services.repository_service import require_completed_repo


FRAMEWORK_HINTS: Dict[str, str] = {
    "fastapi": "FastAPI",
    "flask": "Flask",
    "django": "Django",
    "sqlalchemy": "SQLAlchemy",
    "chromadb": "ChromaDB",
    "pydantic": "Pydantic",
    "uvicorn": "Uvicorn",
    "react": "React",
    "react-dom": "React",
    "react-router-dom": "React Router",
    "next": "Next.js",
    "vite": "Vite",
    "tailwindcss": "Tailwind CSS",
    "express": "Express.js",
    "nestjs": "NestJS",
    "@nestjs/core": "NestJS",
    "vue": "Vue.js",
    "svelte": "Svelte",
    "axios": "Axios",
    "framer-motion": "Framer Motion",
    "prisma": "Prisma",
    "mongoose": "Mongoose",
    "gin-gonic/gin": "Gin",
    "github.com/gin-gonic/gin": "Gin",
    "github.com/labstack/echo": "Echo",
    "actix-web": "Actix Web",
    "axum": "Axum",
    "spring-boot-starter-web": "Spring Boot",
    "laravel/framework": "Laravel",
}


def _normalize_pkg_key(name: str) -> str:
    return name.strip().lower().replace("_", "-")


def _parse_package_json(file_path: str, content: str) -> List[DependencyItem]:
    items: List[DependencyItem] = []
    try:
        data = json.loads(content)
    except Exception:
        return items

    sections = [
        ("dependencies", "runtime"),
        ("devDependencies", "dev"),
        ("peerDependencies", "peer"),
        ("optionalDependencies", "optional"),
    ]
    for sec, dep_type in sections:
        deps = data.get(sec)
        if isinstance(deps, dict):
            for name, ver in deps.items():
                items.append(
                    DependencyItem(
                        name=str(name),
                        version=str(ver) if ver is not None else None,
                        dependency_type=dep_type,
                        manifest_file=file_path,
                        ecosystem="npm",
                    )
                )
    return items


def _parse_requirements_txt(file_path: str, content: str) -> List[DependencyItem]:
    items: List[DependencyItem] = []
    dep_type = "dev" if "dev" in posixpath.basename(file_path).lower() else "runtime"
    req_re = re.compile(r"^([A-Za-z0-9_.\-\[\]]+)\s*([><=!~]=?.*)?$")

    for raw in content.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line or line.startswith(("-", "--")):
            continue
        if ";" in line:
            line = line.split(";", 1)[0].strip()
        m = req_re.match(line)
        if not m:
            continue
        name = m.group(1).split("[", 1)[0].strip()
        ver = m.group(2).strip() if m.group(2) else None
        items.append(
            DependencyItem(
                name=name,
                version=ver,
                dependency_type=dep_type,
                manifest_file=file_path,
                ecosystem="pypi",
            )
        )
    return items


def _parse_pyproject_toml(file_path: str, content: str) -> List[DependencyItem]:
    items: List[DependencyItem] = []
    # Lightweight TOML dependency extractor compatible with Python 3.9+
    in_project_deps = False
    in_poetry_deps = False
    in_poetry_dev = False

    req_re = re.compile(r"""['"]([A-Za-z0-9_.\-\[\]]+)([^'"]*)['"]""")
    kv_re = re.compile(r"""^([A-Za-z0-9_.\-]+)\s*=\s*(.+)$""")

    for raw in content.splitlines():
        stripped = raw.split("#", 1)[0].strip()
        if not stripped:
            continue
        if stripped.startswith("["):
            lower = stripped.lower()
            in_project_deps = False
            in_poetry_deps = lower == "[tool.poetry.dependencies]"
            in_poetry_dev = "poetry" in lower and "dev" in lower and "dependencies" in lower
            continue

        if stripped.startswith("dependencies") and "[" in stripped:
            in_project_deps = True
            for m in req_re.finditer(stripped):
                name = m.group(1).split("[", 1)[0]
                ver = m.group(2).strip() or None
                items.append(DependencyItem(name=name, version=ver, dependency_type="runtime", manifest_file=file_path, ecosystem="pypi"))
            if "]" in stripped and stripped.index("]") > stripped.index("["):
                in_project_deps = False
            continue

        if in_project_deps:
            for m in req_re.finditer(stripped):
                name = m.group(1).split("[", 1)[0]
                ver = m.group(2).strip() or None
                items.append(DependencyItem(name=name, version=ver, dependency_type="runtime", manifest_file=file_path, ecosystem="pypi"))
            if "]" in stripped:
                in_project_deps = False
            continue

        if in_poetry_deps or in_poetry_dev:
            m = kv_re.match(stripped)
            if m and m.group(1).lower() != "python":
                ver_raw = m.group(2).strip().strip('"').strip("'")
                items.append(
                    DependencyItem(
                        name=m.group(1),
                        version=ver_raw if ver_raw else None,
                        dependency_type="dev" if in_poetry_dev else "runtime",
                        manifest_file=file_path,
                        ecosystem="pypi",
                    )
                )
    return items


def _parse_pom_xml(file_path: str, content: str) -> List[DependencyItem]:
    items: List[DependencyItem] = []
    try:
        root = ET.fromstring(content)
    except Exception:
        return items

    for elem in root.iter():
        if elem.tag.endswith("dependency"):
            group_id = ""
            artifact_id = ""
            version = None
            scope = "runtime"
            for child in elem:
                tag = child.tag.split("}")[-1]
                text = (child.text or "").strip()
                if tag == "groupId":
                    group_id = text
                elif tag == "artifactId":
                    artifact_id = text
                elif tag == "version":
                    version = text or None
                elif tag == "scope" and text in ("test", "provided"):
                    scope = "dev"
            if artifact_id:
                pkg = f"{group_id}:{artifact_id}" if group_id else artifact_id
                items.append(
                    DependencyItem(
                        name=pkg,
                        version=version,
                        dependency_type=scope,
                        manifest_file=file_path,
                        ecosystem="maven",
                    )
                )
    return items


def _parse_composer_json(file_path: str, content: str) -> List[DependencyItem]:
    items: List[DependencyItem] = []
    try:
        data = json.loads(content)
    except Exception:
        return items
    for sec, dep_type in (("require", "runtime"), ("require-dev", "dev")):
        deps = data.get(sec)
        if isinstance(deps, dict):
            for name, ver in deps.items():
                if name.lower() == "php" or name.startswith("ext-"):
                    continue
                items.append(
                    DependencyItem(
                        name=str(name),
                        version=str(ver) if ver else None,
                        dependency_type=dep_type,
                        manifest_file=file_path,
                        ecosystem="composer",
                    )
                )
    return items


def _parse_go_mod(file_path: str, content: str) -> List[DependencyItem]:
    items: List[DependencyItem] = []
    in_block = False
    for raw in content.splitlines():
        line = raw.split("//", 1)[0].strip()
        if not line:
            continue
        if line.startswith("require ("):
            in_block = True
            continue
        if in_block and line == ")":
            in_block = False
            continue
        if line.startswith("require "):
            line = line[len("require "):].strip()
        elif not in_block:
            continue
        parts = line.split()
        if len(parts) >= 2:
            items.append(
                DependencyItem(
                    name=parts[0],
                    version=parts[1],
                    dependency_type="runtime",
                    manifest_file=file_path,
                    ecosystem="go",
                )
            )
    return items


def _parse_cargo_toml(file_path: str, content: str) -> List[DependencyItem]:
    items: List[DependencyItem] = []
    section: Optional[str] = None
    kv_re = re.compile(r"""^([A-Za-z0-9_.\-]+)\s*=\s*(.+)$""")

    for raw in content.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            continue
        if line.startswith("["):
            lower = line.lower()
            if lower == "[dependencies]":
                section = "runtime"
            elif lower == "[dev-dependencies]":
                section = "dev"
            else:
                section = None
            continue
        if section:
            m = kv_re.match(line)
            if m:
                ver_raw = m.group(2).strip().strip('"').strip("'")
                if ver_raw.startswith("{"):
                    vm = re.search(r"""version\s*=\s*['"]([^'"]+)['"]""", ver_raw)
                    ver_raw = vm.group(1) if vm else None
                items.append(
                    DependencyItem(
                        name=m.group(1),
                        version=ver_raw,
                        dependency_type=section,
                        manifest_file=file_path,
                        ecosystem="cargo",
                    )
                )
    return items


def _parse_manifest_file(file_path: str, content: str) -> List[DependencyItem]:
    name = posixpath.basename(file_path).lower()
    if name == "package.json":
        return _parse_package_json(file_path, content)
    if name == "requirements.txt" or (name.startswith("requirements") and name.endswith(".txt")):
        return _parse_requirements_txt(file_path, content)
    if name == "pyproject.toml":
        return _parse_pyproject_toml(file_path, content)
    if name == "pom.xml":
        return _parse_pom_xml(file_path, content)
    if name == "composer.json":
        return _parse_composer_json(file_path, content)
    if name == "go.mod":
        return _parse_go_mod(file_path, content)
    if name == "cargo.toml":
        return _parse_cargo_toml(file_path, content)
    return []


def analyze_dependencies(
    db: Session,
    repository_id: str,
    query: Optional[str] = None,
    dep_type: Optional[str] = None,
) -> DependenciesResponse:
    """Analyze dependency manifests and internal module imports for a completed repository."""
    require_completed_repo(db, repository_id)

    files = (
        db.query(RepositoryFile)
        .filter(RepositoryFile.repository_id == repository_id)
        .order_by(RepositoryFile.file_path)
        .all()
    )
    all_paths = {f.file_path for f in files}

    manifests_found: List[str] = []
    parsed_deps: List[DependencyItem] = []
    languages_set: Set[str] = set()
    external_usage: Dict[str, Set[str]] = {}
    internal_imports: List[InternalImportItem] = []

    for f in files:
        if f.language:
            languages_set.add(f.language)
        content = f.content or ""

        manifest_items = _parse_manifest_file(f.file_path, content)
        if manifest_items:
            manifests_found.append(f.file_path)
            parsed_deps.extend(manifest_items)

        parsed_sym = symbol_service.extract_file_symbols(f.file_path, f.language, content, all_paths)
        for imp in parsed_sym.imports:
            if imp.is_internal:
                internal_imports.append(
                    InternalImportItem(
                        source_file=f.file_path,
                        imported_target=imp.module,
                        resolved_file=imp.resolved_path,
                        names=imp.names,
                        line=imp.line,
                    )
                )
            else:
                root_mod = imp.module.split(".")[0]
                if imp.module.startswith("@"):
                    parts = imp.module.split("/")
                    root_mod = "/".join(parts[:2]) if len(parts) >= 2 else imp.module
                elif "/" in imp.module and not imp.module.startswith("github.com"):
                    root_mod = imp.module.split("/")[0]
                key = _normalize_pkg_key(root_mod)
                external_usage.setdefault(key, set()).add(f.file_path)

    # Detect frameworks from manifest names + observed imports
    frameworks_set: Set[str] = set()
    for dep in parsed_deps:
        norm = _normalize_pkg_key(dep.name)
        used = sorted(external_usage.get(norm, set()))
        # Also match python package name variants (e.g. google-generativeai -> google)
        if not used and "-" in norm:
            used = sorted(external_usage.get(norm.split("-")[0], set()))
        dep.used_in_files = used[:25]
        dep.usage_count = len(used)

        if norm in FRAMEWORK_HINTS:
            frameworks_set.add(FRAMEWORK_HINTS[norm])
        elif dep.name.lower() in FRAMEWORK_HINTS:
            frameworks_set.add(FRAMEWORK_HINTS[dep.name.lower()])

    for ext_key in external_usage:
        if ext_key in FRAMEWORK_HINTS:
            frameworks_set.add(FRAMEWORK_HINTS[ext_key])

    total_external = len(parsed_deps)

    # Apply optional filters
    filtered_deps = parsed_deps
    if dep_type and dep_type.strip() and dep_type.lower() != "all":
        dt = dep_type.strip().lower()
        filtered_deps = [d for d in filtered_deps if d.dependency_type.lower() == dt]
    if query and query.strip():
        q = query.strip().lower()
        filtered_deps = [
            d for d in filtered_deps
            if q in d.name.lower() or q in d.manifest_file.lower() or any(q in u.lower() for u in d.used_in_files)
        ]

    return DependenciesResponse(
        repository_id=repository_id,
        manifests_found=sorted(set(manifests_found)),
        languages=sorted(languages_set),
        frameworks=sorted(frameworks_set),
        dependencies=filtered_deps,
        internal_imports=internal_imports[:300],
        total_external=total_external,
        total_internal_links=len(internal_imports),
    )

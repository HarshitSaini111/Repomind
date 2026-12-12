from __future__ import annotations

import posixpath
import re
from typing import Tuple, Dict, List, Optional, Set

from sqlalchemy.orm import Session

from app.models.repository_file import RepositoryFile
from app.schemas.intelligence import ApiDiscoveryResponse, ApiRouteItem
from app.services import symbol_service
from app.services.repository_service import require_completed_repo


def _join_paths(prefix: str, route_path: str) -> str:
    p1 = prefix.strip()
    p2 = route_path.strip()
    if not p1:
        return p2 or "/"
    if not p2 or p2 == "/":
        return p1 if p1.startswith("/") else f"/{p1}"
    combined = f"{p1.rstrip('/')}/{p2.lstrip('/')}"
    return combined if combined.startswith("/") else f"/{combined}"


def _extract_python_routes(
    file_path: str,
    content: str,
    all_paths: Set[str],
    router_prefixes: Dict[str, str],
    blueprint_prefix: str = "",
) -> tuple[List[ApiRouteItem], Set[str]]:
    routes: List[ApiRouteItem] = []
    frameworks: Set[str] = set()
    lines = content.splitlines()

    # Detect local APIRouter(prefix="...") or Blueprint(..., url_prefix="...")
    local_prefix = ""
    if m_pref := re.search(r"""APIRouter\([^)]*prefix\s*=\s*['"]([^'"]+)['"]""", content):
        local_prefix = m_pref.group(1)
    elif m_bp := re.search(r"""Blueprint\([^)]*url_prefix\s*=\s*['"]([^'"]+)['"]""", content):
        local_prefix = m_bp.group(1)

    # Combine mounted prefix from include_router if available
    stem = posixpath.splitext(posixpath.basename(file_path))[0]
    mounted_prefix = blueprint_prefix or router_prefixes.get(stem, "")
    effective_prefix = _join_paths(mounted_prefix, local_prefix) if (mounted_prefix or local_prefix) else ""

    fastapi_dec = re.compile(
        r"""^\s*@(?P<obj>[A-Za-z_][A-Za-z0-9_]*)\.(?P<method>get|post|put|patch|delete|options|head)\(\s*['"](?P<path>[^'"]*)['"](?P<rest>.*)"""
    )
    flask_dec = re.compile(
        r"""^\s*@(?P<obj>[A-Za-z_][A-Za-z0-9_]*)\.route\(\s*['"](?P<path>[^'"]+)['"](?P<rest>.*)"""
    )
    def_re = re.compile(r"""^\s*(?:async\s+)?def\s+(?P<handler>[A-Za-z_][A-Za-z0-9_]*)\s*\((?P<params>[^)]*)""")

    parsed_sym = symbol_service.extract_file_symbols(file_path, "python", content, all_paths)
    related_services = [
        imp.resolved_path for imp in parsed_sym.imports
        if imp.is_internal and imp.resolved_path and "service" in imp.resolved_path.lower()
    ]

    i = 0
    while i < len(lines):
        line = lines[i]
        m_fa = fastapi_dec.match(line)
        m_fl = flask_dec.match(line) if not m_fa else None

        if m_fa or m_fl:
            decorator_start = i + 1
            methods: List[str] = []
            raw_path = ""
            obj_name = ""
            rest = ""
            fw = "FastAPI"

            if m_fa:
                methods = [m_fa.group("method").upper()]
                raw_path = m_fa.group("path")
                obj_name = m_fa.group("obj")
                rest = m_fa.group("rest")
                frameworks.add("FastAPI")
            elif m_fl:
                fw = "Flask"
                frameworks.add("Flask")
                raw_path = m_fl.group("path")
                obj_name = m_fl.group("obj")
                rest = m_fl.group("rest")
                if mm := re.search(r"""methods\s*=\s*\[([^\]]+)\]""", rest):
                    methods = [x.strip().strip("'\"").upper() for x in mm.group(1).split(",") if x.strip()]
                else:
                    methods = ["GET"]

            # Look ahead up to 15 lines for stacked decorators + def handler(...)
            resp_schema = None
            dec_block = [line]
            handler_name = "unknown_handler"
            params_list: List[str] = []
            middleware: List[str] = []
            req_schema = None
            end_line = decorator_start

            if rm := re.search(r"""response_model\s*=\s*([A-Za-z_][A-Za-z0-9_\[\]]*)""", rest):
                resp_schema = rm.group(1)

            j = i + 1
            while j < min(i + 25, len(lines)):
                nxt = lines[j]
                dec_block.append(nxt)
                if not resp_schema:
                    if rm := re.search(r"""response_model\s*=\s*([A-Za-z_][A-Za-z0-9_\[\]]*)""", nxt):
                        resp_schema = rm.group(1)
                if md := def_re.match(nxt):
                    handler_name = md.group("handler")
                    # Collect multiline signature if closing paren is on later line
                    sig_text = nxt
                    k = j
                    while ")" not in sig_text.split("(", 1)[-1] and k + 1 < min(j + 12, len(lines)):
                        k += 1
                        sig_text += " " + lines[k].strip()
                    if "(" in sig_text and ")" in sig_text:
                        inner = sig_text.split("(", 1)[1].rsplit(")", 1)[0]
                        for param in [p.strip() for p in inner.split(",") if p.strip()]:
                            if "Depends(" in param:
                                middleware.append(param.split("=", 1)[-1].strip())
                            elif ":" in param:
                                pname, ptype = [x.strip() for x in param.split(":", 1)]
                                ptype_clean = ptype.split("=", 1)[0].strip()
                                if pname not in ("db", "self", "cls", "request", "response"):
                                    if ptype_clean and ptype_clean[0].isupper() and ptype_clean not in ("Optional", "List", "Dict"):
                                        req_schema = ptype_clean
                                    else:
                                        params_list.append(f"{pname}: {ptype_clean}")
                            else:
                                pname = param.split("=", 1)[0].strip()
                                if pname not in ("self", "cls"):
                                    params_list.append(pname)
                    end_line = min(k + 8, len(lines))
                    break
                j += 1

            full_path = _join_paths(effective_prefix, raw_path) if effective_prefix else (raw_path if raw_path.startswith("/") else f"/{raw_path}")
            excerpt = "\n".join(lines[i:min(end_line, i + 14)])
            for method in methods:
                routes.append(
                    ApiRouteItem(
                        method=method,
                        path=full_path,
                        file_path=file_path,
                        start_line=decorator_start,
                        end_line=end_line,
                        handler=handler_name,
                        controller=obj_name,
                        framework=fw,
                        middleware=middleware,
                        parameters=params_list,
                        request_schema=req_schema,
                        response_schema=resp_schema,
                        related_service_files=related_services[:6],
                        excerpt=excerpt,
                        confidence="confirmed",
                    )
                )
        i += 1

    # Django urls.py `path('users/', view_func)`
    if "django" in content.lower() or posixpath.basename(file_path) == "urls.py":
        dj_re = re.compile(r"""(?:path|re_path)\(\s*['"]([^'"]*)['"]\s*,\s*([A-Za-z0-9_.]+)""")
        for idx, line in enumerate(lines, start=1):
            if m := dj_re.search(line):
                frameworks.add("Django")
                routes.append(
                    ApiRouteItem(
                        method="ANY",
                        path="/" + m.group(1).lstrip("/"),
                        file_path=file_path,
                        start_line=idx,
                        end_line=idx,
                        handler=m.group(2),
                        controller="urlpatterns",
                        framework="Django",
                        related_service_files=related_services[:6],
                        excerpt=line.strip(),
                        confidence="partial",
                    )
                )

    return routes, frameworks


def _extract_js_ts_routes(
    file_path: str,
    content: str,
    all_paths: Set[str],
) -> tuple[List[ApiRouteItem], Set[str]]:
    routes: List[ApiRouteItem] = []
    frameworks: Set[str] = set()
    lines = content.splitlines()

    # Next.js App Router: app/api/.../route.(ts|js)
    if re.search(r"(?:^|/)app/api/.+/route\.(?:ts|tsx|js|jsx)$", file_path):
        frameworks.add("Next.js App Router")
        api_sub = re.sub(r"^.*?app(/api/.+)/route\.[^.]+$", r"\1", file_path)
        for idx, line in enumerate(lines, start=1):
            if m := re.match(r"^\s*export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b", line):
                routes.append(
                    ApiRouteItem(
                        method=m.group(1),
                        path=api_sub,
                        file_path=file_path,
                        start_line=idx,
                        end_line=min(idx + 12, len(lines)),
                        handler=m.group(1),
                        controller="Next.js Route Handler",
                        framework="Next.js",
                        excerpt="\n".join(lines[idx - 1:min(idx + 10, len(lines))]),
                        confidence="confirmed",
                    )
                )
        return routes, frameworks

    # Express / Fastify / Koa style: app.get('/path', ...handler)
    express_re = re.compile(
        r"""^\s*(?P<obj>app|router|server)\.(?P<method>get|post|put|patch|delete)\(\s*['"](?P<path>[^'"]+)['"]\s*,(?P<rest>.*)"""
    )
    for idx, line in enumerate(lines, start=1):
        if m := express_re.match(line):
            frameworks.add("Express")
            rest = m.group("rest").strip()
            parts = [p.strip() for p in rest.split(",") if p.strip()]
            mw = parts[:-1] if len(parts) > 1 and not parts[0].startswith(("(", "async (")) else []
            handler = parts[-1].split("(")[0].strip() if parts else "anonymous"
            if handler.startswith(("async", "(")):
                handler = "inline_handler"
            routes.append(
                ApiRouteItem(
                    method=m.group("method").upper(),
                    path=m.group("path"),
                    file_path=file_path,
                    start_line=idx,
                    end_line=min(idx + 10, len(lines)),
                    handler=handler[:60],
                    controller=m.group("obj"),
                    framework="Express",
                    middleware=[x[:40] for x in mw],
                    excerpt="\n".join(lines[idx - 1:min(idx + 8, len(lines))]),
                    confidence="confirmed",
                )
            )
    return routes, frameworks


def _extract_other_routes(file_path: str, content: str, language: Optional[str]) -> tuple[List[ApiRouteItem], Set[str]]:
    routes: List[ApiRouteItem] = []
    frameworks: Set[str] = set()
    lines = content.splitlines()

    if language == "go":
        go_re = re.compile(r"""\.\s*(GET|POST|PUT|PATCH|DELETE)\(\s*"([^"]+)"\s*,\s*([A-Za-z0-9_.]+)""")
        for idx, line in enumerate(lines, start=1):
            if m := go_re.search(line):
                frameworks.add("Go HTTP Router")
                routes.append(
                    ApiRouteItem(
                        method=m.group(1),
                        path=m.group(2),
                        file_path=file_path,
                        start_line=idx,
                        end_line=min(idx + 6, len(lines)),
                        handler=m.group(3),
                        framework="Go",
                        excerpt=line.strip(),
                        confidence="confirmed",
                    )
                )
    elif language == "java":
        spring_re = re.compile(r"""@(Get|Post|Put|Patch|Delete|Request)Mapping\((?:value\s*=\s*)?['"]([^'"]+)['"]""")
        for idx, line in enumerate(lines, start=1):
            if m := spring_re.search(line):
                frameworks.add("Spring Boot")
                method = "GET" if m.group(1) == "Request" else m.group(1).upper()
                routes.append(
                    ApiRouteItem(
                        method=method,
                        path=m.group(2),
                        file_path=file_path,
                        start_line=idx,
                        end_line=min(idx + 6, len(lines)),
                        handler="controllerMethod",
                        framework="Spring Boot",
                        excerpt=line.strip(),
                        confidence="partial",
                    )
                )
    return routes, frameworks


def discover_api_routes(
    db: Session,
    repository_id: str,
    method: Optional[str] = None,
    query: Optional[str] = None,
) -> ApiDiscoveryResponse:
    """Discover actual HTTP API routes and handlers from indexed repository source files."""
    require_completed_repo(db, repository_id)

    files = (
        db.query(RepositoryFile)
        .filter(RepositoryFile.repository_id == repository_id)
        .order_by(RepositoryFile.file_path)
        .all()
    )
    all_paths = {f.file_path for f in files}

    # First pass: detect mounted FastAPI/Flask router prefixes (e.g. include_router(auth.router, prefix="/api"))
    router_prefixes: Dict[str, str] = {}
    include_re = re.compile(
        r"""include_router\(\s*([A-Za-z_][A-Za-z0-9_]*)(?:\.router)?\s*,[^)]*prefix\s*=\s*['"]([^'"]+)['"]"""
    )
    for f in files:
        if f.language == "python" and f.content:
            for m in include_re.finditer(f.content):
                router_prefixes[m.group(1)] = m.group(2)

    # Flask: app.register_blueprint(api_bp, url_prefix="/api") where api_bp came from
    # `from app.api import bp as api_bp` -> every route file under app/api/ gets "/api".
    blueprint_dirs: List[Tuple[str, str]] = []
    register_re = re.compile(r"""register_blueprint\(\s*([A-Za-z_]\w*)\s*,[^)]*url_prefix\s*=\s*['"]([^'"]+)['"]""")
    for f in files:
        if f.language != "python" or "register_blueprint" not in (f.content or ""):
            continue
        for m in register_re.finditer(f.content):
            imp = re.search(rf"from\s+([\w.]+)\s+import\s+\w+\s+as\s+{m.group(1)}\b", f.content) or \
                re.search(rf"from\s+([\w.]+)\s+import\s+{m.group(1)}\b", f.content)
            if imp:
                blueprint_dirs.append((imp.group(1).replace(".", "/"), m.group(2)))

    def _blueprint_prefix(path: str) -> str:
        for module_dir, prefix in blueprint_dirs:
            if f"/{path}".find(f"/{module_dir}/") != -1 or path.endswith(f"{module_dir}.py"):
                return prefix
        return ""

    all_routes: List[ApiRouteItem] = []
    frameworks: Set[str] = set()
    unsupported_langs: Set[str] = set()

    for f in files:
        content = f.content or ""
        if f.language == "python" or f.file_path.endswith(".py"):
            r, fw = _extract_python_routes(f.file_path, content, all_paths, router_prefixes,
                                           _blueprint_prefix(f.file_path))
            all_routes.extend(r)
            frameworks.update(fw)
        elif f.language in ("javascript", "typescript"):
            r, fw = _extract_js_ts_routes(f.file_path, content, all_paths)
            all_routes.extend(r)
            frameworks.update(fw)
        elif f.language in ("go", "java"):
            r, fw = _extract_other_routes(f.file_path, content, f.language)
            all_routes.extend(r)
            frameworks.update(fw)
        elif f.language in ("ruby", "php", "rust"):
            unsupported_langs.add(f.language)

    coverage_notes: List[str] = []
    discovery_complete = True
    if unsupported_langs:
        discovery_complete = False
        coverage_notes.append(
            f"Automatic route extraction has limited/unsupported coverage for: {', '.join(sorted(unsupported_langs))}."
        )
    if not all_routes:
        discovery_complete = False
        coverage_notes.append(
            "No static HTTP route decorators or Express/Next.js route handlers were detected. "
            "The repository may be a library, CLI tool, or use dynamic/unsupported routing."
        )
    else:
        coverage_notes.append(
            "Static AST/pattern route discovery covers explicit route definitions; dynamically mounted or runtime-generated routes may be incomplete."
        )

    filtered = all_routes
    if method and method.strip() and method.upper() != "ALL":
        target_m = method.strip().upper()
        filtered = [r for r in filtered if r.method.upper() == target_m]
    if query and query.strip():
        q = query.strip().lower()
        filtered = [
            r for r in filtered
            if q in r.path.lower() or q in r.handler.lower() or q in r.file_path.lower()
        ]

    return ApiDiscoveryResponse(
        repository_id=repository_id,
        routes=filtered,
        total=len(filtered),
        frameworks_detected=sorted(frameworks),
        discovery_complete=discovery_complete,
        coverage_notes=coverage_notes,
    )

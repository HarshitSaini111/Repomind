from __future__ import annotations

import ast
import posixpath
import re
from dataclasses import dataclass
from typing import Dict, List, Optional, Set, Tuple

from sqlalchemy.orm import Session

from app.models.repository_file import RepositoryFile
from app.schemas.intelligence import ExportItem, ImportItem, RepoSymbolsResponse, SymbolItem
from app.services.repository_service import require_completed_repo


@dataclass
class ParsedFileSymbols:
    symbols: List[SymbolItem]
    imports: List[ImportItem]
    exports: List[ExportItem]
    parsing_supported: bool


_JS_TS_LANGS = {"javascript", "typescript", "vue"}
_SUPPORTED_SYMBOL_LANGS = {"python", "javascript", "typescript", "vue", "go", "rust", "java", "ruby", "php"}


def _resolve_internal_import(
    current_file: str,
    module_name: str,
    all_paths: Set[str],
    language: Optional[str],
) -> Tuple[bool, Optional[str]]:
    """Resolve whether an import points to an internal repository file."""
    if not module_name:
        return False, None

    cur_dir = posixpath.dirname(current_file)

    # JS/TS relative imports
    if module_name.startswith("."):
        if language in _JS_TS_LANGS:
            joined = posixpath.normpath(posixpath.join(cur_dir, module_name))
            candidates = [
                joined,
                f"{joined}.js",
                f"{joined}.jsx",
                f"{joined}.ts",
                f"{joined}.tsx",
                f"{joined}/index.js",
                f"{joined}/index.jsx",
                f"{joined}/index.ts",
                f"{joined}/index.tsx",
            ]
            for c in candidates:
                if c in all_paths:
                    return True, c
            return True, None

        if language == "python":
            dots = len(module_name) - len(module_name.lstrip("."))
            rel = module_name.lstrip(".").replace(".", "/")
            base_dir = cur_dir
            for _ in range(max(0, dots - 1)):
                base_dir = posixpath.dirname(base_dir)
            joined = posixpath.normpath(posixpath.join(base_dir, rel)) if rel else base_dir
            for c in (f"{joined}.py", f"{joined}/__init__.py"):
                if c in all_paths:
                    return True, c
            return True, None

    # Python dotted absolute imports (e.g. app.services.auth_service or backend.app...)
    if language == "python":
        mod_path = module_name.replace(".", "/")
        for prefix in ("", "backend/", "src/"):
            for suffix in (".py", "/__init__.py"):
                candidate = f"{prefix}{mod_path}{suffix}"
                if candidate in all_paths:
                    return True, candidate
        # Partial match by suffix if nested package root differs
        tail = f"/{mod_path}.py"
        init_tail = f"/{mod_path}/__init__.py"
        for p in all_paths:
            if p.endswith(tail) or p.endswith(init_tail) or p == f"{mod_path}.py":
                return True, p

    # Alias imports like @/components/...
    if module_name.startswith("@/"):
        sub = module_name[2:]
        for prefix in ("src/", "frontend/src/", ""):
            for ext in ("", ".js", ".jsx", ".ts", ".tsx"):
                cand = f"{prefix}{sub}{ext}"
                if cand in all_paths:
                    return True, cand
        return True, None

    return False, None


def _parse_python(file_path: str, content: str, all_paths: Set[str]) -> ParsedFileSymbols:
    symbols: List[SymbolItem] = []
    imports: List[ImportItem] = []
    exports: List[ExportItem] = []

    try:
        tree = ast.parse(content)
    except SyntaxError:
        return _parse_regex_fallback(file_path, content, "python", all_paths)

    class Visitor(ast.NodeVisitor):
        def __init__(self) -> None:
            self.class_stack: List[str] = []

        def visit_ClassDef(self, node: ast.ClassDef) -> None:
            bases = [ast.unparse(b) for b in node.bases] if hasattr(ast, "unparse") else []
            sig = f"class {node.name}({', '.join(bases)})" if bases else f"class {node.name}"
            symbols.append(
                SymbolItem(
                    name=node.name,
                    kind="class",
                    file_path=file_path,
                    start_line=node.lineno,
                    end_line=getattr(node, "end_lineno", None) or node.lineno,
                    signature=sig,
                    parent=self.class_stack[-1] if self.class_stack else None,
                )
            )
            self.class_stack.append(node.name)
            self.generic_visit(node)
            self.class_stack.pop()

        def _visit_func(self, node: ast.FunctionDef | ast.AsyncFunctionDef, is_async: bool) -> None:
            args = [a.arg for a in node.args.args]
            prefix = "async def" if is_async else "def"
            parent = self.class_stack[-1] if self.class_stack else None
            kind = "method" if parent else ("async_function" if is_async else "function")
            symbols.append(
                SymbolItem(
                    name=node.name,
                    kind=kind,
                    file_path=file_path,
                    start_line=node.lineno,
                    end_line=getattr(node, "end_lineno", None) or node.lineno,
                    signature=f"{prefix} {node.name}({', '.join(args)})",
                    parent=parent,
                )
            )
            self.generic_visit(node)

        def visit_FunctionDef(self, node: ast.FunctionDef) -> None:
            self._visit_func(node, is_async=False)

        def visit_AsyncFunctionDef(self, node: ast.AsyncFunctionDef) -> None:
            self._visit_func(node, is_async=True)

        def visit_Import(self, node: ast.Import) -> None:
            for alias in node.names:
                is_int, resolved = _resolve_internal_import(file_path, alias.name, all_paths, "python")
                imports.append(
                    ImportItem(
                        module=alias.name,
                        names=[alias.asname or alias.name],
                        line=node.lineno,
                        is_internal=is_int,
                        resolved_path=resolved,
                    )
                )

        def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
            dots = "." * (node.level or 0)
            mod = f"{dots}{node.module or ''}"
            names = [alias.name for alias in node.names]
            is_int, resolved = _resolve_internal_import(file_path, mod, all_paths, "python")
            # Also try resolving submodule `from pkg import submod`
            if not resolved and node.module:
                for n in names:
                    sub_int, sub_res = _resolve_internal_import(
                        file_path, f"{mod}.{n}", all_paths, "python"
                    )
                    if sub_res:
                        is_int, resolved = sub_int, sub_res
                        break
            imports.append(
                ImportItem(
                    module=mod,
                    names=names,
                    line=node.lineno,
                    is_internal=is_int,
                    resolved_path=resolved,
                )
            )

    Visitor().visit(tree)
    symbols.sort(key=lambda s: s.start_line)
    return ParsedFileSymbols(symbols=symbols, imports=imports, exports=exports, parsing_supported=True)


def _parse_js_ts(file_path: str, content: str, language: str, all_paths: Set[str]) -> ParsedFileSymbols:
    symbols: List[SymbolItem] = []
    imports: List[ImportItem] = []
    exports: List[ExportItem] = []
    lines = content.splitlines()

    import_re = re.compile(
        r"""^\s*import\s+(?:(?P<names>[^'"]+?)\s+from\s+)?['"](?P<mod>[^'"]+)['"]"""
    )
    require_re = re.compile(
        r"""(?:const|let|var)\s+(?P<names>[^=]+?)\s*=\s*require\(\s*['"](?P<mod>[^'"]+)['"]\s*\)"""
    )
    func_re = re.compile(
        r"""^\s*(?:export\s+(?:default\s+)?)?(?:async\s+)?function\s+(?P<name>[A-Za-z_$][A-Za-z0-9_$]*)\s*\((?P<params>[^)]*)\)"""
    )
    arrow_re = re.compile(
        r"""^\s*(?:export\s+)?(?:const|let|var)\s+(?P<name>[A-Za-z_$][A-Za-z0-9_$]*)\s*=\s*(?:async\s*)?(?:\((?P<params>[^)]*)\)\s*=>|function\s*\((?P<fnparams>[^)]*)\))"""
    )
    method_re = re.compile(
        r"""^\s*(?:async\s+)?(?P<name>[A-Za-z_$][A-Za-z0-9_$]*)\s*\((?P<params>[^)]*)\)\s*\{"""
    )
    _CONTROL_KEYWORDS = {"if", "for", "while", "switch", "catch", "constructor", "else", "return"}
    class_re = re.compile(
        r"""^\s*(?:export\s+(?:default\s+)?)?class\s+(?P<name>[A-Za-z_$][A-Za-z0-9_$]*)"""
    )
    iface_re = re.compile(
        r"""^\s*(?:export\s+)?(?:interface|type)\s+(?P<name>[A-Za-z_$][A-Za-z0-9_$]*)"""
    )
    export_re = re.compile(
        r"""^\s*export\s+(?:(default)\s+)?(?:(async\s+)?function|class|const|let|var|interface|type)\s+(?P<name>[A-Za-z_$][A-Za-z0-9_$]*)"""
    )

    for idx, line in enumerate(lines, start=1):
        m_imp = import_re.match(line)
        if m_imp:
            mod = m_imp.group("mod")
            raw_names = m_imp.group("names") or ""
            names = [n.strip() for n in re.split(r"[{},\s]+", raw_names) if n.strip() and n.strip() != "as"]
            is_int, resolved = _resolve_internal_import(file_path, mod, all_paths, language)
            imports.append(
                ImportItem(module=mod, names=names[:10], line=idx, is_internal=is_int, resolved_path=resolved)
            )
            continue

        m_req = require_re.search(line)
        if m_req:
            mod = m_req.group("mod")
            raw_names = m_req.group("names") or ""
            names = [n.strip() for n in re.split(r"[{},\s]+", raw_names) if n.strip()]
            is_int, resolved = _resolve_internal_import(file_path, mod, all_paths, language)
            imports.append(
                ImportItem(module=mod, names=names[:10], line=idx, is_internal=is_int, resolved_path=resolved)
            )

        m_exp = export_re.match(line)
        if m_exp:
            exports.append(
                ExportItem(
                    name=m_exp.group("name"),
                    kind="default_export" if m_exp.group(1) else "named_export",
                    line=idx,
                )
            )

        m_cls = class_re.match(line)
        if m_cls:
            name = m_cls.group("name")
            symbols.append(
                SymbolItem(
                    name=name,
                    kind="class",
                    file_path=file_path,
                    start_line=idx,
                    end_line=idx,
                    signature=f"class {name}",
                )
            )
            continue

        m_iface = iface_re.match(line)
        if m_iface and language == "typescript":
            name = m_iface.group("name")
            symbols.append(
                SymbolItem(
                    name=name,
                    kind="interface",
                    file_path=file_path,
                    start_line=idx,
                    end_line=idx,
                    signature=line.strip()[:80],
                )
            )
            continue

        m_fn = func_re.match(line)
        if m_fn:
            name = m_fn.group("name")
            params = m_fn.group("params").strip()
            kind = "component" if (file_path.endswith((".jsx", ".tsx")) and name[0].isupper()) else "function"
            symbols.append(
                SymbolItem(
                    name=name,
                    kind=kind,
                    file_path=file_path,
                    start_line=idx,
                    end_line=idx,
                    signature=f"function {name}({params})",
                )
            )
            continue

        m_arr = arrow_re.match(line)
        if m_arr:
            name = m_arr.group("name")
            params = (m_arr.group("params") or m_arr.group("fnparams") or "").strip()
            kind = "component" if (file_path.endswith((".jsx", ".tsx", ".vue")) and name[0].isupper()) else "function"
            symbols.append(
                SymbolItem(
                    name=name,
                    kind=kind,
                    file_path=file_path,
                    start_line=idx,
                    end_line=idx,
                    signature=f"const {name} = ({params}) =>",
                )
            )
            continue

        m_meth = method_re.match(line)
        if m_meth:
            name = m_meth.group("name")
            if name not in _CONTROL_KEYWORDS:
                params = m_meth.group("params").strip()
                symbols.append(
                    SymbolItem(
                        name=name,
                        kind="method",
                        file_path=file_path,
                        start_line=idx,
                        end_line=idx,
                        signature=f"{name}({params})",
                    )
                )

    return ParsedFileSymbols(symbols=symbols, imports=imports, exports=exports, parsing_supported=True)


def _parse_regex_fallback(
    file_path: str,
    content: str,
    language: Optional[str],
    all_paths: Set[str],
) -> ParsedFileSymbols:
    symbols: List[SymbolItem] = []
    imports: List[ImportItem] = []
    exports: List[ExportItem] = []
    lines = content.splitlines()

    if language == "go":
        fn_re = re.compile(r"^\s*func\s+(?:\([^)]+\)\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\(([^)]*)\)")
        struct_re = re.compile(r"^\s*type\s+([A-Za-z_][A-Za-z0-9_]*)\s+(struct|interface)\b")
        imp_re = re.compile(r'^\s*"([^"]+)"')
        for idx, line in enumerate(lines, start=1):
            if m := fn_re.match(line):
                symbols.append(SymbolItem(name=m.group(1), kind="function", file_path=file_path, start_line=idx, end_line=idx, signature=f"func {m.group(1)}({m.group(2)})"))
            elif m := struct_re.match(line):
                symbols.append(SymbolItem(name=m.group(1), kind=m.group(2), file_path=file_path, start_line=idx, end_line=idx, signature=f"type {m.group(1)} {m.group(2)}"))
            elif m := imp_re.match(line):
                imports.append(ImportItem(module=m.group(1), names=[], line=idx, is_internal=False))
        return ParsedFileSymbols(symbols, imports, exports, True)

    if language in {"java", "rust", "ruby", "php"}:
        patterns = [
            (re.compile(r"^\s*(?:pub\s+)?(?:async\s+)?fn\s+([A-Za-z_][A-Za-z0-9_]*)"), "function"),
            (re.compile(r"^\s*(?:pub\s+)?struct\s+([A-Za-z_][A-Za-z0-9_]*)"), "struct"),
            (re.compile(r"^\s*(?:public|private|protected)?\s*(?:static\s+)?class\s+([A-Za-z_][A-Za-z0-9_]*)"), "class"),
            (re.compile(r"^\s*def\s+([A-Za-z_][A-Za-z0-9_?!]*)"), "function"),
            (re.compile(r"^\s*function\s+([A-Za-z_][A-Za-z0-9_]*)"), "function"),
        ]
        for idx, line in enumerate(lines, start=1):
            for pat, kind in patterns:
                if m := pat.match(line):
                    symbols.append(SymbolItem(name=m.group(1), kind=kind, file_path=file_path, start_line=idx, end_line=idx, signature=line.strip()[:80]))
                    break
        return ParsedFileSymbols(symbols, imports, exports, True)

    return ParsedFileSymbols(symbols, imports, exports, language in _SUPPORTED_SYMBOL_LANGS)


def extract_file_symbols(
    file_path: str,
    language: Optional[str],
    content: str,
    all_paths: Optional[Set[str]] = None,
) -> ParsedFileSymbols:
    """Extract functions, classes, imports, and exports from a source file."""
    paths_set = all_paths or set()
    lang = (language or "").lower()

    if lang == "python" or file_path.endswith(".py"):
        return _parse_python(file_path, content, paths_set)
    if lang in _JS_TS_LANGS or file_path.endswith((".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".vue")):
        resolved_lang = "typescript" if file_path.endswith((".ts", ".tsx")) else "javascript"
        return _parse_js_ts(file_path, content, resolved_lang, paths_set)
    if lang in _SUPPORTED_SYMBOL_LANGS:
        return _parse_regex_fallback(file_path, content, lang, paths_set)
    return ParsedFileSymbols(symbols=[], imports=[], exports=[], parsing_supported=False)


def get_repository_symbols(
    db: Session,
    repository_id: str,
    file_path: Optional[str] = None,
    query: Optional[str] = None,
    kind: Optional[str] = None,
    limit: int = 250,
) -> RepoSymbolsResponse:
    """Discover symbols across indexed files for a completed repository."""
    require_completed_repo(db, repository_id)

    files = (
        db.query(RepositoryFile)
        .filter(RepositoryFile.repository_id == repository_id)
        .order_by(RepositoryFile.file_path)
        .all()
    )
    all_paths = {f.file_path for f in files}

    if file_path:
        files = [f for f in files if f.file_path == file_path]

    collected: List[SymbolItem] = []
    q_lower = query.strip().lower() if query and query.strip() else None
    kind_lower = kind.strip().lower() if kind and kind.strip() else None

    for f in files:
        parsed = extract_file_symbols(f.file_path, f.language, f.content or "", all_paths)
        for sym in parsed.symbols:
            if kind_lower and sym.kind.lower() != kind_lower:
                continue
            if q_lower and q_lower not in sym.name.lower() and q_lower not in sym.file_path.lower():
                continue
            collected.append(sym)
            if len(collected) >= limit:
                return RepoSymbolsResponse(
                    repository_id=repository_id,
                    symbols=collected,
                    total=len(collected),
                )

    return RepoSymbolsResponse(
        repository_id=repository_id,
        symbols=collected,
        total=len(collected),
    )

from __future__ import annotations

from typing import List, Optional
from pydantic import BaseModel, Field

from app.schemas.chat import Citation


# =========================================================================
# MODULE 1: OVERVIEW & MODULE 3: SYMBOLS / CODE EXPLORER
# =========================================================================

class LanguageStat(BaseModel):
    language: str
    files: int
    lines: int
    percentage: float


class FolderNodeSummary(BaseModel):
    path: str
    file_count: int
    languages: List[str] = Field(default_factory=list)
    key_files: List[str] = Field(default_factory=list)


class EntryPointInfo(BaseModel):
    file_path: str
    kind: str
    confidence: str = "confirmed"
    reason: str


class ModuleSummary(BaseModel):
    name: str
    path: str
    file_count: int
    symbol_count: int
    key_files: List[str] = Field(default_factory=list)
    role: str


class DependencyOverviewSummary(BaseModel):
    total_external: int
    runtime_count: int
    dev_count: int
    manifests: List[str] = Field(default_factory=list)
    top_packages: List[str] = Field(default_factory=list)


class OverviewResponse(BaseModel):
    repository_id: str
    owner: str
    name: str
    github_url: str
    description: Optional[str] = None
    default_branch: Optional[str] = None
    commit_sha: Optional[str] = None
    status: str
    total_files: int
    indexed_files: int
    total_chunks: int
    languages: List[LanguageStat] = Field(default_factory=list)
    frameworks: List[str] = Field(default_factory=list)
    folder_structure: List[FolderNodeSummary] = Field(default_factory=list)
    entry_points: List[EntryPointInfo] = Field(default_factory=list)
    important_modules: List[ModuleSummary] = Field(default_factory=list)
    dependencies_summary: DependencyOverviewSummary
    architecture_pattern: Optional[str] = None
    repository_summary: str
    confirmed_facts: List[str] = Field(default_factory=list)
    inferred_architecture: List[str] = Field(default_factory=list)
    cached: bool = False


class SymbolItem(BaseModel):
    name: str
    kind: str  # function, async_function, method, class, component, interface, struct
    file_path: str
    start_line: int
    end_line: int
    signature: Optional[str] = None
    parent: Optional[str] = None


class ImportItem(BaseModel):
    module: str
    names: List[str] = Field(default_factory=list)
    line: int
    is_internal: bool = False
    resolved_path: Optional[str] = None


class ExportItem(BaseModel):
    name: str
    kind: str
    line: int


class ChunkSummary(BaseModel):
    chunk_id: str
    start_line: int
    end_line: int
    preview: str


class FileInspectionResponse(BaseModel):
    repository_id: str
    file_path: str
    language: Optional[str] = None
    content: str
    total_lines: int
    size_bytes: int
    symbols: List[SymbolItem] = Field(default_factory=list)
    imports: List[ImportItem] = Field(default_factory=list)
    exports: List[ExportItem] = Field(default_factory=list)
    chunks: List[ChunkSummary] = Field(default_factory=list)
    parsing_supported: bool = True
    read_only: bool = True


class RepoSymbolsResponse(BaseModel):
    repository_id: str
    symbols: List[SymbolItem] = Field(default_factory=list)
    total: int


# =========================================================================
# MODULE 4: INVESTIGATE
# =========================================================================

class InvestigateRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=2000)
    focus_file: Optional[str] = None


class InvestigationStep(BaseModel):
    step_number: int
    title: str
    description: str
    file_path: Optional[str] = None
    start_line: Optional[int] = None
    end_line: Optional[int] = None
    confidence: str = "confirmed"  # confirmed | inferred


class InvestigationRelationship(BaseModel):
    source: str
    target: str
    relation: str
    confidence: str = "confirmed"  # confirmed | inferred


class InvestigateResponse(BaseModel):
    repository_id: str
    question: str
    feature_summary: str
    steps: List[InvestigationStep] = Field(default_factory=list)
    relevant_files: List[str] = Field(default_factory=list)
    functions_and_classes: List[SymbolItem] = Field(default_factory=list)
    relationships: List[InvestigationRelationship] = Field(default_factory=list)
    citations: List[Citation] = Field(default_factory=list)
    limitations: List[str] = Field(default_factory=list)


# =========================================================================
# MODULE 5: API EXPLORER
# =========================================================================

class ApiRouteItem(BaseModel):
    method: str
    path: str
    file_path: str
    start_line: int
    end_line: int
    handler: str
    controller: Optional[str] = None
    framework: str
    middleware: List[str] = Field(default_factory=list)
    parameters: List[str] = Field(default_factory=list)
    request_schema: Optional[str] = None
    response_schema: Optional[str] = None
    related_service_files: List[str] = Field(default_factory=list)
    excerpt: str
    confidence: str = "confirmed"


class ApiDiscoveryResponse(BaseModel):
    repository_id: str
    routes: List[ApiRouteItem] = Field(default_factory=list)
    total: int
    frameworks_detected: List[str] = Field(default_factory=list)
    discovery_complete: bool = True
    coverage_notes: List[str] = Field(default_factory=list)


# =========================================================================
# MODULE 6: DEPENDENCIES
# =========================================================================

class DependencyItem(BaseModel):
    name: str
    version: Optional[str] = None
    dependency_type: str  # runtime | dev | peer | optional
    manifest_file: str
    ecosystem: str
    used_in_files: List[str] = Field(default_factory=list)
    usage_count: int = 0


class InternalImportItem(BaseModel):
    source_file: str
    imported_target: str
    resolved_file: Optional[str] = None
    names: List[str] = Field(default_factory=list)
    line: int


class DependenciesResponse(BaseModel):
    repository_id: str
    manifests_found: List[str] = Field(default_factory=list)
    languages: List[str] = Field(default_factory=list)
    frameworks: List[str] = Field(default_factory=list)
    dependencies: List[DependencyItem] = Field(default_factory=list)
    internal_imports: List[InternalImportItem] = Field(default_factory=list)
    total_external: int
    total_internal_links: int


# =========================================================================
# MODULE 7: DOCUMENTATION
# =========================================================================

class DocumentationGenerateRequest(BaseModel):
    doc_type: str = Field(..., min_length=2, max_length=64)
    refresh: bool = False


class DocumentationGenerateResponse(BaseModel):
    repository_id: str
    doc_type: str
    title: str
    markdown: str
    sources: List[str] = Field(default_factory=list)
    generated_at: str
    cached: bool = False
    read_only_notice: str = (
        "Generated documentation is stored separately and never modifies repository files."
    )

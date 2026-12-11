# RepoMind

> **Understand Your Code. Talk to Your Repository.**
> AI-powered GitHub repository chat assistant with source-grounded citations, hybrid vector retrieval, and a cinematic cosmic glassmorphism interface.

---

## Overview

RepoMind allows developers to connect any public GitHub repository, watch the codebase get analyzed and indexed across a real-time 7-stage pipeline, and converse with an AI assistant grounded in the actual source code. Every answer references verified file paths and line ranges with interactive syntax-highlighted code inspection.

### Key Capabilities (Phase 1 — Strictly Read-Only)

- **1. Repository Overview:** Language distribution, detected frameworks, entry points, important modules, dependency summary, and confirmed vs inferred architecture summary.
- **2. Repository Chat:** Hybrid RRF retrieval (ChromaDB cosine vector search + SQLite FTS5 BM25) + Gemini answers with verified file/line citations and conversation history.
- **3. Code Explorer:** Interactive file tree, search, read-only syntax-highlighted source viewer with line numbers, symbol discovery (functions, classes, imports, exports), and "Ask AI about this file".
- **4. Investigate:** Controlled, bounded multi-file investigation tracing application workflows with confirmed vs inferred execution steps and source citations.
- **5. API Explorer:** Static HTTP route discovery across FastAPI, Flask, Django, Express, Next.js, Go, and Spring Boot with method filtering and handler/schema inspection.
- **6. Dependencies:** Manifest parsing (`package.json`, `requirements.txt`, `pyproject.toml`, `pom.xml`, `composer.json`, `go.mod`, `Cargo.toml`), package usage mapping, and internal module imports.
- **7. Documentation Generator:** Standalone read-only generation of 8 documentation formats with Markdown preview, copy, and download (never modifies repository files).

---

## Architecture & Project Structure

```text
repomind/
├── frontend/                     # React 18 + Vite + Tailwind CSS + Framer Motion
│   ├── src/
│   │   ├── components/
│   │   │   ├── landing/          # CosmicBackground, HeroSection, 5 Floating Cards,
│   │   │   │                     # ConnectRepoModal, HowItWorks, FeaturesSection, CTA
│   │   │   ├── repository/       # IndexingProgress, StageList, RepoHeaderCard
│   │   │   ├── chat/             # RepositorySidebar, FileTree, ChatHeader, ChatComposer,
│   │   │   │                     # ChatMessage, CitationChip, SourcePanel, CodeViewer
│   │   │   └── common/           # GlassCard, GradientText, PillButton, StatusDot
│   │   ├── pages/                # Home.jsx, Indexing.jsx, Chat.jsx
│   │   ├── services/api.js       # Axios client with normalized error handling
│   │   └── context/RepoContext   # Repository & conversation state
├── backend/                      # Python 3.9+ / FastAPI
│   ├── app/
│   │   ├── api/routes/           # repositories.py, chat.py, health.py
│   │   ├── core/                 # config.py, database.py (SQLAlchemy + WAL + FTS5)
│   │   ├── models/               # Repository, RepositoryFile, CodeChunk, Conversation, Message
│   │   ├── schemas/              # Pydantic v2 schemas
│   │   ├── services/             # github_service, file_filter_service, chunking_service,
│   │   │                         # embedding_service, vector_service, retrieval_service,
│   │   │                         # gemini_service, chat_service, repository_service
│   │   ├── workers/              # indexing_worker.py (bounded ThreadPoolExecutor)
│   │   ├── prompts/              # repository_assistant.txt (strict system prompt)
│   │   └── main.py               # FastAPI factory, CORS, lifespan startup/shutdown
│   └── tests/                    # pytest suite (70 tests covering all services & contracts)
├── data/
│   ├── chroma/                   # ChromaDB persistent vector storage
│   └── temp/                     # Ephemeral repository archive & extraction storage
├── .env.example
├── .gitignore
└── README.md
```

---

## Getting Started

### Prerequisites

- **Node.js** >= 18 (Node 20+ recommended)
- **Python** >= 3.9
- **Google Gemini API Key**

---

### 1. Backend Setup

```bash
cd backend

# Create and activate a virtual environment
python3 -m venv .venv
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Configure environment variables
cp .env.example .env
# Edit .env and supply your GEMINI_API_KEY
```

#### Run Backend Server

```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be available at:
- API Root: `http://localhost:8000/api`
- Health Check: `http://localhost:8000/api/health`
- Swagger Documentation: `http://localhost:8000/docs`

---

### 2. Frontend Setup

```bash
cd frontend

# Install dependencies
npm install

# Build or start development server
npm run dev
```

The application will be live at:
- `http://localhost:5173`

---

## Running the Test Suite

The backend includes a comprehensive pytest suite covering:
- Safe archive extraction and path-traversal prevention
- Source code chunking with original line-number preservation
- Sensitive file exclusion (`.env`, `.pem`, binary files, keys)
- ChromaDB vector isolation across distinct repositories
- SQLite FTS5 BM25 search and RRF fusion
- Citation verification and prompt-injection defense
- Error matrix handling (404, 409, 422, 429)

```bash
cd backend
source .venv/bin/activate
pytest tests/ -v
```

---

## API Specifications

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Health and version status |
| `POST` | `/api/repositories/analyze` | Enqueue public repository for ingestion |
| `GET` | `/api/repositories/{id}/status` | Poll real-time 7-stage indexing progress |
| `GET` | `/api/repositories/{id}` | Retrieve repository metadata |
| `GET` | `/api/repositories/{id}/overview` | Repository overview, languages, frameworks & architecture summary |
| `GET` | `/api/repositories/{id}/files` | Retrieve indexed files list (supports search & pagination) |
| `GET` | `/api/repositories/{id}/files/content` | Fetch line-clamped source code content |
| `GET` | `/api/repositories/{id}/files/inspect` | Inspect file source, symbols, imports, exports & chunks |
| `GET` | `/api/repositories/{id}/symbols` | Search repository symbols across files |
| `POST` | `/api/repositories/{id}/investigate` | Run controlled multi-file feature investigation |
| `GET` | `/api/repositories/{id}/api-routes` | Discover HTTP routes, handlers & schemas |
| `GET` | `/api/repositories/{id}/dependencies` | Analyze dependency manifests & internal imports |
| `POST` | `/api/repositories/{id}/documentation/generate` | Generate standalone Markdown documentation |
| `POST` | `/api/chat` | Send conversational query grounded in source chunks |
| `GET` | `/api/conversations/{id}` | Retrieve conversation metadata and message history |

---

## Design System

- **Base Colors:** Background `#070509`, Surface `#100912`, Code Background `#160A14`
- **Accents:** Pink/Magenta `#FF4D9D`, Soft Pink `#FF78B7`, Pale Pink `#FFC0D9`
- **Glassmorphism:** 3-tier frosted glass recipe with saturation boost and top-lit gradient borders
- **Typography:** Manrope (Display & UI) + JetBrains Mono (Code & Citations)
- **Icons:** Lucide React icons with consistent sizing and pink-tinted accents

---

## License

MIT © 2026 RepoMind

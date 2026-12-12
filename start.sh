#!/bin/bash
set -e

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$REPO_ROOT/backend"
FRONTEND_DIR="$REPO_ROOT/frontend"

echo "=========================================="
echo "         Starting RepoMind                "
echo "=========================================="

# Python 3.11+ is required (tomllib, modern chromadb)
if ! python3 -c 'import sys; sys.exit(sys.version_info < (3, 11))'; then
    echo "Python 3.11+ is required (found $(python3 --version 2>&1))." >&2
    exit 1
fi

# Check Python environment
if [ ! -d "$BACKEND_DIR/.venv" ]; then
    echo "Creating Python virtual environment..."
    python3 -m venv "$BACKEND_DIR/.venv"
fi

# Activate venv
source "$BACKEND_DIR/.venv/bin/activate"

# Check if uvicorn is installed
if ! command -v uvicorn &> /dev/null; then
    echo "Installing backend dependencies..."
    pip install -r "$BACKEND_DIR/requirements.txt"
fi

# Check frontend node_modules
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
    echo "Installing frontend dependencies..."
    cd "$FRONTEND_DIR" && npm install
fi

echo ""
echo "Starting Backend API on http://localhost:8000..."
cd "$BACKEND_DIR"
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload &
BACKEND_PID=$!

echo "Starting Frontend UI on http://localhost:5173..."
cd "$FRONTEND_DIR"
npm run dev &
FRONTEND_PID=$!

cleanup() {
    echo ""
    echo "Stopping RepoMind servers..."
    kill $BACKEND_PID 2>/dev/null || true
    kill $FRONTEND_PID 2>/dev/null || true
    exit 0
}

trap cleanup SIGINT SIGTERM EXIT

echo ""
echo "=========================================="
echo " RepoMind is running!"
echo " Frontend: http://localhost:5173"
echo " Backend:  http://localhost:8000"
echo " Press Ctrl+C to stop both servers."
echo "=========================================="

wait

# Stage 1: Build Frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_API_URL=""
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# Stage 2: Production Backend + Static SPA
FROM python:3.11-slim
WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    SERVE_FRONTEND=true \
    CHROMA_PERSIST_DIRECTORY=/app/data/chroma \
    TEMP_REPOSITORY_DIRECTORY=/app/data/temp

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend/ ./backend/
COPY --from=frontend-builder /app/frontend/dist ./frontend/dist

# The server runs as an unprivileged user. It starts as root only to hand /app/data to
# that user, because a host's persistent disk (e.g. Render) is mounted there root-owned.
RUN useradd --system --uid 10001 --home /app repomind \
    && mkdir -p /app/data/chroma /app/data/temp \
    && chown -R repomind /app/data

WORKDIR /app/backend
ENV DATABASE_URL=sqlite:////app/data/repomind.db
EXPOSE 8000

# Hosts like Render pass the port in $PORT.
CMD ["sh", "-c", "mkdir -p /app/data/chroma /app/data/temp && chown -R repomind:repomind /app/data && exec setpriv --reuid=repomind --regid=repomind --init-groups uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]

# personalRAG

## Overview

A starter personal RAG (retrieval-augmented generation) project with a small FastAPI backend and a React frontend.

## Tech stack

- Backend: Python 3.13, FastAPI, ChromaDB
- Frontend: React, TypeScript, Vite
- Containerization: Docker (separate Dockerfiles for backend and frontend)

## Structure

- backend/: FastAPI app and vector store setup
- frontend/: React app built with Vite

## Docker dev

Hot reload for both services using a compose override.

If Windows reserves host port 5200, set `BACKEND_HOST_PORT` to an available port such as `15200` before starting Compose. The backend still listens on port 5200 inside Docker.

```sh
docker compose --profile dev -f compose.yml -f compose.dev.yml up -d --build
```

Stop with:

```sh
docker compose --profile dev -f compose.yml -f compose.dev.yml down
```

### Makefile shortcuts

```sh
make dev
make dev-build
make dev-down
```

## Environment variables

Backend (FastAPI):

- Copy backend/.env.example to backend/.env and set keys locally
- In Docker, pass `OPENROUTER_API_KEY` and `GOOGLE_API_KEY` as runtime env vars

Frontend (Vite):

- Copy frontend/.env.example to frontend/.env.local for local dev
- For production Docker builds, pass `VITE_API_BASE_URL` as a build arg

Example:

```sh
docker build -f frontend/Dockerfile \
	--build-arg VITE_API_BASE_URL=https://api.your-domain.com \
	-t personalrag-frontend ./frontend
```

## Deployment

Production is deployed on Coolify. The `backend/` and `frontend/` services are built
separately from their Dockerfiles (`backend/Dockerfile`, `frontend/Dockerfile`) and
routed by Coolify's own proxy, so the compose files are only used for local
development.

Configure the runtime environment in Coolify: model and embedding API keys, the
Postgres and Redis connection, the frontend origin for CORS, and the admin
credentials and session secret.

Local PDFs in `backend/data` are excluded from images. Upload documents through the
admin interface after a fresh deployment; Docker stores uploaded files in a volume.

## Frontend API configuration

The frontend reads the API base URL from Vite env files:

- frontend/.env.development: uses /api (Vite proxy)
- frontend/.env.production: replace with your API domain

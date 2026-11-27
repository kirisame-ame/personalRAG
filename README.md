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

## Docker prod

Set `POSTGRES_PASSWORD` to a strong value before starting either production Compose file. An unset value prevents a new production PostgreSQL database from initializing. The development override uses its own local password. Keep the admin credentials and session secret in the runtime environment as well.

Local PDFs in `backend/data` are excluded from images. Upload documents through the admin interface after a fresh deployment; Docker stores uploaded files in the `backend-data` volume.

```sh
docker compose -f compose.yml up -d --build
```

## Frontend API configuration

The frontend reads the API base URL from Vite env files:

- frontend/.env.development: uses /api (Vite proxy)
- frontend/.env.production: replace with your API domain

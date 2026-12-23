# Local development only. Production is deployed on Coolify from the
# backend/ and frontend/ Dockerfiles, not from these compose files.
.PHONY: dev dev-build dev-down dev-down-vol

dev:
	docker compose --profile dev -f compose.yml -f compose.dev.yml up -d --build

dev-build:
	docker compose --profile dev -f compose.yml -f compose.dev.yml build --no-cache

dev-down:
	docker compose --profile dev -f compose.yml -f compose.dev.yml down

dev-down-vol:
	docker compose --profile dev -f compose.yml -f compose.dev.yml down -v

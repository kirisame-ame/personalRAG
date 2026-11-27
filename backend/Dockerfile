FROM python:3.13-slim-bookworm AS builder

ENV VIRTUAL_ENV=/opt/venv
ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /app
RUN pip install --no-cache-dir uv==0.12.23 && uv venv /opt/venv
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --active --no-dev --no-install-project

FROM python:3.13-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV VIRTUAL_ENV=/opt/venv
ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /app
RUN useradd --uid 10001 --create-home app \
    && mkdir -p /app/data /app/chroma_langchain_db \
    && chown -R app:app /app
COPY --from=builder /opt/venv /opt/venv
COPY --chown=app:app . .

USER app
EXPOSE 5200
CMD ["fastapi", "run", "main.py", "--port", "5200", "--host", "0.0.0.0"]

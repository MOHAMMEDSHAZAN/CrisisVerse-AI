FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && \
    apt-get install -y --no-install-recommends curl && \
    rm -rf /var/lib/apt/lists/* && \
    groupadd --gid 1001 crisisverse && \
    useradd --uid 1001 --gid 1001 --shell /bin/false --create-home crisisverse

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY --chown=1001:1001 app/ ./app/

USER 1001:1001
EXPOSE 8090

HEALTHCHECK --interval=10s --timeout=3s --start-period=15s --retries=5 \
  CMD curl -fsS http://localhost:8090/api/v1/health || exit 1

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8090"]

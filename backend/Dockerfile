# Stage 1 compiles the Rust module (backend/native); only the finished wheel reaches the app image
# Dokploy service "backend": Build Type = Dockerfile, Base Directory = /backend, Dockerfile = Dockerfile
# Official python image (Docker Hub), no nixpkgs download. Data stays in /app/data and /app/uploads (mount volumes there).
FROM rust:1-slim-bookworm AS native
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-venv && python3 -m venv /maturin \
    && /maturin/bin/pip install --no-cache-dir "maturin>=1.7,<2"
COPY native /src
RUN cd /src && /maturin/bin/maturin build --release --locked -i python3 --out /wheels

FROM python:3.12-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_DISABLE_PIP_VERSION_CHECK=1
COPY requirements.txt .
RUN pip install --no-cache-dir --prefer-binary -r requirements.txt
COPY --from=native /wheels /wheels
RUN pip install --no-cache-dir /wheels/*.whl && rm -rf /wheels
COPY . .
RUN rm -rf native
EXPOSE 8000
CMD ["sh", "-c", "uvicorn Main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips='*'"]

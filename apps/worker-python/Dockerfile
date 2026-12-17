FROM python:3.12-slim-bookworm@sha256:44cf1793efa7c7a476bb0f2cff81443f4a072c90c1cb127e2924933daa3e8c64 AS base

FROM base AS build
WORKDIR /worker
COPY pyproject.toml uv.lock ./
COPY src/ src/
RUN --mount=type=secret,id=ca_bundle \
    if [ -s /run/secrets/ca_bundle ]; then export PIP_CERT=/run/secrets/ca_bundle SSL_CERT_FILE=/run/secrets/ca_bundle; fi \
    && python -m pip install --no-cache-dir --disable-pip-version-check uv==0.13.9 \
    && uv sync --locked --no-dev --no-editable --no-cache --no-python-downloads

FROM base
WORKDIR /worker
COPY --from=build /worker/.venv /worker/.venv
USER 10001:10001
ENTRYPOINT ["/worker/.venv/bin/python", "-I", "-B", "-m", "risetku_worker"]

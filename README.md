# Yesterday Studio / Yesterday Web

An interactive quantum circuit editor and example of integrating
[Yesterday](https://github.com/yesterday-quantum/yesterday), using its published
Maven artifact `io.github.yesterday-quantum:yesterday:1.0.0`.

## Start with containers

From the repository root in WSL with Docker:

```bash
docker compose up -d --build
```

Open <http://localhost:8088>. Only the web service is published on the host;
Nginx serves the frontend and forwards requests under `/api/` to Ktor.

```bash
docker compose ps
docker compose logs -f
docker compose down
```

On AlmaLinux with Podman and podman-compose, the same Compose file works in
the same way (use the same provider consistently):

```bash
podman-compose up -d --build
podman-compose ps
podman-compose logs -f
podman-compose down
```

The containers build and test the project from source. Java, Maven, Kotlin, Node.js
and Nginx do not need to be installed on the host. A working container runtime,
Compose provider and access to the package and image registries are required.

### Settings

Defaults work without an environment file. To override them:

```bash
cp .env.example .env
```

- `WEB_PORT`: host port (8088).
- `WEB_BIND`: host address (127.0.0.1). On a trusted LAN set 0.0.0.0 if
  direct access from another machine is desired, subject to the host firewall.
  For public deployment prefer a TLS reverse proxy and keep localhost binding.
- `MAX_QUBITS`: service/register limit (12); also used to build the UI.
- `MAX_OPERATIONS`, `MAX_SHOTS`, `MAX_CONCURRENT_SIMULATIONS`: service limits.
- `JAVA_MAX_HEAP`: JVM maximum heap (512m).
- `ANDROID_APK_URL`: optional URL of a published APK; blank hides the link.

After changes, run the same `up -d --build` command. If the backend is recreated
independently, restart the web service to refresh Nginx's upstream DNS.

This is a demo, not a hardened public service. Before public Internet exposure,
review request limits, CPU/memory constraints, TLS and abuse/rate limiting.

### Smoke test

With the stack running (requires Python 3 on the test machine only):

```bash
python3 scripts/smoke-test.py
```

For another URL: `python3 scripts/smoke-test.py http://localhost:8088`.

## Structure

```text
backend/      Kotlin/JVM, Ktor, Maven, Yesterday 1.0.0
frontend/     React, TypeScript, Vite, SVG, ECharts
compose.yaml  Docker/Podman service definitions
scripts/      End-to-end smoke check
```

- [Backend API and standalone development](backend/README.md)
- [Frontend development and usage](frontend/README.md)

The editor supports the gate catalog, editable operations, example circuits,
exact probabilities/amplitudes, and independently sampled measurements.
No database is required. The API is stateless.

The Android application will live in
[yesterday-mobile](https://github.com/yesterday-quantum/yesterday-mobile).
It is not included in this repository yet. The reusable UI and
`QuantumSimulator` abstraction are in the frontend.

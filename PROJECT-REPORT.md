# Campus Event Hub — MCA DevOps Practical Report

**Assignment:** Implement an End-to-End DevOps Mini Project Integrating CI/CD, Kubernetes and Monitoring  
**Student:** ____________________  **Roll No.:** __________  **Class/Semester:** __________  
**Institution:** ______________________________  **Date:** ____________________

## Aim
To develop a simple college event management application and demonstrate automated testing, Docker packaging, Kubernetes deployment, persistent data, health checking, scaling and monitoring.

## Introduction
Campus Event Hub is a responsive web app where students can find upcoming college events, see details and register for seats. Organizers can add, edit and delete events and review registrations. A PostgreSQL database stores event and sign-up data across application restarts. Docker packages the app; GitHub Actions validates and builds it; Kubernetes runs two app replicas; Prometheus and Grafana monitor the service.

## Problem statement
Students may miss campus activities when event information is scattered. Organizers may have difficulty tracking attendance and capacity. A central event calendar with persistent registrations makes the process clear. A DevOps pipeline makes the app repeatable to test and deploy, while health probes and metrics help detect service issues.

## Objectives

- Show the total event count, upcoming events and registration count.
- Search/filter event cards by category and register using a student name and email.
- Prevent duplicate sign-ups and registrations above event capacity.
- Provide an organizer demo page for event create, update and delete, plus a registration list.
- Store data in PostgreSQL.
- Containerize the app and database; run two app replicas in Kubernetes.
- Use ConfigMap, Secret, health probes, resource requests/limits and HPA.
- Run CI tests/builds, publish container images, and expose Prometheus metrics for Grafana.

## Technologies and requirements

- MacBook Air M4 / ARM64, macOS, Docker Desktop, Node.js 22+, npm, Git, kubectl, kind and Helm.
- HTML, CSS and browser JavaScript; Node.js and Express; PostgreSQL and `pg`; `@prometheus-io/client`; Docker/Compose; GitHub Actions/GHCR; Kubernetes; Prometheus/Grafana.
- Tests use Node's built-in test runner, `supertest` and `pg-mem`, so test execution does not need an external PostgreSQL service.

## Architecture

```text
Student / organizer browser
             │
             ▼
Express app: static pages + event/registration REST API + /metrics
             │
       PostgreSQL database
        persistent storage

Docker Compose: app + PostgreSQL (+ Prometheus + Grafana)

Kubernetes: 2 app replicas → ClusterIP Service → PostgreSQL StatefulSet + PVC
            ConfigMap + Secret, probes, resources, CPU HPA

GitHub PR/push → install → syntax/tests → multi-arch Docker build
main/tag push → GHCR publish → optional manually triggered remote rollout

Prometheus scrapes application metrics → Grafana dashboard and alert rules
```

The two app replicas share PostgreSQL, so registrations do not diverge between pods. The included hostPath PV is only for a local single-node kind demonstration; a different cluster needs its own supported StorageClass. There is no authentication in this classroom demo.

## Implementation

### Frontend and backend

The browser UI includes overview, event browsing, student registration lookup, event admin and registration management. Express serves the static frontend and REST endpoints for event listing/search, CRUD, registration, summary, health/readiness and metrics. Input is validated, SQL uses parameterized values, registration updates run in a transaction, duplicate emails per event are rejected, and capacity is checked while locking the event row.

### Database

PostgreSQL stores `events`, `registrations` and seed metadata. The app creates schema and sample campus events on first startup only. Compose uses a named database volume. Kubernetes uses a one-replica StatefulSet and a PVC; the two stateless app pods connect to its service. The data survives app restarts and database container restarts while the volume remains.

### Docker implementation

The multi-stage Dockerfile installs production dependencies, copies only app files, runs as an unprivileged Node user, exposes port 3000 and checks `/healthz`. Compose starts PostgreSQL and waits for readiness before the app starts. The monitoring Compose file adds Prometheus and provisioned Grafana. Apple Silicon builds use ARM64; CI publishes AMD64 and ARM64 images.

### Kubernetes implementation

Manifests create the namespace, local-kind storage, PostgreSQL StatefulSet and service, app Deployment with two replicas, app ClusterIP Service, ConfigMap, demonstration Secret, ServiceMonitor and HPA. App pods have database readiness checks, process liveness checks, resource requests/limits and a rolling update strategy. HPA targets CPU utilization and requires metrics-server.

### CI/CD workflow

GitHub Actions runs on pull requests and pushes. It installs via `npm ci`, checks JavaScript syntax, runs two automated test cases and builds images. Pushes to main and version tags publish multi-architecture images to GHCR using `GITHUB_TOKEN`. An optional manual deploy job uses repository variable `DEPLOY_ENABLED` and secret `KUBE_CONFIG_B64`. A hosted runner cannot access a MacBook's local kind cluster; optional workflow deployment therefore requires a reachable remote Kubernetes API and an appropriate storage class/image-pull configuration.

### Monitoring

The Express metrics endpoint uses Prometheus client metrics: HTTP request counters by method/route/status, request duration histogram, process uptime, process memory, Node.js heap/GC and default process metrics. Prometheus scrapes `/metrics` and evaluates target-down, 5xx-rate and p95-latency alert rules. Grafana provisions a Prometheus datasource with UID `prometheus` and a dashboard for request rate, latency, errors, uptime and memory. These are measured metrics; the seeded events are sample application content, not monitoring values.

## Testing and demonstration

1. Run `npm ci`, `npm run check`, and `npm test`.
2. Run local Compose DB and app; browse the app and verify `/healthz`, `/readyz`, `/api/events` and `/metrics`.
3. Register one student, try the same email again, and confirm duplicate protection. Use the My Registrations page to look up the saved record.
4. Use the demo admin page to create, edit and delete an event; refresh and verify persistence.
5. Build the Docker image and verify ARM64 architecture/container health.
6. Create kind, deploy the PostgreSQL StatefulSet and two app pods, and port-forward the Service.
7. Scale app replicas, delete a pod and observe Kubernetes recreate it; perform a rollout and undo.
8. Install monitoring, inspect Prometheus target and query metrics in Grafana.
9. If configured, capture successful GitHub Actions and GHCR publication. Do not claim remote deployment was tested unless it ran against a reachable cluster.

## Results
The deliverable contains the complete event application source, database initialization, automated tests, Docker/Compose setup, Kubernetes resources, GitHub workflow, Prometheus rules/config and Grafana dashboard, plus setup documentation. The automated tests validate API functionality using an in-memory PostgreSQL-compatible test database. Actual PostgreSQL, Docker, kind, Prometheus, Grafana, GHCR and GitHub Actions should be demonstrated on the student's machine/repository; these external runtime services are not assumed to have run merely because their files are included.

## Conclusion
Campus Event Hub is an understandable college project that connects useful application functionality with core DevOps practices. Event changes and registrations persist in a real database, two application replicas share that database, and the deployment can be monitored and recovered. The local kind configuration demonstrates the concepts without requiring a paid cloud service.

## Screenshot placeholders

Capture screenshots from your own run and paste them into the submission report. Use the numbered names in `SCREENSHOT-CHECKLIST.md`:

1. Dashboard and category filters (`01-dashboard.png`).
2. Event registration form and confirmation (`02-registration.png`).
3. My Registrations result and admin event CRUD/list (`03-student-admin.png`).
4. `/healthz`, `/readyz`, and `/metrics` (`04-api-metrics.png`).
5. Docker image architecture and healthy app (`05-docker.png`).
6. Two Kubernetes app pods, DB pod/PVC and Services (`06-kubernetes.png`).
7. Prometheus target/query and Grafana dashboard (`07-monitoring.png`).
8. HPA scale, pod self-healing and rollout history (`08-scaling-recovery.png`).
9. Passing GitHub Actions and GHCR tags if configured (`09-cicd.png`).

## Viva questions and answers

1. **What problem does Campus Event Hub solve?** It keeps event details and student sign-ups together in one searchable campus calendar.
2. **Why use a database?** Events and registrations remain available after the app restarts.
3. **What does Express do?** It routes HTTP requests to API handlers and serves the frontend files.
4. **What is a REST API?** A set of HTTP endpoints through which a client reads or changes application data.
5. **Why use parameterized SQL?** It safely supplies user values to SQL queries and helps prevent SQL injection.
6. **How is a duplicate registration prevented?** The API checks for an existing event/email registration, and the database enforces a unique constraint.
7. **Why does the app have two Kubernetes replicas?** Requests can be served by either pod, and a failed pod can be replaced while the Service remains stable.
8. **What is a ConfigMap?** A Kubernetes object for non-sensitive configuration separate from the image.
9. **What is a Secret?** A Kubernetes resource intended for sensitive configuration; permissions and encryption at rest still matter.
10. **What do readiness and liveness probes do?** Readiness controls traffic eligibility; liveness detects a process that should restart.
11. **What does HPA do?** It adjusts app replica count according to a metric such as average CPU utilization.
12. **What is Prometheus?** A time-series monitoring system that scrapes and stores metrics.
13. **What is Grafana?** A visualization/dashboard tool that queries metrics sources such as Prometheus.
14. **What does the request-duration histogram show?** It counts response times in buckets so percentiles like p95 can be estimated.
15. **Why does HPA require metrics-server?** Kubernetes needs resource metrics before it can calculate CPU utilization for scaling.
16. **Can GitHub Actions deploy to my local kind cluster?** A GitHub-hosted runner cannot reach a laptop's local cluster; use local `kubectl` or a separately reachable remote cluster.
17. **What is a rolling update?** Kubernetes replaces old app pods gradually with the new version while maintaining availability.
18. **Why use a PostgreSQL StatefulSet for the database?** It gives the database a stable identity and persistent volume, while app replicas remain stateless.
19. **Is this admin page secure for real college use?** No. It has no authentication and is only a local classroom demonstration.

## References

Official documentation for Node.js, Express, PostgreSQL, Docker, GitHub Actions, Kubernetes, Prometheus and Grafana. Detailed execution commands appear in `README.md`.

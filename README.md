# Campus Event Hub — College Event Management System

Campus Event Hub helps students browse campus events and register for a seat. Organizers can create, edit and remove events, and review registrations. Event and registration records live in PostgreSQL, so they persist across app and database container restarts. The app is packaged with Docker, deployed as two app replicas on Kubernetes, tested in GitHub Actions, and monitored with Prometheus and Grafana.

This is a classroom demo and has no authentication. The organizer page and email-based student lookup are open; use sample data only. Do not publish it with real student information or passwords. Seed events are real rows inserted into the local demo database on first startup, not live university events.

## Problem statement

Students often discover activities through scattered posts, and event organizers may track attendance in separate spreadsheets. A single event hub can present upcoming events, record sign-ups and show organizers a current list. A DevOps pipeline makes the same application repeatably testable, containerized, deployable and observable.

## Objectives

- Provide a welcoming responsive dashboard and event calendar.
- Let students search/filter events, view details, register once per event and retrieve registrations by their email.
- Let demo organizers create, update and delete events and review registrations.
- Persist events and registrations in PostgreSQL.
- Provide Docker, GitHub Actions, Kubernetes, Prometheus and Grafana configurations.
- Demonstrate two app replicas, health probes, HPA, rolling updates and recovery.

## Features

- Dashboard totals and featured upcoming event, driven by the database.
- Search and category filters; event date, venue, category, capacity and seats left.
- Registration validation, duplicate protection and capacity enforcement.
- My Registrations lookup using the registration email.
- Demo admin page with event CRUD and registration table.
- REST API health/readiness/status endpoints and Prometheus request, status, duration, uptime, process and Node.js metrics.
- PostgreSQL persistent database, initialized and seeded at first startup.

## Technology stack

HTML, CSS and browser JavaScript; Node.js 22 and Express 4; PostgreSQL 16 with the `pg` driver; `@prometheus-io/client`; Docker/Compose; GitHub Actions and GHCR; Kubernetes/kind/Helm; Prometheus/Grafana. Automated API tests use `pg-mem` to run a PostgreSQL-compatible in-memory database without requiring a database service during the test suite.

## Architecture

```text
Browser ──> Express app (dashboard + REST API + /metrics)
                    │
                    ├── 2 Kubernetes app replicas ──> ClusterIP Service
                    │                                  │
                    └── Docker Compose app              ▼
                                                  PostgreSQL database
                                                  StatefulSet + PVC

Prometheus scrapes /metrics ──> Grafana dashboard + alert rules

GitHub push/PR ──> npm ci → syntax checks → automated tests → image build
main/tag push ──> publish AMD64 + ARM64 image to GHCR
manual workflow + enabled remote cluster ──> optional rollout
```

The PostgreSQL StatefulSet has one replica and a persistent volume; the application has two replicas and shares the database via PostgreSQL. The included `hostPath` PV is for a single-node local kind demonstration only. For another cluster, replace it with that cluster's supported StorageClass. HPA scales the stateless app, not the single database.

## Folder structure

```text
Campus-Event-Hub/
├── public/                         Dashboard HTML, CSS, client-side JavaScript
├── src/server.js                   Express API, PostgreSQL schema/seed, Prometheus metrics
├── tests/app.test.js               API and validation tests
├── Dockerfile, .dockerignore       Multi-stage non-root app image
├── docker-compose.yml              App + PostgreSQL
├── docker-compose.monitoring.yml   App + PostgreSQL + Prometheus + Grafana
├── k8s/                            Namespace, storage, database, app, service, HPA, ServiceMonitor
├── monitoring/                     Prometheus config/rules and Grafana provisioning/dashboard
├── .github/workflows/ci-cd.yml     Validation, multi-arch publish, optional remote deploy
├── package.json + package-lock.json
├── PROJECT-REPORT.md
├── SCREENSHOT-CHECKLIST.md
└── README.md
```

## MacBook setup: install and extract

Install Docker Desktop for Apple silicon and launch it. Install Node.js, Git, kubectl, kind and Helm (Homebrew example). Run from any directory:

```sh
brew install node git kubectl kind helm
node --version
npm --version
docker version
kubectl version --client
kind version
helm version
```

Expected: Node.js 22 or newer, Docker client/server, and version output for Kubernetes tools. If Docker server is unavailable, start Docker Desktop and wait for **Engine running**. The app image uses a multi-architecture Node base image; local builds use ARM64 on MacBook Air M4.

Download `Campus-Event-Hub.zip`. From the directory containing the ZIP:

```sh
unzip Campus-Event-Hub.zip
cd Campus-Event-Hub
```

## Run locally and test

From the `Campus-Event-Hub/` project root:

```sh
npm ci
npm run check
npm test
```

Expected: dependencies install; syntax validation passes; two test cases pass. The tests use an in-memory PostgreSQL-compatible database and exercise event listing, registration, duplicate rejection, CRUD, health and metrics routes.

To run the Express app directly, first start only the database in Docker, then start Node:

```sh
docker compose up -d db
npm start
```

Expected app log: `Campus Event Hub listening on 3000 (local-demo)`. Open `http://localhost:3000`. In another terminal:

```sh
curl -i http://localhost:3000/healthz
curl -s http://localhost:3000/readyz
curl -s http://localhost:3000/api/events
curl -s http://localhost:3000/api/metrics-summary
curl -s http://localhost:3000/metrics | head
```

Health is `ok`; readiness says database `connected`; the seeded event list and registration summary are JSON; metrics output starts with Prometheus `# HELP` lines. Stop Node with Ctrl+C. If port 3000 or 5432 is busy, stop the conflicting process or adjust Compose port mappings.

## Docker implementation

From project root:

```sh
docker build -t campus-event-hub:1.0.0 .
docker image inspect campus-event-hub:1.0.0 --format '{{.Os}}/{{.Architecture}}'
docker compose up -d --build
docker compose ps
curl -s http://localhost:3000/healthz
docker compose logs app
docker compose down
```

Expected architecture on M4 is `linux/arm64`. Compose starts PostgreSQL and the app, waits for the database health check, and keeps database files in the `campus_db_data` named volume. The image runs as a non-root user and includes a `/healthz` Docker health check. To check the container state while Compose is running:

```sh
docker inspect --format '{{.State.Health.Status}}' "$(docker compose ps -q app)"
```

It may take around 15 seconds for the first health probe. Use `docker compose logs db` if PostgreSQL is not ready. `docker compose down` preserves data; `docker compose down -v` removes the database and all saved events/registrations.

To run the built app image directly with the Compose database, leave `db` running and use:

```sh
docker compose up -d db
docker run --rm --name campus-event-hub -p 3000:3000 \
  -e APP_ENV=container-demo -e PGHOST=host.docker.internal \
  -e PGDATABASE=campus_events -e PGUSER=campus \
  -e PGPASSWORD=campus-demo-password campus-event-hub:1.0.0
```

## Kubernetes deployment with kind

Run from project root. The default kind cluster is single-node so the local hostPath database volume has one owner:

```sh
kind create cluster --name campus-events --wait 120s
kubectl cluster-info --context kind-campus-events
docker build -t campus-event-hub:1.0.0 .
kind load docker-image campus-event-hub:1.0.0 --name campus-events
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/storage.yaml
kubectl apply -f k8s/configmap.yaml -f k8s/secret.yaml
kubectl apply -f k8s/database.yaml
kubectl -n campus-events rollout status statefulset/campus-db --timeout=180s
kubectl apply -f k8s/deployment.yaml -f k8s/service.yaml -f k8s/hpa.yaml
kubectl -n campus-events rollout status deployment/campus-event-hub --timeout=180s
kubectl -n campus-events get pods,svc,pvc,hpa
kubectl -n campus-events get endpoints campus-event-hub
kubectl -n campus-events port-forward service/campus-event-hub 8080:80
```

Open `http://localhost:8080`. Expect one PostgreSQL pod, two Ready app pods, a bound PVC, an app Service and two app endpoints. Stop port-forward with Ctrl+C. If PVC stays Pending, inspect `kubectl get pv,pvc -A`; the local PV must be applied and the single-node kind cluster must be active. If the app is `ImagePullBackOff`, load the image into kind and confirm `imagePullPolicy: IfNotPresent`. If DB is not ready, run `kubectl -n campus-events logs statefulset/campus-db`.

The Kubernetes Secret contains a clearly marked classroom password. Replace it before any non-demo use; Kubernetes Secret values are not automatically encrypted at rest. The admin page is intentionally unauthenticated for this local assignment and must not be exposed as a real campus service.

### Scaling, self-healing and rolling update

From any terminal:

```sh
kubectl -n campus-events get deployment,pods,endpoints
kubectl -n campus-events scale deployment/campus-event-hub --replicas=3
kubectl -n campus-events rollout status deployment/campus-event-hub
kubectl -n campus-events scale deployment/campus-event-hub --replicas=2
POD=$(kubectl -n campus-events get pods -l app=campus-event-hub -o jsonpath='{.items[0].metadata.name}')
kubectl -n campus-events delete pod "$POD"
kubectl -n campus-events get pods --watch
```

Kubernetes recreates the deleted pod and returns to two ready replicas. Stop watch with Ctrl+C. For a rolling update and rollback:

```sh
kubectl -n campus-events set env deployment/campus-event-hub APP_VERSION=1.0.1
kubectl -n campus-events rollout status deployment/campus-event-hub
kubectl -n campus-events rollout history deployment/campus-event-hub
kubectl -n campus-events rollout undo deployment/campus-event-hub
kubectl -n campus-events rollout status deployment/campus-event-hub
```

The HPA has a CPU target of 65%, minimum two and maximum five app replicas. It requires metrics-server. Check `kubectl top nodes`; if metrics are unavailable on this local kind cluster, install metrics-server and apply the kind-only self-signed kubelet TLS option:

```sh
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl patch deployment metrics-server -n kube-system --type=json -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
kubectl -n kube-system rollout status deployment/metrics-server
kubectl top nodes
kubectl -n campus-events get hpa --watch
```

The TLS option is for a disposable local cluster only. Low traffic may not reach the CPU target. Manual scaling above demonstrates replica changes regardless; explain that autoscaling responds to CPU utilization rather than a button click.

To simulate and recover from an image problem safely in the demo namespace:

```sh
kubectl -n campus-events set image deployment/campus-event-hub campus-event-hub=campus-event-hub:missing-demo-tag
kubectl -n campus-events rollout status deployment/campus-event-hub --timeout=30s
kubectl -n campus-events get pods
kubectl -n campus-events get events --sort-by=.lastTimestamp
kubectl -n campus-events rollout undo deployment/campus-event-hub
kubectl -n campus-events rollout status deployment/campus-event-hub --timeout=120s
```

The expected intermediate state is `ImagePullBackOff`; rollback restores the prior image. Inspect details with `kubectl -n campus-events describe pod <pod-name>` (replace the placeholder with a name from `get pods`).

## Prometheus and Grafana

### Local Compose monitoring

From project root:

```sh
docker compose -f docker-compose.monitoring.yml config
docker compose -f docker-compose.monitoring.yml up --build -d
docker compose -f docker-compose.monitoring.yml ps
```

Visit app `http://localhost:3000`, Prometheus `http://localhost:9090/targets`, and Grafana `http://localhost:3001`. Local demo login is `admin` / `campus-demo-password`; set `GRAFANA_PASSWORD` before startup for a different password. Dashboard: **Dashboards → Campus Event Hub → Campus Event Hub Overview**. Prometheus scrapes actual application metrics at `app:3000/metrics`. Seed event data and sign-up counts are database values; no monitor chart is fabricated.

PromQL examples:

```promql
sum(rate(campus_http_requests_total[5m]))
sum(rate(campus_http_requests_total{status=~"2.."}[5m]))
sum(rate(campus_http_requests_total{status=~"5.."}[5m]))
histogram_quantile(0.95, sum(rate(campus_http_request_duration_seconds_bucket[5m])) by (le))
campus_app_uptime_seconds
campus_process_resident_memory_bytes
campus_nodejs_heap_used_bytes
up{job="campus-event-hub"}
```

Generate actual traffic by browsing the event list and registering a sample student. In Grafana, the scrape target status and these application metrics are real. PostgreSQL itself is not instrumented, and Kubernetes pod CPU/memory are not shown unless the Kubernetes Prometheus stack is installed.

### Kubernetes monitoring (optional)

Install the Prometheus Operator stack after the app is deployed. From project root:

```sh
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm install kube-prometheus-stack prometheus-community/kube-prometheus-stack -n monitoring --create-namespace
kubectl apply -f k8s/servicemonitor.yaml
kubectl -n monitoring create configmap campus-event-hub-dashboard --from-file=campus-event-hub.json=monitoring/grafana/dashboards/campus-event-hub.json --dry-run=client -o yaml | kubectl label --local --namespace=monitoring -f - grafana_dashboard=1 -o yaml | kubectl apply -f -
kubectl -n monitoring port-forward svc/kube-prometheus-stack-prometheus 9090:9090
```

In another terminal:

```sh
kubectl -n monitoring port-forward svc/kube-prometheus-stack-grafana 3001:80
```

Access Prometheus `/targets` at port 9090 and Grafana at port 3001. Retrieve the chart-generated Grafana credentials from `helm get notes kube-prometheus-stack -n monitoring`. The ServiceMonitor requires the Prometheus Operator CRD and release selector; if unavailable, check `kubectl -n monitoring get servicemonitor` and Prometheus targets. The hostPath PV in `k8s/storage.yaml` is applied only for the local kind demo. The optional remote workflow skips it and requires that the remote cluster has a default dynamic StorageClass; configure image pulls if GHCR is private.

Cleanup monitoring stack:

```sh
helm uninstall kube-prometheus-stack -n monitoring
kubectl delete namespace monitoring
```

## GitHub Actions CI/CD

Create a GitHub repository. From project root, initialize and push (replace the example owner/repo):

```sh
git init -b main
git add .
git commit -m "Add Campus Event Hub DevOps project"
git remote add origin https://github.com/your-user/your-repo.git
git push -u origin main
```

The workflow checks out code, installs the lockfile with `npm ci`, runs syntax checks and automated tests, and builds AMD64/ARM64 images for pull requests. Pushes to `main` and `v*` tags publish version/SHA images to GHCR using `GITHUB_TOKEN`; repository Actions permissions must allow package writes.

Optional deployment is manual and requires a **reachable remote cluster**: configure repository variable `DEPLOY_ENABLED=true` and secret `KUBE_CONFIG_B64`. On macOS, copy a kubeconfig encoding with `base64 < ~/.kube/config | tr -d '\n' | pbcopy`, then paste it in GitHub Settings → Secrets and variables → Actions. GitHub-hosted runners cannot reach the MacBook's local kind cluster. A remote target needs a reachable API endpoint, suitable access scope, a compatible persistent StorageClass instead of the included kind hostPath volume, and permission to pull the GHCR image. Do not put local kubeconfig or real passwords in the repository.

## Troubleshooting

- **`npm ci` fails:** use Node 22+, confirm internet access, and retry from project root.
- **App keeps waiting for PostgreSQL:** check `docker compose ps`, `docker compose logs db`, port 5432 and `PGPASSWORD` agreement.
- **Duplicate registration:** one email can register once per event; use another sample email for a separate test.
- **Registration says event full:** increase event capacity in the admin demo or choose another event.
- **PVC Pending:** apply `k8s/storage.yaml` first; it is a static hostPath PV for the single-node kind cluster. Inspect PV/PVC binding with `kubectl get pv,pvc -A`.
- **HPA shows unknown:** install metrics-server and wait for CPU metrics; actual CPU load may be too low to scale automatically.
- **Prometheus target down:** check `docker compose logs app prometheus`, app readiness and `monitoring/prometheus.yml` target name.
- **Grafana dashboard missing:** check provisioning mounts and dashboard JSON; in Kubernetes ensure ConfigMap label `grafana_dashboard=1`.
- **Port already allocated:** stop the process using port 3000, 3001, 5432 or 9090, or change the published host port.

## Cleanup

Stop app/monitor stack and remove local data only if you intend to reset the database:

```sh
docker compose down
docker compose -f docker-compose.monitoring.yml down
# Optional database reset; removes saved demo events and registrations:
docker compose down -v
docker compose -f docker-compose.monitoring.yml down -v
```

Remove local Kubernetes resources:

```sh
kubectl delete namespace campus-events --ignore-not-found
kind delete cluster --name campus-events
```

Deleting the kind cluster removes its local hostPath storage. To see project screenshots checklist and report, open `SCREENSHOT-CHECKLIST.md` and `PROJECT-REPORT.md`.

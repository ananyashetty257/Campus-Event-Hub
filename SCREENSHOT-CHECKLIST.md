# Campus Event Hub practical screenshot checklist

Capture these from your real MacBook run. Leave demo/event sample labels visible and do not edit screenshots to imply tests or services ran when they did not.

- [ ] `01-dashboard.png` — overview, event total, next-30-day count, registration count and categories.
- [ ] `02-registration.png` — event detail, registration form and success confirmation.
- [ ] `03-student-admin.png` — My Registrations lookup; event create/edit/delete; admin registration list.
- [ ] `04-api-metrics.png` — `/healthz`, `/readyz`, and `/metrics` response.
- [ ] `05-docker.png` — `linux/arm64` image and healthy container.
- [ ] `06-kubernetes.png` — two app pods, PostgreSQL pod/PVC, Service and endpoints.
- [ ] `07-monitoring.png` — Prometheus target UP and query; Grafana Campus Event Hub dashboard.
- [ ] `08-scaling-recovery.png` — HPA/manual scaling, pod recreation and rollout history.
- [ ] `09-cicd.png` — passing GitHub Actions run and GHCR multi-architecture tags, if configured.

Note the environment shown in each image: local, Docker Compose, kind, Prometheus/Grafana or GitHub. Never expose real passwords or personal student data in submitted screenshots.

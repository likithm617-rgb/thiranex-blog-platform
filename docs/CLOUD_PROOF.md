# Cloud & DevOps Proof (Zero-Billing Mode)

This repository demonstrates cloud readiness without leaving billable AWS compute or storage running:

- **Static IaC Verification:** GitHub Actions runs `terraform fmt -check`, `terraform init -backend=false`, and `terraform validate` on PRs and manual dispatches—no cloud credentials or live spend required.
- **Registry Artifacts (GHCR):** Manual `workflow_dispatch` builds and publishes backend and Nginx-fronted SPA images so reviewers can run the full stack locally via `docker compose`.
- **Security & Secret Hygiene:** `.env` files are gitignored; `.env.example` documents required config; MongoDB Atlas credentials are rotated outside Git.
- **FinOps / Teardown Discipline:** `infra/terraform` is intentionally kept as an apply-on-demand blueprint (restricted SSH CIDR, explicit outputs, immediate `terraform destroy` after any short demo).

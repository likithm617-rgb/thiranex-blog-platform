# Thiranex Blog Platform (MERN)

Full-stack MERN blog with JWT cookie auth, Vite `/api` proxy, post/comment CRUD, search/tag filtering, author profile view, Docker Compose, GitHub Actions CI, and Terraform AWS starter assets.

## Local Dev
- Backend: `cd backend && npm run dev` (`http://127.0.0.1:5000`)
- Frontend: `cd frontend && npm run dev` (`http://localhost:5173`)

## Docker Compose
`docker compose up --build`

## AWS / Terraform
1. Rotate MongoDB Atlas credentials and set `backend/.env`.
2. `cd infra/terraform && terraform init && terraform apply -var="ssh_cidr=<your-ip>/32" -var="ami_id=<al2023-ami>"`
## Live Demo & Reviewer Links
- Repository: https://github.com/likithm617-rgb/thiranex-blog-platform
- GitHub Actions: https://github.com/likithm617-rgb/thiranex-blog-platform/actions
- Frontend (Vercel): https://YOUR-FRONTEND.vercel.app
- Backend API (Render): https://YOUR-BACKEND.onrender.com

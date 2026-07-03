# Deployment Guide

## Local Development

### 1. Backend
```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev
```

---

## Docker (Recommended for Production)

```bash
# Build and start all services
docker-compose up --build -d

# View logs
docker-compose logs -f

# Stop
docker-compose down
```

---

## Production Checklist

### Security
- [ ] Change `SECRET_KEY` to a random 64-char string
- [ ] Change `ADMIN_EMAIL` and `ADMIN_PASSWORD`
- [ ] Set `FRONTEND_URL` to your actual domain
- [ ] Configure real SMTP credentials for email
- [ ] Use PostgreSQL instead of SQLite for production
- [ ] Enable HTTPS via reverse proxy (Nginx/Caddy)

### Environment Variables (backend/.env)
```env
SECRET_KEY=<generate with: python -c "import secrets; print(secrets.token_hex(32))">
DATABASE_URL=postgresql://user:pass@localhost/dbname
MAIL_USERNAME=your@gmail.com
MAIL_PASSWORD=your-app-password
MAIL_FROM=your@gmail.com
FRONTEND_URL=https://yourdomain.com
ADMIN_EMAIL=admin@yourdomain.com
ADMIN_PASSWORD=<strong-password>
```

### PostgreSQL Setup
```bash
pip install psycopg2-binary
# Update DATABASE_URL in .env
```

### Nginx Reverse Proxy (example)
```nginx
server {
    listen 443 ssl;
    server_name yourdomain.com;

    location /api {
        proxy_pass http://localhost:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location / {
        proxy_pass http://localhost:80;
    }
}
```

---

## AWS Deployment

### EC2 + Docker
```bash
# On EC2 instance
sudo apt update && sudo apt install -y docker.io docker-compose
git clone <your-repo>
cd ai-data-analyzer
# Edit backend/.env with production values
docker-compose up --build -d
```

### Environment-specific .env for frontend
```bash
# frontend/.env.production
VITE_API_URL=https://api.yourdomain.com/api/v1
```

```bash
npm run build
# Deploy dist/ to S3 or serve via Nginx
```

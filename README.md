# AI-Powered Data Analysis Web Application

A production-ready full-stack web application for AI-powered data analysis with machine learning, interactive charts, and automated report generation.

## Features

- **JWT Authentication** — Register, login, email verification, forgot/reset password
- **Dataset Management** — Upload CSV, Excel, JSON files with auto-cleaning & preprocessing
- **Exploratory Data Analysis** — Descriptive stats, distributions, correlations, value counts
- **Machine Learning** — Classification, Regression, Clustering with multiple algorithms
- **AI Insights** — Automatically generated natural-language insights from data
- **Interactive Charts** — Recharts-powered visualizations (histograms, scatter, heatmaps, pie)
- **Report Generation** — Download PDF, Excel, CSV reports
- **User Dashboard** — Stats, recent activity, quick actions
- **Profile Management** — Avatar upload, bio, password change
- **Admin Panel** — User management, system stats, activity monitoring
- **Search & Filtering** — Across datasets, analyses, and users
- **Dark / Light Mode** — Persisted theme preference
- **Responsive UI** — Mobile-first Tailwind CSS design
- **Swagger Docs** — Auto-generated at `/docs`
- **Docker Support** — Full docker-compose deployment

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, Vite, Tailwind CSS, Recharts, Zustand, React Router |
| Backend | Python FastAPI, SQLAlchemy, SQLite |
| Auth | JWT (access + refresh tokens), bcrypt |
| ML | scikit-learn (Random Forest, Logistic Regression, KMeans, DBSCAN) |
| Reports | ReportLab (PDF), openpyxl (Excel), pandas (CSV) |
| Email | fastapi-mail (SMTP) |
| Deploy | Docker, docker-compose, Nginx |

## Project Structure

```
ai-data-analyzer/
├── backend/
│   ├── app/
│   │   ├── api/          # Route handlers
│   │   ├── core/         # Config, DB, security, email, deps
│   │   ├── models/       # SQLAlchemy models
│   │   ├── schemas/      # Pydantic schemas
│   │   ├── services/     # Data processing, ML, reports
│   │   └── main.py       # FastAPI app entry point
│   ├── uploads/          # Uploaded dataset files
│   ├── reports/          # Generated report files
│   ├── requirements.txt
│   ├── .env
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/          # Axios client & API calls
│   │   ├── components/   # UI components, charts, layout
│   │   ├── pages/        # Auth, Dashboard, Datasets, Analyses, Reports, Profile, Admin
│   │   └── store/        # Zustand state (auth, theme)
│   ├── .env
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```

## Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- (Optional) Docker & docker-compose

---

### Backend Setup

```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt

# Copy and configure environment
cp .env .env.local   # edit as needed

uvicorn app.main:app --reload --port 8000
```

API docs available at: http://localhost:8000/docs

---

### Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

App available at: http://localhost:5173

---

### Docker Deployment

```bash
# From project root
docker-compose up --build -d
```

- Frontend: http://localhost
- Backend API: http://localhost:8000
- Swagger UI: http://localhost:8000/docs

---

## Default Admin Credentials

```
Email:    admin@example.com
Password: Admin@123456
```

> **Change these immediately in production via the `.env` file.**

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `SECRET_KEY` | JWT signing key (min 32 chars) | change-me |
| `DATABASE_URL` | SQLAlchemy DB URL | sqlite:///./data_analyzer.db |
| `MAIL_USERNAME` | SMTP username | — |
| `MAIL_PASSWORD` | SMTP password / app password | — |
| `MAIL_FROM` | Sender email address | — |
| `MAIL_SERVER` | SMTP server | smtp.gmail.com |
| `FRONTEND_URL` | Frontend base URL for email links | http://localhost:5173 |
| `ADMIN_EMAIL` | Seeded admin email | admin@example.com |
| `ADMIN_PASSWORD` | Seeded admin password | Admin@123456 |

### Frontend (`frontend/.env`)

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API base URL | http://localhost:8000/api/v1 |

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/v1/auth/register` | Register new user |
| POST | `/api/v1/auth/login` | Login, get tokens |
| POST | `/api/v1/auth/refresh` | Refresh access token |
| POST | `/api/v1/auth/verify-email` | Verify email token |
| POST | `/api/v1/auth/forgot-password` | Send reset email |
| POST | `/api/v1/auth/reset-password` | Reset password |
| POST | `/api/v1/auth/change-password` | Change password |
| GET | `/api/v1/users/me` | Get current user |
| PUT | `/api/v1/users/me` | Update profile |
| POST | `/api/v1/users/me/avatar` | Upload avatar |
| GET | `/api/v1/users/me/stats` | Get user stats |
| POST | `/api/v1/datasets/upload` | Upload dataset |
| GET | `/api/v1/datasets` | List datasets |
| GET | `/api/v1/datasets/{id}/preview` | Preview data |
| POST | `/api/v1/analyses` | Create analysis |
| GET | `/api/v1/analyses/{id}` | Get analysis results |
| POST | `/api/v1/reports/{id}/generate` | Generate report |
| GET | `/api/v1/reports/{id}/download` | Download report |
| GET | `/api/v1/admin/stats` | Admin system stats |

Full interactive docs: http://localhost:8000/docs

---

## ML Algorithms Supported

### Classification
- Random Forest (default)
- Logistic Regression
- Gradient Boosting

### Regression
- Random Forest Regressor (default)
- Linear Regression
- Ridge Regression

### Clustering
- K-Means (default)
- DBSCAN

---

## Security Notes

- Passwords hashed with bcrypt
- JWT access tokens expire in 30 minutes
- Refresh tokens expire in 7 days
- File uploads validated by extension and size (max 50MB)
- CORS restricted to configured frontend URL
- Admin routes protected by role-based access control

---

## License

MIT

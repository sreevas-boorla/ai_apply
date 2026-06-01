# AutoApply AI 🚀
> The ultimate AI-powered Job Application Automation Platform that finds, optimizes, and auto-applies to jobs for you while you sleep.

AutoApply AI is an end-to-end platform engineered to streamline the job application lifecycle. By combining web-scraping job aggregators, LLM-powered resume tailoring, cover letter generators, browser automation workflows, and a sleek React control board, AutoApply AI takes the manual labor out of job hunting.

---

## 🌟 Key Features

### 🔍 Smart Aggregation & Scraping
- Multi-source scraper (Greenhouse, Lever, LinkedIn, etc.) syncing matching job postings hourly.
- Keyword and semantic embeddings scoring to rank postings by similarity to your skills.

### 📄 Resume & Cover Letter Tailoring
- OpenAI-powered parsing and optimization that highlights matching experience keywords.
- Automatic custom cover letter generation aligned with target job specifications.

### 🤖 Autopilot Application Submitter
- Headless browser automation (Playwright) that autofills complex application fields.
- Captures successful application screenshots and populates progress logs.

### 🎙️ AI Interview Preparation
- Live simulated mock interviews with tailored Technical, Behavioral, or Mixed session configurations.
- Native speech-to-text response recording (HTML5 Web Speech API) providing grading and ideal answers.

### 🛡️ Secure Admin Control Panel
- Global dashboard monitoring API quotas, worker tasks, and job scraper error logs.
- Searchable user management table enabling administrators to ban accounts or update billing plans.

### 🔒 Enterprise-Grade Security
- Security Headers (HSTS, CSP, XSS Filters) and sliding-window rate limiting using Redis pipelines.
- Multi-tier JWT token authentication with immediate suspension validation.

---

## 🛠️ Tech Stack

| Category | Technology | Description |
|---|---|---|
| **Backend** | [FastAPI](https://fastapi.tiangolo.com/) | High-performance Python Web framework for API construction. |
| **Frontend** | [React](https://react.dev/) + [Vite](https://vite.dev/) | Speed-optimized SPA dashboard styled with custom Vanilla CSS. |
| **Database** | [PostgreSQL](https://www.postgresql.org/) + [SQLAlchemy](https://www.sqlalchemy.org/) | Relational database storage with ORM bindings and Alembic. |
| **Cache/Queue** | [Redis](https://redis.io/) | Fast cache storage and sliding window rate limiting. |
| **Automation** | [Playwright](https://playwright.dev/) | Async headless web automation for browser tasks. |
| **AI Engine** | [OpenAI API](https://openai.com/) | GPT-4o integration for tailoring, cover letters, and grading. |
| **DevOps** | [Docker](https://www.docker.com/) + Compose | Production-ready multi-container architecture setups. |

---

## 📁 Repository Directory Structure

```
autoapply-ai/
├── .github/
│   └── workflows/
│       └── test.yml                 # CI/CD Automated Test Pipeline
├── backend/
│   ├── app/
│   │   ├── middleware/
│   │   │   ├── errors.py            # Global JSON exception intercepts
│   │   │   ├── logger.py            # HTTP request duration audits
│   │   │   ├── rate_limit.py        # Redis & In-Memory Rate Limiter
│   │   │   └── security.py          # Secure HTTP Headers & XSS filters
│   │   ├── models/
│   │   │   ├── __init__.py          # Exposed DB Model bindings
│   │   │   └── models.py            # SQLAlchemy database tables mapping
│   │   ├── routers/
│   │   │   ├── admin.py             # Administrator CRUD & Health routes
│   │   │   ├── auth.py              # JWT Signups & Login endpoints
│   │   │   ├── resumes.py           # Secure resume uploads (5MB Limit)
│   │   │   ├── applications.py      # Autopilot dispatch routes
│   │   │   └── interviews.py        # Interview prep & evaluation routes
│   │   ├── services/
│   │   │   ├── ai_service.py        # OpenAI GPT prompt formulations
│   │   │   ├── automation_service.py# Headless Playwright browser script
│   │   │   ├── email_service.py     # Background email handlers
│   │   │   └── job_aggregator.py    # Background cron scheduler loop
│   │   ├── utils/
│   │   │   ├── auth.py              # Password hashing & JWT middleware
│   │   │   └── cache.py             # Redis caching decorator utils
│   │   ├── config.py                # Environment configurations parser
│   │   ├── database.py              # Database engines initialization
│   │   └── main.py                  # App entry point with startup events
│   ├── tests/                       # Pytest unit and integration files
│   ├── requirements.txt             # Python pip libraries list
│   └── run_tests.py                 # Custom local test runner script
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   └── Layout.jsx           # Global shell layout with conditional admin links
│   │   ├── contexts/
│   │   │   └── AuthContext.jsx      # Global React auth state context manager
│   │   ├── pages/
│   │   │   ├── AdminPage.jsx        # Admin monitoring metrics and logs
│   │   │   ├── Dashboard.jsx        # Applications KPI trackers
│   │   │   ├── InterviewPrepPage.jsx# Voice-enabled mock interview interface
│   │   │   ├── LoginPage.jsx        # Credentials form input panel
│   │   │   └── ResumesPage.jsx      # Tailor uploads & edit panel
│   │   ├── services/
│   │   │   └── api.js               # Centralized Axios base configurations
│   │   ├── App.jsx                  # Main route mapping index
│   │   └── main.jsx                 # Vite application target node
│   ├── package.json                 # Javascript dependencies and scripts
│   └── playwright.config.js         # End-to-End integration runner parameters
└── docker-compose.yml               # Container configurations parser
```

---

## ⚙️ Installation & Development Setup

### Backend (Python FastAPI)

1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create and activate a virtual environment:
   ```bash
   python -m venv venv
   source venv/Scripts/activate # On Windows: venv\Scripts\activate
   ```
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Run the development server:
   ```bash
   uvicorn app.main:app --reload
   ```

### Frontend (React + Vite)

1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the Vite development server:
   ```bash
   npm run dev
   ```

---

## 🗄️ Environment Variables

Create a `.env` file inside the `backend` directory:

```ini
# Core Configuration
SECRET_KEY=your-jwt-signing-secret-key-32-chars-long
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60

# Database Settings
DATABASE_URL=postgresql://postgres:postgrespassword@localhost:5432/autoapply_db

# Cache/Limiter Configurations
REDIS_URL=redis://localhost:6379/0

# Integrations
OPENAI_API_KEY=sk-proj-yourOpenAiApiKeyHere

# SMTP Notification Settings
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=alerts@autoapply.ai
SMTP_PASSWORD=your-secure-email-smtp-password
```

---

## 🚀 Running with Docker Compose

For a full local orchestration of FastAPI, React, PostgreSQL, and Redis:

```bash
docker-compose up --build
```
- Frontend will serve on `http://localhost:3000`
- Backend API will serve on `http://localhost:8000`
- Database runs on port `5432` and Redis on `6379`.

---

## 🧪 Running Tests

Ensure all components and endpoints validate securely:

### Backend Unit Tests
```bash
cd backend
python run_tests.py
```

### Frontend E2E Integration (Playwright)
```bash
cd frontend
npx playwright test
```

---

## 📖 API Documentation

FastAPI automatically generates interactive documentation accessible at:
- **Swagger UI**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **ReDoc**: [http://localhost:8000/redoc](http://localhost:8000/redoc)

### Authentication Endpoints
- `POST /api/auth/register` - Create a new user profile.
- `POST /api/auth/login` - Authenticate credentials and retrieve tokens.
- `GET /api/auth/me` - Fetch authenticated user details.

### Resume & Tailoring Endpoints
- `POST /api/resumes/upload` - Securely upload new resume document files (max 5MB).
- `POST /api/resumes/optimize` - Tailor resume raw texts to specific job postings.

### Admin Controls
- `GET /api/admin/stats` - Fetch overall API call volume and system health metrics.
- `POST /api/admin/users/{user_id}/status` - Deactivate/Activate target accounts.

---

## 🔮 Future Improvements

- **Browser Extension Integration**: Support one-click parsing directly inside Chrome or Firefox.
- **Enhanced Scraper Drivers**: Integrate cloud proxy rotators to dodge CAPTCHAs on LinkedIn and Indeed.
- **Deep-Learning Similarity Models**: Deploy local sentence transformer models for skill relevance matches, reducing OpenAI API dependencies.

---

## 🤝 Contributing

Contributions are highly welcome! Please submit a pull request or open an issue containing bug reports, suggestions, or optimization submissions.

1. Fork this Repository.
2. Create your Feature Branch (`git checkout -b feature/CoolNewFeature`).
3. Commit your changes (`git commit -m 'Add some CoolNewFeature'`).
4. Push to the Branch (`git push origin feature/CoolNewFeature`).
5. Open a Pull Request.

---

## 📄 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.

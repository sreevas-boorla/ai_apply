# AutoApply AI — Backend Service

Modular and robust backend for AutoApply AI, built with FastAPI, PostgreSQL, JWT Authentication, SQLAlchemy ORM, and integrated with OpenAI.

## Backend Architecture & Directory Layout

The project follows a clean, modular structure:

```text
backend/
├── app/
│   ├── middleware/        # Custom FastAPI middlewares (Logging, Errors)
│   ├── models/            # SQLAlchemy database models
│   ├── routers/           # API routes (Auth, Jobs, Resumes, Applications, AI)
│   ├── schemas/           # Pydantic schemas for request/response validation
│   ├── services/          # Business logic & integrations (OpenAI, Job aggregations)
│   ├── utils/             # Helper utilities (Auth, password hashing)
│   ├── config.py          # Environment settings & config
│   ├── database.py        # SQLAlchemy database connection pool
│   └── main.py            # FastAPI main application entrypoint
├── uploads/               # Raw resume uploads folder
├── Dockerfile             # Container image configuration
├── docker-compose.yml     # Multi-container orchestration (FastAPI + PostgreSQL)
├── requirements.txt       # Python dependencies
├── .env.example           # Environment template file
└── README.md              # Setup and deployment documentation
```

---

## Getting Started

### Prerequisites

- Python 3.10+
- PostgreSQL (or run via Docker)
- Docker & Docker Compose (optional but recommended)

### Method 1: Running locally with Virtual Environment

1. **Clone and navigate to the backend directory:**
   ```bash
   cd autoapply-ai/backend
   ```

2. **Create and activate a virtual environment:**
   ```bash
   python -m venv venv
   # On Windows:
   .\venv\Scripts\activate
   # On Unix or MacOS:
   source venv/bin/activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up your environment variables:**
   Copy the example environment file and adjust values:
   ```bash
   copy .env.example .env   # Windows Cmd
   # or
   cp .env.example .env     # bash / powershell
   ```

5. **Start PostgreSQL database** locally and ensure the credentials match the `DATABASE_URL` configured in your `.env`.
   *Note: If no PostgreSQL connection is found, the system will fallback to local SQLite database `sqlite:///./autoapply.db`.*

6. **Start the FastAPI application:**
   ```bash
   python -m uvicorn app.main:app --reload --port 8000
   ```
   Open [http://localhost:8000/docs](http://localhost:8000/docs) in your browser to view the interactive Swagger API documentation.

---

### Method 2: Running with Docker Compose (Recommended)

To run the entire stack (FastAPI + PostgreSQL database) containerized:

1. **Configure your environment variables in `.env`:**
   ```env
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=postgres
   POSTGRES_DB=autoapply
   SECRET_KEY=your_secure_development_secret_key_here
   OPENAI_API_KEY=sk-your-openai-api-key-here
   ```

2. **Start the containers:**
   ```bash
   docker compose up --build -d
   ```
   This will spin up a PostgreSQL instance, build the FastAPI Docker image, run database migrations (auto-creating tables), seed mock jobs, and start the application on port `8000`.

3. **Check logs:**
   ```bash
   docker compose logs -f
   ```

4. **Shutdown container stack:**
   ```bash
   docker compose down -v
   ```

---

## Authentication & APIs

### Authentication Flow (JWT)

All endpoints (except `/api/auth/register`, `/api/auth/login`, and `/api/health`) require authentication using a Bearer JWT Token:

- **Register:** Send `POST` request to `/api/auth/register` containing `email`, `password`, and `full_name`. It returns access token.
- **Login:** Send `POST` request to `/api/auth/login` containing `email` and `password`. It returns access token.
- **Authenticated Requests:** Include the token in your HTTP headers:
  ```http
  Authorization: Bearer <your_access_token>
  ```

### Primary REST Route Handlers

- **Auth (`/api/auth`)**: Register accounts, retrieve profile details (`/me`), and configure user skills.
- **Jobs (`/api/jobs`)**: Filter and list job aggregates with query parameters like `role`, `location`, `work_mode`, and `skills`.
- **Resumes (`/api/resumes`)**: Upload resumes (`.pdf`, `.docx`, `.doc`), configure target templates, and run resume audits/optimization.
- **Applications (`/api/applications`)**: Track jobs saved, applied, interviews, and calculate relevance scores.
- **AI Features (`/api/ai`)**: Generate cover letters, calculate matching score, and generate interview prep questions.

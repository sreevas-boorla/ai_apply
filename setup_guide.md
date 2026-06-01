# AutoApply AI — Step-by-Step Local Setup Guide 🚀

Welcome to AutoApply AI! This guide is designed to help you set up and run the entire application on your local machine. Follow the steps below sequentially to get both the FastAPI backend and the React frontend up and running.

---

## 📋 Prerequisites
Before you begin, make sure you have the following installed on your machine:
- **Python (v3.10 or higher)**: [Download Python](https://www.python.org/downloads/)
- **Node.js (v18.x or higher) & npm**: [Download Node.js](https://nodejs.org/)
- **PostgreSQL**: [Download PostgreSQL](https://www.postgresql.org/download/)
- **Redis (Optional, for caching & rate-limiting)**:
  - Windows: [Redis on WSL / Windows Port](https://github.com/tporadowski/redis/releases)
  - macOS: `brew install redis`
- **Docker & Docker Compose (Optional, for running in containers)**: [Download Docker](https://www.docker.com/)

---

## 🗄️ Step 1: Database Setup
AutoApply AI utilizes PostgreSQL to store user profiles, job listings, resumes, and automation logs.

1. Open your terminal or PGAdmin and log in to PostgreSQL.
2. Create a new database named `autoapply_db`:
   ```sql
   CREATE DATABASE autoapply_db;
   ```
3. Create a database user (e.g. `autoapply_admin` with password `secure_password`):
   ```sql
   CREATE USER autoapply_admin WITH PASSWORD 'secure_password';
   GRANT ALL PRIVILEGES ON DATABASE autoapply_db TO autoapply_admin;
   ```

---

## 🔑 Step 2: Environment Configurations
Both the backend and frontend rely on configuration variables. We will create environment files to hold these values.

### 1. Backend Setup
Navigate to the `backend/` folder and create a file named `.env`:
```ini
# Core JWT Cryptography Settings
SECRET_KEY=use_a_long_random_hexadecimal_string_here_32_chars_minimum
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60

# PostgreSQL Connection String
DATABASE_URL=postgresql://autoapply_admin:secure_password@localhost:5432/autoapply_db

# Caching & Rate Limiting (Redis)
# Leave blank or omit if you do not have Redis installed locally
REDIS_URL=redis://localhost:6379/0

# OpenAI API Key (Required for AI Tailoring and Interviews)
OPENAI_API_KEY=sk-proj-yourOpenAiApiKeyHere

# SMTP Email Configuration (Used for alerts and background notifications)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=alerts@autoapply.ai
SMTP_PASSWORD=your-secure-app-password
EMAIL_FROM=alerts@autoapply.ai
```

### 2. Frontend Setup
Navigate to the `frontend/` folder and create a file named `.env`:
```ini
# Connects React to the local FastAPI port
VITE_API_URL=http://localhost:8000
```

---

## 🐍 Step 3: Backend Setup (FastAPI)
1. Open a terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create a virtual environment to isolate python dependencies:
   ```bash
   python -m venv venv
   ```
3. Activate the virtual environment:
   - **Windows (Command Prompt)**: `venv\Scripts\activate`
   - **Windows (PowerShell)**: `.\venv\Scripts\activate`
   - **macOS/Linux**: `source venv/bin/activate`
4. Install all python requirements:
   ```bash
   pip install -r requirements.txt
   ```
5. Start the backend development server:
   ```bash
   uvicorn app.main:app --reload
   ```
   *Your backend is now running at **`http://localhost:8000`**!*

---

## ⚛️ Step 4: Frontend Setup (React + Vite)
1. Open a new terminal window and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install all frontend dependencies:
   ```bash
   npm install
   ```
3. Start the Vite React development server:
   ```bash
   npm run dev
   ```
   *Your frontend is now running at **`http://localhost:5173`**!*

---

## 🐳 Step 5: Docker Container Setup (Optional)
If you prefer running everything in container sandboxes without manual setups:

1. Make sure Docker is running on your machine.
2. In the project root directory, run:
   ```bash
   docker-compose up --build
   ```
3. Docker will automatically pull PostgreSQL, Redis, compile the backend python app, build the React SPA, and orchestrate ports:
   - Frontend: `http://localhost:3000`
   - Backend APIs: `http://localhost:8000`

---

## 🏗️ Step 6: Running Production Builds
Before deploying to production, verify build assemblies compile without warnings.

### Backend Compilation Verification
Check backend files for syntax errors:
```bash
cd backend
python run_tests.py
```

### Frontend Static Production Build
Compile React pages into optimized static files:
```bash
cd frontend
npm run build
```
This builds a production bundle inside the `dist/` folder that can be hosted on Vercel, Netlify, or AWS S3.

---

## 🛠️ Step 7: Common Error Fixes & Troubleshooting

### 1. Database Connection Refused (`psycopg2.OperationalError`)
- **Symptoms**: Console errors outputting `Connection refused` on port 5432.
- **Fix**: Check if the PostgreSQL service is actively running.
  - Windows: Open `services.msc`, locate `postgresql-x64`, and click "Start".
  - macOS: Run `brew services start postgresql`.
  - Check that the username, password, and port in your `.env` match your PostgreSQL server configuration.

### 2. Missing Playwright Dependencies
- **Symptoms**: Job application automation fails with a message indicating Playwright is missing browser binaries.
- **Fix**: Open a terminal in the backend directory and run:
  - `playwright install` to download browser instances.

### 3. OpenAI Client Credentials Warning
- **Symptoms**: Logs show `OpenAI client not configured. Falling back to mock engine.`
- **Fix**: Supply a valid API key (`sk-proj-...`) in your `backend/.env` file. If using the mock engine, the application will still function, but AI-tailored outputs will be static mocks.

### 4. CORS Errors on API Calls
- **Symptoms**: Frontend console logs print `Blocked by CORS Policy`.
- **Fix**: Check that `ALLOWED_ORIGINS` in your backend `.env` lists the exact URL of your frontend dev server (e.g., `http://localhost:5173` or `http://localhost:3000`).

---

## 🌐 Step 8: Deployment Guide

- **Frontend**: Host on **Vercel** or **Netlify**. Set the `VITE_API_URL` environment variable to your production backend URL.
- **Backend**: Deploy on **Render**, **Railway**, or **AWS ECS**. Provide the environment variables, set the start command to `uvicorn app.main:app --host 0.0.0.0 --port $PORT`, and attach a cloud PostgreSQL database.
- **Database**: Use a managed DB instance such as **Supabase** or **Render PostgreSQL**.

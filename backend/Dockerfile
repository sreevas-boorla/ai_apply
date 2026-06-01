FROM python:3.11-slim

# Prevent python from writing pyc files and buffering stdout/stderr
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

# Install system dependencies and pg_config dependencies for psycopg2
RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install python requirements
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Install Playwright browser and system-level browser requirements
RUN playwright install-deps chromium
RUN playwright install chromium

# Copy application source
COPY . .

EXPOSE 8000

# Execute FastAPI uvicorn daemon
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]

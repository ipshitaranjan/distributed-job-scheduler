# Distributed Job Scheduler

A distributed background job processing system built using Node.js, TypeScript, PostgreSQL, and Docker.

This project demonstrates safe multi-worker concurrency, retry handling, and fault-tolerant job processing using database-level locking.

---

# Features

- REST API to enqueue jobs
- Background worker for asynchronous processing
- Retry mechanism with configurable max retries
- Dead-letter handling for failed jobs
- Concurrency-safe job fetching using `FOR UPDATE SKIP LOCKED`
- Horizontally scalable workers
- Fully Dockerized (API + Worker + PostgreSQL)
- Automated database schema initialization
- Unit tested repository layer using Jest

---

# Architecture

Client → API Server → PostgreSQL (Job Queue) → Worker(s)

---

# System Flow

1. Client sends job creation request to API.
2. API inserts job into PostgreSQL with `PENDING` status.
3. Worker polls the database for the next available job.
4. Worker locks the job row using:

   SELECT ... FOR UPDATE SKIP LOCKED

5. Worker processes the job.
6. On success → status updated to `COMPLETED`.
7. On failure → attempt count incremented.
8. If attempts exceed maxRetries → job marked as `DEAD`.

---

# Why FOR UPDATE SKIP LOCKED?

To prevent multiple workers from picking the same job concurrently.

This ensures:
- No duplicate processing
- Safe horizontal scaling
- Transaction-level concurrency control
- High reliability in distributed environments

---

# Tech Stack

- Node.js
- TypeScript
- Express
- PostgreSQL
- Docker & Docker Compose
- Jest

---

# Running Locally

1. Clone the repository:

   git clone <repository-url>
   cd distributed-job-scheduler

2. Create a `.env` file by copying from the example:

   cp .env.example .env

3. Fill in your database credentials inside `.env`.

4. Start the system:

   docker compose up --build

---

# Create a Job

Using PowerShell:

Invoke-RestMethod `
  -Uri http://localhost:3000/jobs `
  -Method POST `
  -ContentType "application/json" `
  -Body '{"type":"EMAIL","payload":{"to":"test@example.com"}}'

---

# Scaling Workers

You can safely scale workers horizontally:

docker compose up --scale worker=3

Workers will not process the same job due to row-level locking.

---

# Testing

Run unit tests:

npm test

Tests cover:
- Job creation
- Retry handling
- Dead-letter logic
- Concurrency safety

---

# Key Engineering Concepts Demonstrated

- Database transaction management
- Row-level locking
- Concurrency control
- Fault tolerance
- Retry strategies
- Containerized service architecture
- Horizontal scalability

---

# Future Improvements

- Exponential backoff retry strategy
- Job prioritization
- Monitoring and metrics
- Rate limiting
- Cloud deployment (AWS / Render)
- Web-based dashboard

---

# Author

Ipshita Ranjan

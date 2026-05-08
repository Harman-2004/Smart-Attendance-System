# Smart Attendance System (Real-time, Face ID, Geofencing)

A production-ready microservices-based attendance system designed for colleges.

## Features
- **Face Recognition**: Powered by DeepFace (VGG-Face model).
- **Geolocation Validation**: Students must be within 50m of the teacher.
- **Real-time Monitoring**: Teacher sees attendance live via WebSockets.
- **Microservices Architecture**: Auth, Attendance, and Face Recognition services.
- **Premium UI**: Glassmorphic dark mode with Tailwind CSS and Framer Motion.

## Tech Stack
- **Frontend**: React, Vite, Tailwind CSS, Socket.io-client.
- **Backend**: Node.js, Express, Socket.io, Prisma, Redis.
- **AI**: Python, FastAPI, DeepFace, OpenCV.
- **Database**: PostgreSQL.
- **Infrastructure**: Docker, Docker Compose.

## Prerequisites
- Docker & Docker Compose
- Node.js (for local development)
- Python 3.9+ (for local development)

## Setup Instructions

### 1. Environment Variables
Copy `.env.template` to `.env` in each service directory or use the root orchestration.

### 2. Run with Docker (Recommended)
```bash
docker-compose up --build
```
This will start:
- PostgreSQL (Port 5432)
- Redis (Port 6379)
- Auth Service (Port 4000)
- Attendance Service (Port 5000)
- Face AI Service (Port 8000)
- Frontend (Port 5173)

### 3. Database Initialization
Once the containers are running, initialize the database:
```bash
docker-compose exec auth-service npx prisma db push
```

## Usage
1. **Teacher**: Register/Login as a Teacher -> Start Class Session (allows location access).
2. **Student**: Register/Login as a Student -> Join Session -> Capture Face -> Submit.

## Folder Structure
- `/ai`: Python face recognition service.
- `/backend/auth-service`: JWT Auth and User management.
- `/backend/attendance-service`: Session and location logic.
- `/frontend`: React application.

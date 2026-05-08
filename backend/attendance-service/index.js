const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { PrismaClient } = require('@prisma/client');
const Redis = require('ioredis');
const multer = require('multer');
const axios = require('axios');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const prisma = new PrismaClient();
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379');
const upload = multer({ dest: 'uploads/' });

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecret';
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

app.use(cors());
app.use(express.json());

// Haversine formula to calculate distance between two points in meters
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a = Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

// Middleware to authenticate
const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

// Start Session (Teacher)
app.post('/sessions', authenticate, async (req, res) => {
  if (req.user.role !== 'TEACHER') return res.status(403).json({ error: 'Forbidden' });
  const { latitude, longitude } = req.body;
  try {
    const session = await prisma.session.create({
      data: { teacherId: req.user.id, latitude, longitude }
    });
    // Cache session in Redis for fast lookup
    await redis.set(`session:${session.id}`, JSON.stringify(session), 'EX', 3600);
    res.json(session);
  } catch (err) {
    console.error("DATABASE ERROR:", err);
    res.status(500).json({ error: 'Database error while starting session' });
  }
});

// Mark Attendance (Student)
app.post('/mark-attendance', authenticate, upload.single('face'), async (req, res) => {
  const { sessionId, latitude, longitude } = req.body;
  const studentId = req.user.id;

  // 1. Get session from cache or DB
  let sessionData = await redis.get(`session:${sessionId}`);
  if (!sessionData) {
    const session = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!session || !session.isActive) return res.status(404).json({ error: 'Session not active' });
    sessionData = JSON.stringify(session);
    await redis.set(`session:${sessionId}`, sessionData, 'EX', 3600);
  }
  const session = JSON.parse(sessionData);

  // 2. Validate Location
  const distance = calculateDistance(latitude, longitude, session.latitude, session.longitude);
  const locationOk = distance <= 50; // 50 meters radius

  // 3. Validate Face (Call AI Service)
  // This is a simplified call. In reality, you'd send the file to the AI service.
  // For now, let's assume face match is requested.
  // const faceResult = await axios.post(`${AI_SERVICE_URL}/verify`, ...);
  const faceOk = true; // Placeholder for AI integration

  // 4. Save to DB
  const attendance = await prisma.attendance.create({
    data: {
      studentId,
      sessionId,
      locationOk,
      faceOk,
      status: (locationOk && faceOk) ? 'PRESENT' : 'FLAGGED'
    },
    include: { student: true }
  });

  // 5. Notify Teacher via Socket
  io.to(sessionId).emit('attendance-marked', {
    studentName: attendance.student.name,
    rollNo: attendance.student.rollNo,
    status: attendance.status,
    timestamp: attendance.timestamp
  });

  res.json({ success: locationOk && faceOk, attendance });
});

// Socket setup
io.on('connection', (socket) => {
  socket.on('join-session', (sessionId) => {
    socket.join(sessionId);
    console.log(`User joined session room: ${sessionId}`);
  });
});

server.listen(PORT, () => {
  console.log(`Attendance Service running on port ${PORT}`);
});

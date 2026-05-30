const express    = require('express');
const http       = require('http');
const { Server } = require('socket.io');
const cors       = require('cors');
const path       = require('path');

const sensorRoutes  = require('./routes/sensor');
const controlRoutes = require('./routes/control');

const app    = express();
const server = http.createServer(app);
const io     = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

const PORT = process.env.PORT || 3000;

// ─── Middleware ────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Expose io ke routes
app.set('io', io);

// ─── Routes ────────────────────────────────────────────────────────────────
app.use('/api/sensor',  sensorRoutes);
app.use('/api/control', controlRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Fallback → dashboard
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Socket.IO ─────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[WS] Client connected: ${socket.id}`);

  // Kirim data terbaru saat client connect
  const db = require('./db');
  const latest = db.getLatest();
  if (latest) {
    socket.emit('sensor_update', {
      ...latest,
      pump: !!latest.pump,
      timestamp: latest.created_at
    });
  }

  socket.on('disconnect', () => {
    console.log(`[WS] Client disconnected: ${socket.id}`);
  });
});

// ─── Start ─────────────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════╗
║   🍊 IoT Jeruk Server — Port ${PORT}        ║
║   Dashboard: http://localhost:${PORT}      ║
║   API:       http://localhost:${PORT}/api  ║
╚══════════════════════════════════════════╝
  `);
});
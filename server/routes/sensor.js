const express = require('express');
const router  = express.Router();
const db      = require('../db');

/**
 * POST /api/sensor
 * Body: { temperature, humidity, soil, pump, mode }
 * Dipanggil oleh ESP32 setiap interval
 */
router.post('/', (req, res) => {
  const { temperature, humidity, soil, pump, mode } = req.body;

  // Validasi
  if (
    temperature === undefined || humidity === undefined ||
    soil === undefined
  ) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const data = {
    temperature: parseFloat(temperature),
    humidity:    parseFloat(humidity),
    soil:        parseInt(soil),
    pump:        pump ? 1 : 0,
    mode:        mode || 'AUTO'
  };

  try {
    db.insertSensor(data);
    db.cleanup();

    // Broadcast ke semua dashboard via Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.emit('sensor_update', {
        ...data,
        pump: !!data.pump,
        timestamp: new Date().toISOString()
      });
    }

    res.json({ success: true, data });
  } catch (err) {
    console.error('[DB] Insert error:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

/**
 * GET /api/sensor/latest
 * Kembalikan data sensor terbaru
 */
router.get('/latest', (req, res) => {
  const row = db.getLatest();
  if (!row) return res.json({ data: null });
  res.json({ data: { ...row, pump: !!row.pump } });
});

/**
 * GET /api/sensor/history?limit=50
 * Kembalikan histori untuk grafik
 */
router.get('/history', (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 50, 200);
  const rows  = db.getHistory(limit);
  res.json({
    data: rows.map(r => ({ ...r, pump: !!r.pump }))
  });
});

module.exports = router;
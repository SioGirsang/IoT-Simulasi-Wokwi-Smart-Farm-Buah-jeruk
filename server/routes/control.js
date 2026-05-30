const express = require('express');
const router  = express.Router();
const db      = require('../db');

const VALID_MODES = ['AUTO', 'MANUAL_ON', 'MANUAL_OFF'];

/**
 * GET /api/control/pump
 * Dipanggil ESP32 untuk polling mode pompa
 */
router.get('/pump', (req, res) => {
  const row = db.getPumpControl();
  res.json({ mode: row ? row.mode : 'AUTO' });
});

/**
 * POST /api/control/pump
 * Body: { mode: "AUTO" | "MANUAL_ON" | "MANUAL_OFF" }
 * Dipanggil dari dashboard
 */
router.post('/pump', (req, res) => {
  const { mode } = req.body;

  if (!VALID_MODES.includes(mode)) {
    return res.status(400).json({
      error: `Invalid mode. Use: ${VALID_MODES.join(', ')}`
    });
  }

  try {
    db.setPumpControl(mode);

    // Broadcast ke dashboard
    const io = req.app.get('io');
    if (io) {
      io.emit('pump_control', { mode });
    }

    res.json({ success: true, mode });
  } catch (err) {
    console.error('[DB] Control error:', err.message);
    res.status(500).json({ error: 'Database error' });
  }
});

module.exports = router;
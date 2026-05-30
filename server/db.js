const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(path.join(DATA_DIR, 'sensor.db'));

// ─── Schema ────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS sensor_data (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    temperature REAL    NOT NULL,
    humidity    REAL    NOT NULL,
    soil        INTEGER NOT NULL,
    pump        INTEGER NOT NULL DEFAULT 0,
    mode        TEXT    NOT NULL DEFAULT 'AUTO',
    created_at  DATETIME DEFAULT (datetime('now','localtime'))
  );

  CREATE TABLE IF NOT EXISTS pump_control (
    id         INTEGER PRIMARY KEY CHECK (id = 1),
    mode       TEXT    NOT NULL DEFAULT 'AUTO',
    updated_at DATETIME DEFAULT (datetime('now','localtime'))
  );

  INSERT OR IGNORE INTO pump_control (id, mode) VALUES (1, 'AUTO');
`);

// ─── Prepared Statements ───────────────────────────────────────────────────
const stmtInsert = db.prepare(`
  INSERT INTO sensor_data (temperature, humidity, soil, pump, mode)
  VALUES (@temperature, @humidity, @soil, @pump, @mode)
`);

const stmtLatest = db.prepare(`
  SELECT * FROM sensor_data ORDER BY id DESC LIMIT 1
`);

const stmtHistory = db.prepare(`
  SELECT * FROM sensor_data ORDER BY id DESC LIMIT ?
`);

const stmtGetControl = db.prepare(`
  SELECT mode FROM pump_control WHERE id = 1
`);

const stmtSetControl = db.prepare(`
  UPDATE pump_control SET mode = ?, updated_at = datetime('now','localtime') WHERE id = 1
`);

// ─── Exports ───────────────────────────────────────────────────────────────
module.exports = {
  insertSensor(data) {
    return stmtInsert.run(data);
  },

  getLatest() {
    return stmtLatest.get();
  },

  getHistory(limit = 50) {
    const rows = stmtHistory.all(limit);
    return rows.reverse(); // oldest first for chart
  },

  getPumpControl() {
    return stmtGetControl.get();
  },

  setPumpControl(mode) {
    return stmtSetControl.run(mode);
  },

  // Cleanup: keep only last 1000 records
  cleanup() {
    db.exec(`
      DELETE FROM sensor_data
      WHERE id NOT IN (
        SELECT id FROM sensor_data ORDER BY id DESC LIMIT 1000
      )
    `);
  }
};
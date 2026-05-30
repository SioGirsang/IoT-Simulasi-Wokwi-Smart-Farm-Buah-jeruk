/**
 * 🍊 IoT Jeruk — Data Simulator
 * 
 * Mensimulasikan data sensor ESP32 secara random dan realistis.
 * Mengirim data ke server via HTTP POST setiap 5 detik.
 * 
 * Skenario:
 *  - Suhu udara: 20-40°C (variasi gradual)
 *  - Kelembaban udara: 30-90% (berkorelasi dengan suhu)
 *  - Kelembaban tanah: 0-100% (menurun seiring waktu, naik saat pompa ON)
 *  - Pompa: AUTO mode — ON jika tanah <30%, OFF jika >70%
 * 
 * Jalankan: node simulator.js
 */

const http = require('http');

// ─── Konfigurasi ───────────────────────────────────────────────────────────
const SERVER_HOST = 'localhost';
const SERVER_PORT = 3000;
const SEND_INTERVAL = 1000; // ms — update per detik

// Threshold (sama dengan firmware ESP32)
const SOIL_DRY = 30;  // % — pompa ON
const SOIL_WET = 70;  // % — pompa OFF

// ─── State Simulasi ────────────────────────────────────────────────────────
let temperature = 28.0;   // Suhu awal
let humidity    = 60.0;   // Kelembaban udara awal
let soil        = 55;     // Kelembaban tanah awal
let pumpState   = false;
let pumpMode    = 'AUTO'; // AUTO | MANUAL_ON | MANUAL_OFF
let cycle       = 0;

// Skenario cuaca: berganti setiap beberapa siklus
const WEATHER_SCENARIOS = [
  { name: '☀️  Siang Panas',     tempRange: [32, 40], humRange: [30, 50], soilDrain: 3 },
  { name: '🌤️  Pagi Cerah',      tempRange: [25, 30], humRange: [55, 70], soilDrain: 1.5 },
  { name: '🌧️  Hujan',           tempRange: [22, 26], humRange: [75, 90], soilDrain: -5 },
  { name: '🌙  Malam Sejuk',     tempRange: [20, 25], humRange: [60, 75], soilDrain: 0.5 },
  { name: '🔥  Kemarau Panjang', tempRange: [35, 42], humRange: [20, 35], soilDrain: 5 },
  { name: '🌦️  Mendung',        tempRange: [24, 28], humRange: [65, 80], soilDrain: 0 },
];

let currentScenario = WEATHER_SCENARIOS[0];
let scenarioCounter = 0;
const SCENARIO_CHANGE_CYCLES = 60; // Ganti skenario setiap 60 siklus (1 menit)

// ─── Helper Functions ──────────────────────────────────────────────────────
function randomInRange(min, max) {
  return min + Math.random() * (max - min);
}

function clamp(val, min, max) {
  return Math.min(Math.max(val, min), max);
}

function gradualChange(current, target, maxStep) {
  const diff = target - current;
  const step = Math.min(Math.abs(diff), maxStep) * Math.sign(diff);
  return current + step + (Math.random() - 0.5) * maxStep * 0.3;
}

// ─── Simulasi Sensor ──────────────────────────────────────────────────────
function simulateSensors() {
  const sc = currentScenario;

  // Target suhu dalam range skenario
  const targetTemp = randomInRange(sc.tempRange[0], sc.tempRange[1]);
  temperature = gradualChange(temperature, targetTemp, 0.4);
  temperature = clamp(temperature, 18, 45);

  // Kelembaban udara berkorelasi terbalik dengan suhu
  const targetHum = randomInRange(sc.humRange[0], sc.humRange[1]);
  humidity = gradualChange(humidity, targetHum, 0.8);
  humidity = clamp(humidity, 15, 95);

  // Kelembaban tanah: berkurang seiring waktu (penguapan), bertambah saat hujan/pompa ON
  // Rate dibagi 5 karena interval sekarang 1 detik (bukan 5 detik)
  let soilChange = (-sc.soilDrain + (Math.random() - 0.5) * 2) / 5;
  
  // Pompa ON → tanah bertambah lembab
  if (pumpState) {
    soilChange += 1.6; // 8/5
  }
  
  soil += soilChange;
  soil = clamp(Math.round(soil), 0, 100);

  // ─── Auto Control Logic (sama dengan ESP32) ─────────────────────────────
  fetchPumpMode(() => {
    if (pumpMode === 'AUTO') {
      if (soil < SOIL_DRY && !pumpState) {
        pumpState = true;
        console.log(`  💧 [AUTO] Tanah kering (${soil}%) → Pompa ON`);
      } else if (soil >= SOIL_WET && pumpState) {
        pumpState = false;
        console.log(`  ✅ [AUTO] Tanah cukup (${soil}%) → Pompa OFF`);
      }
    } else if (pumpMode === 'MANUAL_ON') {
      pumpState = true;
    } else if (pumpMode === 'MANUAL_OFF') {
      pumpState = false;
    }

    // Kirim data
    sendData();
  });
}

// ─── Ganti Skenario Cuaca ──────────────────────────────────────────────────
function updateScenario() {
  scenarioCounter++;
  if (scenarioCounter >= SCENARIO_CHANGE_CYCLES) {
    scenarioCounter = 0;
    const idx = Math.floor(Math.random() * WEATHER_SCENARIOS.length);
    currentScenario = WEATHER_SCENARIOS[idx];
    console.log(`\n  🌍 Skenario berubah → ${currentScenario.name}\n`);
  }
}

// ─── Fetch Pump Mode dari Server ──────────────────────────────────────────
function fetchPumpMode(callback) {
  const req = http.request({
    hostname: SERVER_HOST,
    port: SERVER_PORT,
    path: '/api/control/pump',
    method: 'GET',
    timeout: 3000
  }, (res) => {
    let body = '';
    res.on('data', chunk => body += chunk);
    res.on('end', () => {
      try {
        const json = JSON.parse(body);
        if (json.mode && json.mode !== pumpMode) {
          console.log(`  🎛️  Mode pompa berubah: ${pumpMode} → ${json.mode}`);
          pumpMode = json.mode;
        }
      } catch (_) {}
      callback();
    });
  });
  req.on('error', () => callback());
  req.on('timeout', () => { req.destroy(); callback(); });
  req.end();
}

// ─── Kirim Data ke Server ──────────────────────────────────────────────────
function sendData() {
  cycle++;
  updateScenario();

  const data = JSON.stringify({
    temperature: parseFloat(temperature.toFixed(1)),
    humidity:    parseFloat(humidity.toFixed(1)),
    soil:        soil,
    pump:        pumpState,
    mode:        pumpMode
  });

  const req = http.request({
    hostname: SERVER_HOST,
    port: SERVER_PORT,
    path: '/api/sensor',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(data)
    },
    timeout: 5000
  }, (res) => {
    let body = '';
    res.on('data', chunk => body += chunk);
    res.on('end', () => {
      try {
        const json = JSON.parse(body);
        if (json.success) {
          const pumpIcon = pumpState ? '🟢 ON' : '⚪ OFF';
          console.log(
            `  #${String(cycle).padStart(4, '0')} │ ` +
            `🌡️ ${temperature.toFixed(1)}°C │ ` +
            `💧 ${humidity.toFixed(1)}% │ ` +
            `🌱 ${String(soil).padStart(3)}% │ ` +
            `Pompa: ${pumpIcon} │ ` +
            `Mode: ${pumpMode}`
          );
        } else {
          console.error('  ❌ Server error:', body);
        }
      } catch (e) {
        console.error('  ❌ Parse error:', e.message);
      }
    });
  });

  req.on('error', (err) => {
    console.error(`  ❌ Koneksi gagal: ${err.message}`);
    console.error(`     Pastikan server berjalan di http://${SERVER_HOST}:${SERVER_PORT}`);
  });

  req.on('timeout', () => {
    console.error('  ⏱️  Timeout — server tidak merespon');
    req.destroy();
  });

  req.write(data);
  req.end();
}

// ─── Main ──────────────────────────────────────────────────────────────────
console.log(`
╔═══════════════════════════════════════════════════╗
║  🍊 IoT Jeruk — Simulator Data Sensor            ║
║  Server: http://${SERVER_HOST}:${SERVER_PORT}                    ║
║  Interval: ${SEND_INTERVAL / 1000} detik                              ║
║  Threshold: Kering <${SOIL_DRY}%  |  Basah >${SOIL_WET}%          ║
╠═══════════════════════════════════════════════════╣
║  Tekan Ctrl+C untuk menghentikan                  ║
╚═══════════════════════════════════════════════════╝
`);
console.log(`  🌍 Skenario awal: ${currentScenario.name}\n`);
console.log(`  ─────┬──────────┬─────────┬────────┬────────────┬──────────`);
console.log(`  Cycle│ Suhu     │ Hum.Udr │ Tanah  │ Pompa      │ Mode`);
console.log(`  ─────┼──────────┼─────────┼────────┼────────────┼──────────`);

// Kirim data pertama segera
simulateSensors();

// Lalu interval
const timer = setInterval(simulateSensors, SEND_INTERVAL);

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('\n\n  🛑 Simulator dihentikan.\n');
  clearInterval(timer);
  process.exit(0);
});
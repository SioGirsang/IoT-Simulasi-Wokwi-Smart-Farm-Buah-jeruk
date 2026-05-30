# 🍊 IoT Tanaman Buah Jeruk

Sistem monitoring dan kontrol otomatis tanaman buah jeruk berbasis ESP32 dengan simulasi Wokwi (VS Code Extension), server Node.js, dan dashboard web realtime.

---

## 📐 Arsitektur Sistem

```
[Wokwi ESP32 — VS Code Simulator]
  ├── DHT22       → Suhu & Kelembaban Udara
  ├── Soil Sensor → Kelembaban Tanah
  ├── Relay       → Kontrol Pompa Air
  ├── LED         → Indikator Pompa
  └── LCD1602     → Display Lokal
        │
        │ HTTP POST /api/sensor (setiap 5 detik)
        │ HTTP GET  /api/control/pump (polling)
        ▼
[Node.js Server — Express + Socket.IO]
  ├── REST API
  ├── SQLite Database
  └── WebSocket broadcast
        │
        │ Socket.IO realtime
        ▼
[Dashboard Web — Chart.js]
  ├── Kartu sensor realtime
  ├── Grafik historis
  ├── Kontrol pompa manual
  └── Tabel riwayat data
```

---

## 🗂️ Struktur Folder

```
03.IoT TanamanBuahJerukRev/
├── wokwi/                        # PlatformIO + Wokwi Project
│   ├── platformio.ini            # Konfigurasi PlatformIO
│   ├── wokwi.toml                # Konfigurasi Wokwi Simulator
│   ├── diagram.json              # Rangkaian ESP32
│   └── src/
│       └── main.cpp              # Firmware Arduino (ESP32)
├── server/
│   ├── package.json
│   ├── server.js                 # Entry point
│   ├── db.js                     # SQLite handler
│   ├── routes/
│   │   ├── sensor.js             # /api/sensor
│   │   └── control.js            # /api/control/pump
│   ├── data/                     # sensor.db (auto-created)
│   └── public/                   # Dashboard web
│       ├── index.html
│       ├── css/style.css
│       └── js/dashboard.js
└── README.md
```

---

## ⚙️ Hardware (Wokwi)

| Komponen | Pin ESP32 | Fungsi |
|----------|-----------|--------|
| DHT22 SDA | GPIO 15 | Suhu & Kelembaban Udara |
| Soil Moisture SIG | GPIO 34 | Kelembaban Tanah (ADC) |
| Relay IN | GPIO 5 | Kontrol Pompa Air |
| LED Anode | GPIO 2 | Indikator Pompa |
| LCD SDA | GPIO 21 | I2C Data |
| LCD SCL | GPIO 22 | I2C Clock |

---

## 🚀 Cara Menjalankan

### Prerequisites

- **VS Code** dengan ekstensi:
  - [PlatformIO IDE](https://marketplace.visualstudio.com/items?itemName=platformio.platformio-ide)
  - [Wokwi for VS Code](https://marketplace.visualstudio.com/items?itemName=wokwi.wokwi-vscode) (perlu license/free trial)
- **Node.js** v16+

### 1. Install Dependencies Server

```bash
cd server
npm install
```

### 2. Jalankan Server

```bash
npm start
# atau untuk development dengan auto-reload:
npm run dev
```

Server berjalan di: **http://localhost:3000**

### 3. Build Firmware ESP32

```bash
cd wokwi
pio run
```

> Jika `pio` tidak ada di PATH, gunakan PlatformIO toolbar di VS Code (klik ✓ Build).

Firmware akan dihasilkan di: `wokwi/.pio/build/esp32dev/firmware.bin`

### 4. Jalankan Simulasi Wokwi

1. Buka folder `wokwi/` di VS Code
2. Pastikan server Node.js sudah berjalan (langkah 2)
3. Tekan `F1` → ketik **"Wokwi: Start Simulator"** → Enter
4. Simulasi ESP32 akan berjalan dan langsung bisa akses `localhost:3000`

> **Keuntungan Wokwi VS Code Extension:** ESP32 simulasi bisa mengakses `localhost` langsung tanpa ngrok!

### 5. Buka Dashboard

Buka browser → **http://localhost:3000**

Data sensor akan muncul realtime begitu simulasi Wokwi aktif.

---

## 🌐 API Endpoints

| Method | Endpoint | Deskripsi |
|--------|----------|-----------|
| `POST` | `/api/sensor` | Kirim data sensor dari ESP32 |
| `GET`  | `/api/sensor/latest` | Data sensor terbaru |
| `GET`  | `/api/sensor/history?limit=50` | Histori data (maks 200) |
| `GET`  | `/api/control/pump` | Baca mode pompa (untuk ESP32) |
| `POST` | `/api/control/pump` | Set mode pompa dari dashboard |
| `GET`  | `/api/health` | Health check server |

### Contoh POST /api/sensor

```json
{
  "temperature": 28.5,
  "humidity": 65.2,
  "soil": 45,
  "pump": false,
  "mode": "AUTO"
}
```

### Contoh POST /api/control/pump

```json
{ "mode": "AUTO" }
{ "mode": "MANUAL_ON" }
{ "mode": "MANUAL_OFF" }
```

---

## 📊 Fitur Dashboard

- **Kartu Realtime**: Suhu, Kelembaban Udara, Kelembaban Tanah, Status Pompa
- **Grafik Line**: Histori 50 data terakhir (Chart.js)
- **Kontrol Pompa**: AUTO / MANUAL ON / MANUAL OFF
- **Tabel Riwayat**: 100 baris data terbaru
- **Indikator Koneksi**: Status WebSocket realtime
- **Responsive**: Desktop & Mobile

---

## 🔧 Logika Auto-Control

```
Soil < 30%  → Pompa ON  (tanah terlalu kering)
Soil > 70%  → Pompa OFF (tanah sudah cukup basah)
30% ≤ Soil ≤ 70% → Pertahankan status pompa saat ini
```

Threshold dapat diubah di `wokwi/src/main.cpp`:
```cpp
const int SOIL_DRY = 30;  // % — pompa ON
const int SOIL_WET = 70;  // % — pompa OFF
```

---

## 📦 Dependencies

### Server (Node.js)
- `express` — HTTP server & routing
- `socket.io` — WebSocket realtime
- `better-sqlite3` — Database SQLite
- `cors` — Cross-Origin Resource Sharing

### Firmware (PlatformIO)
- `DHT sensor library` — Baca DHT22
- `Adafruit Unified Sensor` — Dependency DHT
- `LiquidCrystal_I2C` — LCD 1602 I2C
- `ArduinoJson` — JSON serialization
- `WiFi` / `HTTPClient` — ESP32 built-in

---

## 👤 Author

**Sio Girsang** — IoT Tanaman Buah Jeruk Project
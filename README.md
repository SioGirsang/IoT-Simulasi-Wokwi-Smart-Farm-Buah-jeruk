<p align="center">
  <img src="banner.svg" alt="IoT Smart Farm — Jeruk" width="100%">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/ESP32-323330?style=for-the-badge&logo=espressif&logoColor=white" alt="ESP32">
  <img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite">
  <img src="https://img.shields.io/badge/Socket.IO-010101?style=for-the-badge&logo=socket.io&logoColor=white" alt="Socket.IO">
  <img src="https://img.shields.io/badge/Chart.js-FF6384?style=for-the-badge&logo=chart.js&logoColor=white" alt="Chart.js">
  <img src="https://img.shields.io/badge/license-MIT-green?style=for-the-badge" alt="MIT">
</p>

---

> **Sistem monitoring dan kontrol otomatis berbasis IoT** untuk tanaman buah jeruk. ESP32 (simulasi Wokwi) membaca sensor lingkungan, mengirim data ke server Node.js via HTTP, dan ditampilkan secara *realtime* di dashboard web. Pompa air dikendalikan otomatis berdasarkan kelembaban tanah — atau manual dari dashboard.

---

## Latar Belakang

Tanaman buah jeruk membutuhkan kondisi lingkungan yang optimal untuk pertumbuhan dan produktivitas. Suhu, kelembaban udara, dan kelembaban tanah harus dipantau secara teratur. Proyek ini menghadirkan solusi IoT yang memungkinkan petani atau penghobi tanaman untuk:

- **Memantau** kondisi lingkungan tanaman secara *realtime* dari mana saja
- **Mengotomatisasi** penyiraman berdasarkan ambang kelembaban tanah
- **Menganalisis** tren data historis untuk pengambilan keputusan
- **Mengontrol** pompa air secara manual jika diperlukan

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

## 🗂️ Struktur Folder

```
IoT-Simulasi-Wokwi-Smart-Farm-Buah-jeruk/
├── banner.svg                  # Banner animasi untuk repo
├── package.json                # Root orchestration scripts
├── server.js                   # Entry point (require ./server/server)
├── server/
│   ├── package.json
│   ├── server.js               # Express entry + Socket.IO
│   ├── db.js                   # SQLite handler (better-sqlite3)
│   ├── simulator.js            # Data simulator (testing tanpa Wokwi)
│   ├── data/                   # sensor.db (auto-created)
│   ├── routes/
│   │   ├── sensor.js           # POST/GET /api/sensor
│   │   └── control.js          # POST/GET /api/control/pump
│   └── public/                 # Dashboard web
│       ├── index.html
│       ├── css/style.css
│       └── js/dashboard.js
└── wokwi/
    ├── platformio.ini          # PlatformIO config
    ├── wokwi.toml              # Wokwi simulator config
    ├── diagram.json            # Rangkaian ESP32
    └── src/
        └── main.cpp            # Firmware Arduino (ESP32)
```

## ⚙️ Hardware (Simulasi Wokwi)

| Komponen | Pin ESP32 | Fungsi |
|----------|-----------|--------|
| DHT22 SDA | GPIO 15 | Suhu & Kelembaban Udara |
| Soil Moisture SIG | GPIO 34 | Kelembaban Tanah (ADC) |
| Relay IN | GPIO 5 | Kontrol Pompa Air |
| LED Anode | GPIO 2 | Indikator Pompa |
| LCD SDA | GPIO 21 | I2C Data |
| LCD SCL | GPIO 22 | I2C Clock |

## 🚀 Cara Menjalankan

### Prerequisites

- **VS Code** dengan ekstensi:
  - [PlatformIO IDE](https://marketplace.visualstudio.com/items?itemName=platformio.platformio-ide)
  - [Wokwi for VS Code](https://marketplace.visualstudio.com/items?itemName=wokwi.wokwi-vscode)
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

### 4. Jalankan Simulasi Wokwi

1. Buka folder `wokwi/` di VS Code
2. Pastikan server Node.js sudah berjalan
3. Tekan `F1` → ketik **"Wokwi: Start Simulator"** → Enter
4. Simulasi ESP32 akan berjalan dan mengirim data ke `localhost:3000`

> **Keuntungan Wokwi VS Code Extension:** ESP32 simulasi bisa mengakses `localhost` langsung tanpa ngrok!

### 5. Buka Dashboard

Buka browser → **http://localhost:3000**

Data sensor akan muncul *realtime* begitu simulasi Wokwi aktif.

### Alternatif: Gunakan Simulator (Tanpa Wokwi)

```bash
npm run simulate
```

Menjalankan skrip Node.js yang mensimulasikan data sensor (mengirim data setiap 1 detik).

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

## 📊 Fitur Dashboard

- **Kartu Realtime**: Suhu, Kelembaban Udara, Kelembaban Tanah, Status Pompa
- **Grafik Line**: Histori 60 data terakhir (Chart.js)
- **Kontrol Pompa**: AUTO / MANUAL ON / MANUAL OFF
- **Tabel Riwayat**: 100 baris data terbaru
- **Indikator Koneksi**: Status WebSocket *realtime*
- **Responsive**: Desktop & Mobile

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

## 📦 Dependencies

### Server (Node.js)

- `express` — HTTP server & routing
- `socket.io` — WebSocket *realtime*
- `better-sqlite3` — Database SQLite
- `cors` — Cross-Origin Resource Sharing

## 📄 Lisensi

[MIT](LICENSE)

---

<p align="center">
  Dibuat oleh <a href="https://github.com/SioGirsang">Sio Girsang</a>
</p>

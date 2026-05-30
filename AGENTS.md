# AGENTS.md

## Project overview

IoT citrus plant monitoring system: ESP32 firmware (Wokwi simulator) sends sensor data via HTTP to a Node.js server, which stores it in SQLite and broadcasts to a web dashboard via Socket.IO.

## Architecture

- `wokwi/` — PlatformIO Arduino project (ESP32). Build with `pio run`. Simulated via Wokwi VS Code extension.
- `server/` — Express + Socket.IO + better-sqlite3. Entry point: `server/server.js`.
- `server/public/` — Static dashboard (vanilla HTML/CSS/JS, Chart.js via CDN).
- Root `server.js` just requires `./server/server`.

## Commands

```bash
# Install server dependencies
cd server && npm install

# Run server (port 3000)
npm start          # from root OR cd server && node server.js
npm run dev        # nodemon auto-reload (from root)

# Run data simulator (no Wokwi needed, server must be running first)
npm run simulate   # from root OR cd server && node simulator.js

# Build ESP32 firmware
npm run build:firmware   # from root (uses hardcoded platformio path)
cd wokwi && pio run      # if pio is in PATH
```

## Key details

- No test framework, linter, or typecheck configured.
- Database file auto-created at `server/data/sensor.db`. The `data/` dir is gitignored implicitly (not tracked).
- `better-sqlite3` is a native module — requires rebuild if Node version changes.
- Simulator sends data every 1 second; real ESP32 firmware sends every 5 seconds.
- Pump auto-control thresholds: soil < 30% = ON, soil > 70% = OFF. Defined in both `wokwi/src/main.cpp` and `server/simulator.js`.
- Wokwi network forwarding is enabled (`wokwi.toml`), so simulated ESP32 can reach `localhost:3000` directly.
- Server exposes Socket.IO instance to routes via `app.set('io', io)`.

## Conventions

- Language: JavaScript (CommonJS, no ESM). No TypeScript.
- No comments in code unless explicitly requested.
- Dashboard is plain HTML/JS — no build step, no bundler.
- All API routes under `/api/`. REST pattern: `routes/sensor.js`, `routes/control.js`.

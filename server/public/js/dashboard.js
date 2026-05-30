/* ── IoT Jeruk Dashboard v3 — Light Theme ─────────────────────────────────── */
'use strict';

const socket = io();
const MAX_POINTS = 60;
let prevData = null;

// ─── Chart Config (light theme) ────────────────────────────────────────────
const chartOpts = {
  responsive: true,
  maintainAspectRatio: false,
  animation: { duration: 200 },
  interaction: { mode: 'index', intersect: false },
  plugins: {
    legend: {
      labels: { color: '#64748b', font: { size: 11, family: 'Inter' }, usePointStyle: true, pointStyle: 'circle', padding: 16 }
    },
    tooltip: {
      backgroundColor: '#fff', borderColor: '#e8ecf1', borderWidth: 1,
      titleColor: '#1a2332', bodyColor: '#64748b',
      titleFont: { family: 'Inter', weight: '600' }, bodyFont: { family: 'Inter' },
      padding: 10, cornerRadius: 8, boxPadding: 4
    }
  },
  scales: {
    x: { ticks: { color: '#94a3b8', font: { size: 9, family: 'Inter' }, maxTicksLimit: 10, maxRotation: 0 }, grid: { color: '#f1f5f9' } },
    y: { ticks: { color: '#94a3b8', font: { size: 10, family: 'Inter' } }, grid: { color: '#f1f5f9' } }
  }
};

const chartEnv = new Chart(document.getElementById('chart-env'), {
  type: 'line',
  data: {
    labels: [],
    datasets: [
      { label: 'Suhu (°C)', data: [], borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,.08)', borderWidth: 2, pointRadius: 1, tension: 0.4, fill: true, yAxisID: 'y' },
      { label: 'Kelembaban (%)', data: [], borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,.08)', borderWidth: 2, pointRadius: 1, tension: 0.4, fill: true, yAxisID: 'y1' }
    ]
  },
  options: {
    ...chartOpts,
    scales: {
      ...chartOpts.scales,
      y:  { ...chartOpts.scales.y, position: 'left', title: { display: true, text: '°C', color: '#f59e0b', font: { size: 11 } } },
      y1: { ...chartOpts.scales.y, position: 'right', title: { display: true, text: '%', color: '#3b82f6', font: { size: 11 } }, grid: { drawOnChartArea: false } }
    }
  }
});

const chartSoil = new Chart(document.getElementById('chart-soil'), {
  type: 'line',
  data: {
    labels: [],
    datasets: [
      { label: 'Tanah (%)', data: [], borderColor: '#22c55e', backgroundColor: 'rgba(34,197,94,.08)', borderWidth: 2, pointRadius: 1, tension: 0.4, fill: true, yAxisID: 'y' },
      { label: 'Pompa', data: [], borderColor: '#8b5cf6', backgroundColor: 'rgba(139,92,246,.08)', borderWidth: 2, pointRadius: 1, stepped: true, fill: true, yAxisID: 'y1' }
    ]
  },
  options: {
    ...chartOpts,
    scales: {
      ...chartOpts.scales,
      y:  { ...chartOpts.scales.y, position: 'left', min: 0, max: 100, title: { display: true, text: '%', color: '#22c55e', font: { size: 11 } } },
      y1: { ...chartOpts.scales.y, position: 'right', min: -0.1, max: 1.1, title: { display: true, text: 'ON/OFF', color: '#8b5cf6', font: { size: 11 } }, ticks: { callback: v => v === 1 ? 'ON' : v === 0 ? 'OFF' : '' }, grid: { drawOnChartArea: false } }
    }
  }
});

// ─── Helpers ───────────────────────────────────────────────────────────────
function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function fmtDateTime(iso) {
  return new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
function pushChart(chart, label, ...vals) {
  chart.data.labels.push(label);
  vals.forEach((v, i) => chart.data.datasets[i].data.push(v));
  if (chart.data.labels.length > MAX_POINTS) {
    chart.data.labels.shift();
    chart.data.datasets.forEach(ds => ds.data.shift());
  }
  chart.update('none');
}
function getTrend(cur, prev) {
  if (prev === null || prev === undefined) return { cls: '', text: '' };
  const d = cur - prev;
  if (Math.abs(d) < 0.3) return { cls: 'stable', text: '~ stabil' };
  if (d > 0) return { cls: 'up', text: '▲ +' + d.toFixed(1) };
  return { cls: 'down', text: '▼ ' + d.toFixed(1) };
}

// ─── Update UI ─────────────────────────────────────────────────────────────
function updateCards(data) {
  const temp = parseFloat(data.temperature).toFixed(1);
  const hum  = parseFloat(data.humidity).toFixed(1);
  const soil = parseInt(data.soil);
  const pump = data.pump;
  const mode = data.mode || 'AUTO';

  document.getElementById('val-temp').textContent = temp;
  document.getElementById('val-hum').textContent  = hum;
  document.getElementById('val-soil').textContent = soil;
  document.getElementById('val-pump').textContent = pump ? 'ON' : 'OFF';
  document.getElementById('val-mode').textContent = mode;
  document.getElementById('header-mode').textContent = mode;
  document.getElementById('pump-mode-label').textContent = mode;

  // Progress bars
  document.getElementById('bar-temp').style.width = Math.min(((temp - 15) / 35) * 100, 100) + '%';
  document.getElementById('bar-hum').style.width  = hum + '%';
  document.getElementById('bar-soil').style.width = soil + '%';

  // Pump indicator
  const pi = document.getElementById('pump-indicator');
  pi.classList.toggle('active', pump);

  // Trends
  if (prevData) {
    const setTrend = (id, cur, prev) => {
      const t = getTrend(cur, prev);
      const el = document.getElementById(id);
      el.textContent = t.text; el.className = 'card-trend ' + t.cls;
    };
    setTrend('trend-temp', parseFloat(temp), parseFloat(prevData.temperature));
    setTrend('trend-hum',  parseFloat(hum),  parseFloat(prevData.humidity));
    setTrend('trend-soil', soil, parseInt(prevData.soil));
  }
  prevData = data;

  // Mode badge color
  const badge = document.getElementById('mode-badge');
  if (mode === 'AUTO') {
    badge.style.background = '#ecfdf5'; badge.style.color = '#16a34a';
  } else {
    badge.style.background = '#fef3c7'; badge.style.color = '#b45309';
  }
}

function updateActiveBtn(mode) {
  ['btn-auto', 'btn-on', 'btn-off'].forEach(id => document.getElementById(id).classList.remove('active'));
  const map = { AUTO: 'btn-auto', MANUAL_ON: 'btn-on', MANUAL_OFF: 'btn-off' };
  if (map[mode]) document.getElementById(map[mode]).classList.add('active');
}

// ─── Socket ────────────────────────────────────────────────────────────────
socket.on('connect', () => {
  document.getElementById('conn-dot').classList.add('online');
  document.getElementById('conn-label').textContent = 'Terhubung';
});
socket.on('disconnect', () => {
  document.getElementById('conn-dot').classList.remove('online');
  document.getElementById('conn-label').textContent = 'Terputus';
});

socket.on('sensor_update', (data) => {
  updateCards(data);
  const ts = data.timestamp || data.created_at || new Date().toISOString();
  pushChart(chartEnv,  fmtTime(ts), data.temperature, data.humidity);
  pushChart(chartSoil, fmtTime(ts), data.soil, data.pump ? 1 : 0);
  prependRow(data);
});

socket.on('pump_control', (data) => {
  updateActiveBtn(data.mode);
  document.getElementById('val-mode').textContent = data.mode;
  document.getElementById('header-mode').textContent = data.mode;
});

// ─── Pump Control ──────────────────────────────────────────────────────────
window.setMode = async function(mode) {
  try {
    const res = await fetch('/api/control/pump', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode })
    });
    const json = await res.json();
    if (json.success) updateActiveBtn(mode);
  } catch (e) { console.error('[Ctrl]', e); }
};

// ─── Table ─────────────────────────────────────────────────────────────────
function prependRow(data) {
  const tbody = document.getElementById('table-body');
  const empty = tbody.querySelector('.empty-td');
  if (empty) empty.parentElement.remove();

  const tr = document.createElement('tr');
  const ts = data.timestamp || data.created_at || new Date().toISOString();
  const mc = (data.mode || 'AUTO') === 'AUTO' ? 'auto' : 'manual';
  tr.innerHTML =
    `<td>${data.id || '—'}</td>` +
    `<td>${fmtDateTime(ts)}</td>` +
    `<td>${parseFloat(data.temperature).toFixed(1)}°C</td>` +
    `<td>${parseFloat(data.humidity).toFixed(1)}%</td>` +
    `<td>${data.soil}%</td>` +
    `<td><span class="badge badge-${data.pump ? 'on' : 'off'}">${data.pump ? 'ON' : 'OFF'}</span></td>` +
    `<td><span class="badge badge-${mc}">${data.mode || 'AUTO'}</span></td>`;
  tbody.insertBefore(tr, tbody.firstChild);
  while (tbody.rows.length > 100) tbody.deleteRow(tbody.rows.length - 1);
}

window.loadHistory = async function() {
  try {
    const res  = await fetch('/api/sensor/history?limit=60');
    const json = await res.json();
    const rows = json.data || [];

    chartEnv.data.labels = []; chartEnv.data.datasets.forEach(ds => ds.data = []);
    chartSoil.data.labels = []; chartSoil.data.datasets.forEach(ds => ds.data = []);

    const tbody = document.getElementById('table-body');
    tbody.innerHTML = '';

    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-td">Belum ada data — jalankan simulator</td></tr>';
      return;
    }

    rows.forEach(r => {
      const ts = r.created_at || new Date().toISOString();
      pushChart(chartEnv,  fmtTime(ts), r.temperature, r.humidity);
      pushChart(chartSoil, fmtTime(ts), r.soil, r.pump ? 1 : 0);
    });
    [...rows].reverse().forEach(r => prependRow(r));

    const latest = rows[rows.length - 1];
    updateCards({ ...latest, timestamp: latest.created_at });
  } catch (e) { console.error('[History]', e); }
};

// ─── Clock ─────────────────────────────────────────────────────────────────
function updateClock() {
  document.getElementById('header-time').textContent =
    new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';
}
setInterval(updateClock, 1000);

// ─── Menu Toggle ───────────────────────────────────────────────────────────
document.getElementById('menu-btn').addEventListener('click', () => {
  document.body.classList.toggle('sidebar-open');
});

// ─── Init ──────────────────────────────────────────────────────────────────
(async function() {
  updateClock();
  try {
    const res = await fetch('/api/control/pump');
    const json = await res.json();
    updateActiveBtn(json.mode || 'AUTO');
  } catch (_) {}
  await loadHistory();
})();
// Seven lit instruments on one canvas: airspeed, altitude, heading,
// vertical speed, RPM, engine heat, fuel. Needles, glow, glass — the panel
// looks flown, not drawn.
export function drawInstruments(canvas, G) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  // Panel backing.
  ctx.fillStyle = 'rgba(12,14,18,0.88)';
  roundRect(ctx, 0, 0, W, H, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,120,0.35)'; ctx.lineWidth = 1.5;
  roundRect(ctx, 1, 1, W - 2, H - 2, 10); ctx.stroke();

  const p = G.plane;
  const gauges = [
    { label: 'AIRSPEED', unit: 'KT', value: p.speed * 1.94, max: 200, red: 175, fmt: (v) => Math.round(v) },
    { label: 'ALTITUDE', unit: 'FT', value: p.y * 3.28, max: 3000, red: 2800, fmt: (v) => Math.round(v) },
    { label: 'HEADING', unit: 'DEG', value: headingDegValue(p), max: 360, red: 360, fmt: (v) => String(Math.round(v)).padStart(3, '0') },
    { label: 'VERT SPEED', unit: 'FPM', value: p.vs * 196.85, max: 2000, min: -2000, red: 1500, fmt: (v) => (v >= 0 ? '+' : '') + Math.round(v) },
    { label: 'RPM', unit: 'x100', value: 8 + p.throttle * 17, max: 27, red: 25, fmt: (v) => v.toFixed(1) },
    { label: 'ENG HEAT', unit: '°C', value: 60 + G.engineHeat * 0.9, max: 150, red: 135, fmt: (v) => Math.round(v), hot: G.engineHeat },
    { label: 'FUEL', unit: '%', value: G.fuel, max: 100, red: 100, fmt: (v) => Math.round(v) + '%' },
  ];
  const gw = W / gauges.length;
  gauges.forEach((g, i) => {
    const cx = gw * i + gw / 2;
    const cy = H / 2 - 4;
    const r = Math.min(gw / 2 - 7, 42);
    drawGauge(ctx, cx, cy, r, g);
  });
}

function headingDegValue(p) {
  let d = (-p.heading * 180) / Math.PI;
  return ((d % 360) + 360) % 360;
}

function drawGauge(ctx, cx, cy, r, g) {
  const min = g.min !== undefined ? g.min : 0;
  const frac = Math.max(0, Math.min(1, (g.value - min) / (g.max - min)));
  // Face.
  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
  grad.addColorStop(0, '#2a2e35');
  grad.addColorStop(1, '#101216');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c8a86a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  // Red arc at the top of the scale.
  const redFrom = 0.85;
  ctx.strokeStyle = '#e0402a'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 4, angleFor(redFrom), angleFor(1));
  ctx.stroke();
  // Ticks.
  ctx.strokeStyle = '#cfd6dd'; ctx.lineWidth = 1.5;
  for (let i = 0; i <= 8; i++) {
    const a = angleFor(i / 8);
    const x1 = cx + Math.cos(a) * (r - 8), y1 = cy + Math.sin(a) * (r - 8);
    const x2 = cx + Math.cos(a) * (r - 3), y2 = cy + Math.sin(a) * (r - 3);
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  // Needle.
  const na = angleFor(frac);
  const hot = g.hot !== undefined && g.hot > 70;
  ctx.strokeStyle = hot ? '#ff5a3c' : '#ffd34d';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(na) * (r - 10), cy + Math.sin(na) * (r - 10)); ctx.stroke();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.arc(cx, cy, 3, 0, Math.PI * 2); ctx.fill();
  // Digital readout + label, lit amber.
  ctx.fillStyle = hot ? '#ff8a6a' : '#ffe9a8';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(g.fmt(g.value), cx, cy + r * 0.55);
  ctx.fillStyle = '#9fb2c0';
  ctx.font = 'bold 8.5px system-ui, sans-serif';
  ctx.fillText(g.label, cx, cy + r + 13);
  ctx.fillStyle = '#6a7a88';
  ctx.font = '8px system-ui, sans-serif';
  ctx.fillText(g.unit, cx, cy + r + 23);
}

function angleFor(frac) {
  // Gauge sweep: 225° of arc, from 135° to 405° (i.e. -225°..45°).
  return Math.PI * 0.75 + frac * Math.PI * 1.5;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

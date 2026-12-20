// Minimap: the archipelago from above, with the plane, the route rings,
// the destination strip and the squall front — all live.
import { ISLANDS } from './config.js';

export function drawMinimap(canvas, G) {
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(10,24,32,0.88)';
  ctx.fillRect(0, 0, W, H);
  const world = 4600;
  const sx = (x) => ((x + world / 2) / world) * (W - 16) + 8;
  const sz = (z) => ((z + world / 2) / world) * (H - 16) + 8;

  // Sea grid.
  ctx.strokeStyle = 'rgba(120,180,200,0.18)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo((W / 4) * i, 0); ctx.lineTo((W / 4) * i, H); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, (H / 4) * i); ctx.lineTo(W, (H / 4) * i); ctx.stroke();
  }
  // Islands.
  for (const isl of ISLANDS) {
    const r = Math.max(3, (isl.r / world) * W);
    ctx.fillStyle = isl.volcano ? '#8a6a58' : '#3f8a4a';
    ctx.beginPath(); ctx.arc(sx(isl.x), sz(isl.z), r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d9c48f'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(sx(isl.x), sz(isl.z), r, 0, Math.PI * 2); ctx.stroke();
    if (isl.strip) {
      ctx.fillStyle = '#f2ead8';
      ctx.fillRect(sx(isl.x) - 4, sz(isl.z) - 1, 8, 2);
    }
  }
  // Route: rings and the line to the destination.
  ctx.strokeStyle = 'rgba(255,211,77,0.7)';
  ctx.setLineDash([4, 3]);
  ctx.beginPath();
  ctx.moveTo(sx(G.plane.x), sz(G.plane.z));
  for (const ring of G.rings) {
    if (!ring.passed) ctx.lineTo(sx(ring.x), sz(ring.z));
  }
  ctx.stroke();
  ctx.setLineDash([]);
  for (const ring of G.rings) {
    ctx.fillStyle = ring.passed ? '#7dff8a' : '#ffd34d';
    ctx.beginPath(); ctx.arc(sx(ring.x), sz(ring.z), ring.passed ? 2.5 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // Squall front: a dark band marching across.
  const fx = sx(G.weather.frontX);
  const fw = (G.weather.frontWidth / world) * W;
  ctx.fillStyle = 'rgba(40,30,60,0.55)';
  ctx.fillRect(fx - fw / 2, 0, fw, H);
  ctx.strokeStyle = '#b08aff';
  ctx.beginPath(); ctx.moveTo(fx, 0); ctx.lineTo(fx, H); ctx.stroke();
  ctx.fillStyle = '#c9b8ff';
  ctx.font = 'bold 8px system-ui, sans-serif';
  ctx.fillText('SQUALL', Math.min(W - 42, fx + 3), 12);

  // Destination flag.
  const dest = G.destIsland;
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.arc(sx(dest.x), sz(dest.z), 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.beginPath(); ctx.arc(sx(dest.x), sz(dest.z), 7, 0, Math.PI * 2); ctx.stroke();

  // The plane: a small triangle pointing along its heading.
  const px = sx(G.plane.x), py = sz(G.plane.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-G.plane.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-5, -4.5); ctx.lineTo(-5, 4.5); ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#cfe8ef';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.fillText('MINIMAP — BANDA SEA', 8, H - 6);
}

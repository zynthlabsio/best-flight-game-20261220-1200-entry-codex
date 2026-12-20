// Screens and menus: title, briefing, hangar, pause, debrief overlay.
// The DOM screens sit over the 3D view; the game keeps flying behind them.
import { hangarSummary } from './progression.js';

export function showScreen(id) {
  for (const el of document.querySelectorAll('.screen')) el.classList.add('hidden');
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
  return el;
}

export function hideScreens() {
  for (const el of document.querySelectorAll('.screen')) el.classList.add('hidden');
}

export function renderTitle(G) {
  const el = document.getElementById('screen-title');
  el.querySelector('.title-sorties').textContent =
    `${G.career.sorties.filter((s) => s.done).length}/9 sorties flown — ${G.career.mailDelivered} bags delivered`;
  el.querySelector('.title-feats').textContent =
    `Feats: ${[...G.career.feats].join(' · ') || 'none yet — the dawn is young'}`;
}

export function renderBriefing(G) {
  const s = G.sortie;
  const el = document.getElementById('screen-briefing');
  el.querySelector('.brief-name').textContent = `SORTIE ${s.no} — ${s.name}`;
  el.querySelector('.brief-route').textContent = `${G.fromName} → ${G.toName} · ${s.cargo}`;
  el.querySelector('.brief-text').textContent = s.brief;
  el.querySelector('.brief-meta').textContent =
    `Rings ${s.rings} · Squall ${Math.round(s.squall * 100)}% · Wind ${s.wind} kt · ` +
    `Time limit ${Math.floor(s.timeLimit / 60)}:${String(s.timeLimit % 60).padStart(2, '0')} · ` +
    `Alternate: ${s.altName}`;
  el.querySelector('.brief-hangar').textContent = hangarSummary(G.hangar);
  el.querySelector('.brief-weather').textContent =
    `Squall front is marching east across the route. Press on, or divert to ${s.altName} — ` +
    `landing at the alternate is safe but the mail bonus is lost.`;
}

export function renderDebrief(G, debrief) {
  const el = document.getElementById('screen-debrief');
  el.querySelector('.debrief-title').textContent =
    `WHAT HAPPENED — SORTIE ${G.sortie.no} ${G.sortie.name}`;
  el.querySelector('.debrief-outcome').textContent = G.outcomeLabel;
  el.querySelector('.debrief-lines').innerHTML =
    debrief.lines.map((l) => `<div>${l}</div>`).join('');
  el.querySelector('.debrief-timeline').innerHTML =
    debrief.timeline.map((e) => `<div><b>${e.t}</b> ${e.text}</div>`).join('');
  const log = G.career.log;
  el.querySelector('.debrief-log').innerHTML =
    log.map((l) => `<div>S${l.sortie.slice(1)} — ${l.grade || '—'} · ${l.score} pts · ${Math.round(l.time)}s · ${l.note}</div>`).join('') ||
    '<div>No sorties logged yet.</div>';
  el.querySelector('.debrief-next').textContent =
    G.career.sorties.every((x) => x.done)
      ? 'All nine sorties flown. The mail went through.'
      : 'Next: press ENTER for the next sortie, or B to re-fly this one.';
}

export function renderHangar(G) {
  const el = document.getElementById('screen-hangar');
  const list = G.hangar;
  el.querySelector('.hangar-airframes').innerHTML = list.airframes.map((a) =>
    `<div class="hangar-row ${a.id === list.airframeId ? 'sel' : ''}" data-air="${a.id}">
      <b>${a.name}</b> — ${a.role}<br><span>${a.desc}</span>
      <span class="hangar-stats">MAX ${a.maxSpeed} m/s · STALL ${a.stall} · TOUGH x${a.toughness}</span></div>`).join('');
  el.querySelector('.hangar-refits').innerHTML = list.refits.map((r) =>
    `<div class="hangar-row ${list.refitIds.has(r.id) ? 'sel' : ''}" data-refit="${r.id}">
      <b>${r.name}</b><br><span>${r.desc}</span></div>`).join('');
}

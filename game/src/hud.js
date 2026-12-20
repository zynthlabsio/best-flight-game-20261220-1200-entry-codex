// The HUD: every live number the pilot needs, in DOM so it stays crisp
// when the screenshot is shrunk. Updated once per frame from game state.
import { headingDeg } from './flightModel.js';

const $ = (id) => document.getElementById(id);

export function buildHudRefs() {
  return {
    timer: $('hud-timer'), clock: $('hud-clock'), score: $('hud-score'),
    mail: $('hud-mail'), sortieName: $('hud-sortie'),
    alt: $('hud-alt'), spd: $('hud-spd'), hdg: $('hud-hdg'), vs: $('hud-vs'),
    checklist: $('mission-checklist'), route: $('mission-route'),
    ringDist: $('mission-ring'), wind: $('mission-wind'), vis: $('mission-vis'),
    damageList: $('damage-list'), divertBox: $('divert-box'),
    divertRisk: $('divert-risk'), divertAlt: $('divert-alt'),
    fuelBar: $('fuel-bar'), fuelText: $('fuel-text'),
    radio: $('radio-feed'), banner: $('hud-banner'),
    phase: $('hud-phase'), throttle: $('hud-throttle'),
  };
}

function fmtTime(s) {
  s = Math.max(0, Math.ceil(s));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function updateHud(refs, G, dt) {
  const p = G.plane;
  const s = G.sortie;
  refs.timer.textContent = fmtTime(G.timeLeft);
  refs.timer.classList.toggle('urgent', G.timeLeft < 60);
  refs.clock.textContent = `T+${fmtTime(G.elapsed)}`;
  refs.score.textContent = `${G.score} PTS`;
  refs.mail.textContent = `${G.mailDelivered} / ${G.mailTotal} BAGS`;
  refs.sortieName.textContent = `SORTIE ${s.no} — ${s.name}`;
  refs.alt.textContent = `${Math.round(p.y * 3.28)} FT`;
  refs.spd.textContent = `${Math.round(p.speed * 1.94)} KT`;
  refs.hdg.textContent = `${String(headingDeg(p)).padStart(3, '0')}°`;
  refs.vs.textContent = `${p.vs >= 0 ? '+' : ''}${(p.vs * 196.85).toFixed(0)} FPM`;
  refs.throttle.textContent = `${Math.round(p.throttle * 100)}% THR`;
  refs.phase.textContent = G.phaseLabel;
  refs.route.textContent = `${G.fromName} → ${G.toName}`;
  refs.wind.textContent = `WIND ${Math.round(G.weather.windBase)} KT`;
  refs.vis.textContent = `VIS ${G.visibility} M`;
  const next = G.nextRing;
  refs.ringDist.textContent = next
    ? `NEXT RING ${Math.round(Math.hypot(p.x - next.x, p.y - next.y, p.z - next.z))} M`
    : 'FINAL — LAND AT ' + G.toName.toUpperCase();

  // Mission checklist: rings, fuel reserve, damage, on-time.
  const items = [
    [`Rings ${G.ringsPassed}/${G.ringsTotal}`, G.ringsPassed === G.ringsTotal],
    [`Fuel reserve ≥ 20%`, G.fuel > 20],
    [`Damage under control`, G.worstDamage < 60],
    [`On time (T-${fmtTime(G.timeLeft)})`, G.timeLeft > 0],
    [`Land at ${G.toName}`, G.landed],
  ];
  refs.checklist.innerHTML = items.map(([label, done]) =>
    `<div class="ck ${done ? 'done' : ''}">${done ? '✓' : '○'} ${label}</div>`).join('');

  // Damage panel: six parts, each a bar.
  const parts = G.damage.parts;
  refs.damageList.innerHTML = Object.entries(parts).map(([name, v]) => {
    const cls = v >= 70 ? 'crit' : v >= 40 ? 'warn' : 'ok';
    return `<div class="dmg-row"><span>${name.toUpperCase()}</span><div class="dmg-bar"><div class="dmg-fill ${cls}" style="width:${Math.min(100, v)}%"></div></div><b>${Math.round(v)}%</b></div>`;
  }).join('');

  // Divert decision: live risk of pressing on vs the safe alternate.
  const risk = Math.round(G.divertRisk * 100);
  refs.divertRisk.textContent = `${risk}% ENGINE-OUT RISK IF YOU PRESS ON`;
  refs.divertAlt.textContent = `DIVERT → ${G.altName} (${Math.round(G.altDist)} M)`;
  refs.divertBox.classList.toggle('hot', G.divertRisk > 0.45);
  refs.divertBox.classList.toggle('decided', G.diverted);

  // Fuel.
  refs.fuelBar.style.width = `${Math.max(0, G.fuel)}%`;
  refs.fuelBar.className = 'fuel-fill' + (G.fuel < 20 ? ' low' : G.fuel < 40 ? ' mid' : '');
  refs.fuelText.textContent = `FUEL ${Math.round(G.fuel)}% — ${G.fuelRange} NM RANGE`;

  // Radio feed: last four lines.
  refs.radio.innerHTML = G.radio.slice(-4).map((l) =>
    `<div class="radio-line"><b>${l.from}</b> ${l.text}</div>`).join('');

  // Warning banner.
  let banner = '';
  if (p.stalled) banner = '⚠ STALL — NOSE DOWN, POWER UP';
  else if (G.engineHeat > 85) banner = '⚠ ENGINE OVERHEAT — REDUCE POWER OR DIVERT';
  else if (G.fuel < 15) banner = '⚠ LOW FUEL — DIVERT NOW';
  else if (G.squallF > 0.55) banner = '⚠ IN THE SQUALL — VISIBILITY ' + G.visibility + ' M';
  refs.banner.textContent = banner;
  refs.banner.style.display = banner ? 'block' : 'none';
}

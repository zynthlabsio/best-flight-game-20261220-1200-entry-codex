// The WHAT HAPPENED debrief: the sortie, told back as a story with numbers.
// Grade, landing report, recorder timeline, crash cause, pilot log.
import { debriefTimeline, fmtEventTime } from './flightRecorder.js';

export function buildDebrief(G) {
  const p = G.plane;
  const lines = [];
  lines.push(`SORTIE ${G.sortie.no} — ${G.sortie.name}: ${G.fromName} → ${G.toName}`);
  lines.push(`Outcome: ${G.outcomeLabel}`);
  if (G.landingGrade) {
    lines.push(`Landing ${G.landingGrade.grade} (${G.landingGrade.score}/100) — ` +
      `touchdown ${Math.abs(G.landingGrade.vs).toFixed(1)} m/s, ` +
      `${Math.abs(G.landingGrade.centerOffset).toFixed(0)} m off centreline.`);
    for (const n of G.landingGrade.notes) lines.push('• ' + n);
  }
  if (G.crashReport) {
    lines.push(`WHAT HAPPENED: ${G.crashReport.cause}`);
    for (const f of G.crashReport.findings) lines.push('• ' + f);
  }
  lines.push(`Mail: ${G.mailDelivered}/${G.mailTotal} bags delivered. ` +
    `Score ${G.score} pts in ${Math.round(G.elapsed)}s.`);
  lines.push(`Damage: worst part ${Math.round(G.worstDamage)}%, ` +
    `fuel left ${Math.round(G.fuel)}%, engine heat peaked at ${Math.round(G.peakHeat)}%.`);
  if (G.diverted) lines.push(`Diverted to ${G.altName} — safe, at the cost of the mail bonus.`);
  if (G.throughSquall) lines.push('Flew through the squall and kept the wings level.');
  return {
    lines,
    timeline: debriefTimeline(G.recorder).map((e) => ({
      t: fmtEventTime(e.t), type: e.type, text: eventText(e),
    })),
    grade: G.landingGrade,
    crash: G.crashReport,
    score: G.score,
  };
}

function eventText(e) {
  switch (e.type) {
    case 'takeoff': return `Airborne from ${e.from}`;
    case 'ring': return `Ring ${e.n} of ${e.total} — mail route on track`;
    case 'squall-enter': return 'Entered the squall — visibility collapsing';
    case 'squall-exit': return 'Clear of the squall';
    case 'stall': return `STALL at ${Math.round(e.alt * 3.28)} ft`;
    case 'flameout': return 'ENGINE FLAME-OUT — heat killed it';
    case 'divert': return `Diverted to ${e.to}`;
    case 'damage': return `${e.part} +${e.amount}% — ${e.cause}`;
    case 'low-fuel': return 'LOW FUEL warning';
    case 'touchdown': return `Touchdown ${Math.abs(e.vs).toFixed(1)} m/s, ${Math.abs(e.offset).toFixed(0)} m off centreline`;
    case 'landing': return `Landed — grade ${e.grade}`;
    case 'impact': return `IMPACT at ${Math.round(e.speed * 1.94)} kt`;
    default: return e.type;
  }
}

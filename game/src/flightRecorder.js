// The flight recorder: every event the sortie produces, timestamped.
// The debrief and the crash investigator both read from this one log.
export function createRecorder() {
  return { events: [], startedAt: 0 };
}

export function record(recorder, type, data) {
  recorder.events.push({ t: data.t, type, ...data });
  if (recorder.events.length > 400) recorder.events.shift();
  return recorder.events[recorder.events.length - 1];
}

export function recorderSummary(recorder) {
  const ev = recorder.events;
  const byType = {};
  for (const e of ev) byType[e.type] = (byType[e.type] || 0) + 1;
  return {
    total: ev.length,
    byType,
    first: ev[0] || null,
    last: ev[ev.length - 1] || null,
  };
}

// The WHAT HAPPENED timeline: the events that matter, in order.
export function debriefTimeline(recorder) {
  const interesting = new Set([
    'takeoff', 'ring', 'squall-enter', 'squall-exit', 'stall', 'flameout',
    'divert', 'damage', 'low-fuel', 'landing', 'impact', 'touchdown',
  ]);
  return recorder.events.filter((e) => interesting.has(e.type));
}

export function fmtEventTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `T+${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

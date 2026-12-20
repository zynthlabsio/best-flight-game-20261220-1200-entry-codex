// The crash investigator: reads the flight recorder and names the cause.
// A crash must read as what happened — never just "you crashed".
export function investigateCrash(recorder, finalState) {
  const events = recorder.events;
  const last = (type) => {
    for (let i = events.length - 1; i >= 0; i--) if (events[i].type === type) return events[i];
    return null;
  };
  const impact = last('impact') || last('crash');
  const stall = last('stall');
  const flameout = last('flameout');
  const squallEntry = last('squall-enter');

  const findings = [];
  let cause = 'Unknown — the recorder stopped before it could say.';
  let verdict = 'LOST';

  if (flameout && impact && flameout.t > (impact.t - 12)) {
    cause = `Engine flame-out inside the squall at ${Math.round(flameout.alt * 3.28)} ft — heat hit ${Math.round(flameout.heat)}% after pressing on with the filter clogged. No power, no options.`;
    findings.push('The squall cooked the engine. Diverting, or fitting the Squall Filter, would have kept it alive.');
    verdict = 'ENGINE-OUT IN SQUALL';
  } else if (stall && impact && stall.t > (impact.t - 8)) {
    cause = `Stall at ${Math.round(stall.alt * 3.28)} ft, ${Math.round(stall.speed * 1.94)} kt — the wing quit flying on final and the nose dropped into the ground.`;
    findings.push('Keep the speed up on final. Flaps help, but they do not repeal the stall.');
    verdict = 'STALL ON FINAL';
  } else if (impact && impact.vs !== undefined && Math.abs(impact.vs) > 6) {
    cause = `Flew into the ground at ${Math.round(Math.abs(impact.vs) * 196.85)} fpm — a controlled flight into terrain, ${Math.round(impact.alt * 3.28)} ft up and descending fast.`;
    findings.push('Watch the altimeter in the squall. The sea is always exactly where the chart says it is.');
    verdict = 'CONTROLLED FLIGHT INTO TERRAIN';
  } else if (impact && impact.ground === 'volcano') {
    cause = 'Flew into the side of Gunung Api. The volcano does not move for mail planes.';
    findings.push('Give the cone a wide berth. Ash and rock both end sorties.');
    verdict = 'VOLCANO STRIKE';
  } else if (impact) {
    cause = `Impact at ${Math.round(impact.speed * 1.94)} kt, ${Math.round(impact.alt * 3.28)} ft. The recorder shows the last seconds were a fight the pilot was losing.`;
    findings.push('Slow down, level out, and live to fly the next sortie.');
    verdict = 'IMPACT';
  }
  if (finalState.fuel <= 0.5) {
    findings.push('The tanks were dry. Fuel planning is not optional on the triangle.');
  }
  if (squallEntry && !finalState.diverted) {
    findings.push(`Entered the squall at T+${Math.round(squallEntry.t)}s and pressed on. The divert call was there.`);
  }
  return { cause, findings, verdict, at: impact ? impact.t : 0 };
}

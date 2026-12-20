// Graded landings: touchdown vertical speed, centreline offset, flare,
// speed. The grade is the number the pilot chases.
export function gradeLanding(td) {
  // td: { vs (m/s, negative), centerOffset (m), speed (m/s), flared (bool),
  //        onStrip (bool), gearDown (bool), squallF }
  const vsScore = scoreVs(Math.abs(td.vs));
  const clScore = scoreCentreline(Math.abs(td.centerOffset));
  const spScore = scoreSpeed(td.speed);
  const flareBonus = td.flared ? 5 : 0;
  const stripBonus = td.onStrip ? 10 : -40;
  const total = Math.max(0, Math.min(100,
    vsScore * 0.45 + clScore * 0.25 + spScore * 0.2 + flareBonus + stripBonus));
  const grade = total >= 90 ? 'S' : total >= 75 ? 'A' : total >= 60 ? 'B'
    : total >= 45 ? 'C' : 'D';
  const notes = [];
  if (Math.abs(td.vs) <= 1.2) notes.push('Greased it — barely a kiss.');
  else if (Math.abs(td.vs) <= 2.5) notes.push('Firm but fair touchdown.');
  else notes.push('Hard touchdown — the gear felt that one.');
  if (Math.abs(td.centerOffset) <= 4) notes.push('Dead on the centreline.');
  else if (Math.abs(td.centerOffset) <= 12) notes.push('A little off centreline.');
  else notes.push('Way off centreline — lucky the strip is wide.');
  if (!td.flared) notes.push('No flare — flew it onto the ground.');
  if (!td.onStrip) notes.push('OFF THE STRIP — that was a field, not a runway.');
  if (!td.gearDown) notes.push('Gear up. The belly will remember this.');
  return { score: Math.round(total), grade, notes, vs: td.vs, centerOffset: td.centerOffset };
}

function scoreVs(v) {
  if (v <= 1.2) return 100;
  if (v <= 2.5) return 88;
  if (v <= 3.5) return 70;
  if (v <= 5) return 45;
  return 15;
}

function scoreCentreline(d) {
  if (d <= 3) return 100;
  if (d <= 8) return 85;
  if (d <= 14) return 60;
  if (d <= 22) return 30;
  return 5;
}

function scoreSpeed(s) {
  // Sweet spot: 28–40 m/s on touchdown.
  if (s >= 26 && s <= 42) return 100;
  if (s >= 20 && s <= 50) return 75;
  return 40;
}

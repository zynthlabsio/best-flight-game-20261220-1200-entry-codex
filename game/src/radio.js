// Radio chatter: the towers talk, the pilot answers. Short, local, in
// character — Banda tower, Run strip, the mail office, and the weather man.
const LINES = {
  takeoff: [
    ['BANDA TWR', 'Mail 7, winds 240 at 8, runway clear. Mail must go through.'],
    ['MAIL OFFICE', 'Twelve bags aboard, pilot. Run is waiting on the nutmeg letters.'],
  ],
  ring: [
    ['BANDA TWR', 'Ring in sight, Mail 7. Keep her steady.'],
    ['RUN STRIP', 'We see you on the water, Mail 7. Strip is yours.'],
  ],
  squallEnter: [
    ['WEATHER', 'Squall line moving east, tops at 4,000. It is eating the route.'],
    ['BANDA TWR', 'Mail 7, the front is on your nose. Divert to Ai if she gets heavy.'],
  ],
  squallExit: [
    ['BANDA TWR', 'You are through it, Mail 7. The sky ahead is clean.'],
  ],
  divert: [
    ['BANDA TWR', 'Divert approved, Mail 7. The mail can wait a day. You cannot.'],
    ['AI STRIP', 'Ai strip standing by. Grass is dry, wind is kind.'],
  ],
  lowFuel: [
    ['MAIL OFFICE', 'Mail 7, your fuel math is getting thin. Do not be a hero.'],
  ],
  flameout: [
    ['BANDA TWR', 'Mail 7, say again? ... Mail 7, do you read?'],
  ],
  stall: [
    ['BANDA TWR', 'Mail 7, nose down! Nose down, power up!'],
  ],
  landing: [
    ['RUN STRIP', 'Wheels down, Mail 7. The letters are home. Coffee is on.'],
    ['BANDA TWR', 'Mail 7 down safe. That is how you fly a dawn.'],
  ],
  crash: [
    ['BANDA TWR', 'Mail 7, do you read? ... Any station, Mail 7 is down.'],
  ],
  idle: [
    ['WEATHER', 'Dawn over the Banda Sea: scattered squall, light ash off Api.'],
    ['MAIL OFFICE', 'Twenty-six bags by Friday, if the weather holds.'],
    ['HATTA', 'Hatta strip reports coral dry, winds light.'],
  ],
};

export function radioSay(G, key, force) {
  const lines = LINES[key] || LINES.idle;
  const line = lines[Math.floor(Math.random() * lines.length)];
  G.radio.push({ from: line[0], text: line[1] });
  if (G.radio.length > 30) G.radio.shift();
  return line;
}

// Occasional idle chatter so the feed never sits empty.
export function radioIdleTick(G, dt) {
  G.radioTimer = (G.radioTimer || 0) + dt;
  if (G.radioTimer > 14 + Math.random() * 8) {
    G.radioTimer = 0;
    radioSay(G, 'idle');
  }
}

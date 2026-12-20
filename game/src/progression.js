// Progression: three airframes, twelve refits, feats. The hangar is the
// reward for flying well — every refit changes a number the pilot feels.
import { AIRFRAMES, REFITS } from './config.js';

export function createHangar() {
  return {
    airframeId: 'cenderawasih',
    refitIds: new Set(['stol-kit']), // the fleet fits STOL as standard
  };
}

export function listAirframes() { return AIRFRAMES; }
export function listRefits() { return REFITS; }

export function selectAirframe(hangar, id) {
  if (AIRFRAMES.some((a) => a.id === id)) hangar.airframeId = id;
  return hangar.airframeId;
}

export function toggleRefit(hangar, id) {
  if (!REFITS.some((r) => r.id === id)) return false;
  if (hangar.refitIds.has(id)) hangar.refitIds.delete(id);
  else hangar.refitIds.add(id);
  return hangar.refitIds.has(id);
}

export function currentAirframe(hangar) {
  return AIRFRAMES.find((a) => a.id === hangar.airframeId) || AIRFRAMES[1];
}

export function activeRefits(hangar) {
  // hangar.refits is the catalog array (set by main.js for the hangar
  // screen); the fitted ids live in hangar.refitIds.
  return REFITS.filter((r) => hangar.refitIds.has(r.id));
}

// Short human line for the briefing screen.
export function hangarSummary(hangar) {
  const a = currentAirframe(hangar);
  const refs = activeRefits(hangar).map((r) => r.name).join(', ') || 'none';
  return `${a.name} — ${a.role}. Refits fitted: ${refs}.`;
}

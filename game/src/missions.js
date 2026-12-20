// The career: nine sorties, the pilot log, mail delivered, feats.
// One sortie at a time; finishing one unlocks the next.
import { SORTIES, islandById } from './config.js';

export function createCareer() {
  return {
    sorties: SORTIES.map((s) => ({ id: s.id, done: false, bestGrade: null, bestScore: 0 })),
    mailDelivered: 0,
    mailTotal: 0,
    feats: new Set(),
    log: [], // { sortie, grade, score, time, landed, note }
    current: 0,
  };
}

export function currentSortie(career) {
  return SORTIES[Math.min(career.current, SORTIES.length - 1)];
}

export function completeSortie(career, sortieId, result) {
  const rec = career.sorties.find((s) => s.id === sortieId);
  if (rec) {
    rec.done = true;
    if (result.score > rec.bestScore) { rec.bestScore = result.score; rec.bestGrade = result.grade; }
  }
  career.mailDelivered += result.mailDelivered;
  career.mailTotal += result.mailTotal;
  career.log.push({
    sortie: sortieId, grade: result.grade, score: result.score,
    time: result.time, landed: result.landed, note: result.note,
  });
  if (result.mailDelivered > 0) career.feats.add('first-mail');
  if (result.landed && result.damage === 0) career.feats.add('no-scratch');
  if (result.diverted && result.landed) career.feats.add('divert-wise');
  if (result.throughSquall) career.feats.add('squall-rider');
  if (result.touchdownVs !== null && result.touchdownVs < 1.2) career.feats.add('greased');
  if (career.sorties.every((s) => s.done)) career.feats.add('nine-alive');
  career.current = Math.min(career.current + 1, SORTIES.length - 1);
  return rec;
}

export function sortieRoute(sortie) {
  const from = islandById(sortie.from);
  const to = islandById(sortie.to);
  return { from, to };
}

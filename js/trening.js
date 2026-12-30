// Treningsøkter. Ren regning, ingen skjerm eller lagring
// MET for rolig, middels og hard innsats. Kilde: 2024 Adult Compendium of Physical Activities (pacompendium.com)
import { flytt, fraKey } from './beregn.js';

export const OKTER = [
  ['gatur', 'Gåtur', 3.5, 3.8, 4.8],
  ['fjelltur', 'Tur i terreng', 3.8, 5.3, 7.8],
  ['loping', 'Løping', 7.5, 8.5, 10.5],
  ['sykling', 'Sykling', 4, 6.8, 8],
  ['elsykkel', 'Elsykkel', 4, 6, 6.8],
  ['styrke', 'Styrketrening', 3, 3.5, 6],
  ['svomming', 'Svømming', 4.8, 5.8, 9.8],
  ['langrenn', 'Langrenn', 6.8, 8.5, 11.3],
  ['alpint', 'Alpint (tid i bakken)', 4.3, 6.3, 8],
  ['yoga', 'Yoga', 2.3, 2.7, 4],
  ['fotball', 'Fotball', 3.5, 7, 9.5],
  ['annet', 'Annet', 3.5, 5.5, 7.8],
];
export const INNSATS = ['Rolig', 'Middels', 'Hard'];

// Bare det økta gir ut over hvile (MET − 1). Hvilen ligger alt i dagsforbruket
export function oktKcal(type, innsats, min, kg) {
  const met = OKTER.find(o => o[0] === type)?.[2 + innsats];
  return met && min > 0 && kg > 0 ? Math.round((met - 1) * kg * min / 60) : 0;
}

export const oktSum = rader => rader.reduce((s, r) => ({ min: s.min + r.min, kcal: s.kcal + r.kcal }), { min: 0, kcal: 0 });

// De siste ulike øktene, nyeste først
export function sisteOkter(trening, antall = 3) {
  const sett = new Set(), ut = [];
  for (const d of Object.keys(trening).sort().reverse()) for (const r of [...trening[d]].reverse()) {
    const n = [r.type, r.navn, r.innsats, r.min].join('|');
    if (!sett.has(n)) { sett.add(n); ut.push(r); if (ut.length >= antall) return ut; }
  }
  return ut;
}

/* Uker går fra mandag til søndag */
export const ukestart = d => flytt(d, -((fraKey(d).getDay() + 6) % 7));
export function uke(trening, start) {
  const slutt = flytt(start, 6);
  const rader = Object.keys(trening).filter(d => d >= start && d <= slutt).sort().flatMap(d => trening[d].map(r => ({ ...r, d })));
  return { start, slutt, rader, okter: rader.length, ...oktSum(rader) };
}
// Denne uka først, bakover til første økt, men høyst antall uker. Tomme uker blir med
export function uker(trening, idag, antall = 8) {
  const forste = Object.keys(trening).filter(d => trening[d].length).sort()[0] ?? idag, ut = [];
  for (let s = ukestart(idag); ut.length < antall && (!ut.length || s >= ukestart(forste)); s = flytt(s, -7)) ut.push(uke(trening, s));
  return ut;
}
export const gyldigUkemal = m => ['min', 'okter'].includes(m?.type) && Number.isInteger(m.antall) && m.antall >= 1 && m.antall <= (m.type === 'min' ? 5000 : 30);

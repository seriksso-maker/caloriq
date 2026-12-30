// All lagring. Alt ligger på telefonen, med én nøkkel per bruker.
// Den første brukeren har nøkkelen fra da appen het Matvekt. Den vises aldri, og byttes den, forsvinner loggen.
// Nye brukere får «matvekt-<id>». Navnene og hvem som er aktiv ligger for seg i caloriq-brukere
import { gyldigUkemal } from './trening.js';
import { gyldigPaaminnelse } from './paaminnelse.js';

const REGISTER = 'caloriq-brukere';
const nokkel = id => id === '1' ? 'matvekt' : 'matvekt-' + id;
export const tom = () => ({ v: 1, profil: null, vekter: [], midjer: [], brystmal: [], logg: {}, trening: {}, ukemal: null, paaminnelse: null, varer: {}, sistKopi: null, kopiUtsatt: null });

function lesRegister() {
  let r = null; const liste = [];
  try { r = JSON.parse(localStorage.getItem(REGISTER)); } catch { /* bygges opp igjen under */ }
  for (const b of Array.isArray(r?.liste) ? r.liste : []) if (typeof b?.id === 'string' && typeof b.navn === 'string' && !liste.some(x => x.id === b.id)) liste.push({ id: b.id, navn: b.navn });
  // Data uten navn skal aldri bli usynlige, heller ikke om registeret er borte
  try {
    const ider = Object.keys(localStorage).filter(k => k === 'matvekt' || k.startsWith('matvekt-')).map(k => k === 'matvekt' ? '1' : k.slice(8)).sort();
    for (const id of ider) if (!liste.some(b => b.id === id)) liste.push({ id, navn: ledigNavn(liste) });
  } catch { /* lagringen er sperret */ }
  if (!liste.length) liste.push({ id: '1', navn: 'Bruker 1' });
  return { liste, aktiv: liste.some(b => b.id === r?.aktiv) ? r.aktiv : liste[0].id };
}
function ledigNavn(liste) { let n = liste.length + 1; while (liste.some(b => b.navn === 'Bruker ' + n)) n++; return 'Bruker ' + n; }
const skrivRegister = r => { try { localStorage.setItem(REGISTER, JSON.stringify(r)); return true; } catch { return false; } };

let aktiv = lesRegister().aktiv;
export const brukere = () => lesRegister().liste.map(b => ({ ...b, aktiv: b.id === aktiv }));
export const brukernavn = () => brukere().find(b => b.aktiv)?.navn ?? 'Bruker 1';

export function les() {
  try {
    const d = JSON.parse(localStorage.getItem(nokkel(aktiv)));
    return d?.v ? { ...tom(), ...d } : tom();
  } catch { return tom(); }
}
export function skriv(d) {
  try { localStorage.setItem(nokkel(aktiv), JSON.stringify(d)); return true; } catch { return false; }
}
export function velg(id) {
  const r = lesRegister(); if (!r.liste.some(b => b.id === id)) return false;
  aktiv = id; skrivRegister({ ...r, aktiv }); return true;
}
export function navngi(navn) {
  const r = lesRegister(), b = r.liste.find(x => x.id === aktiv); if (!b || !navn) return;
  b.navn = navn; skrivRegister({ ...r, aktiv });
}
// Lagrer den nye brukeren før den blir aktiv. Går det galt, er alt som før
export function nyBruker(d, navn) {
  const r = lesRegister(), id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  try { localStorage.setItem(nokkel(id), JSON.stringify(d)); } catch { return false; }
  if (!skrivRegister({ liste: [...r.liste, { id, navn: navn || ledigNavn(r.liste) }], aktiv: id })) { localStorage.removeItem(nokkel(id)); return false; }
  aktiv = id; return true;
}
// Sletter bare den aktive brukeren, og går til en av de andre
export function slett() {
  try { localStorage.removeItem(nokkel(aktiv)); } catch {}
  const r = lesRegister(), liste = r.liste.filter(b => b.id !== aktiv);
  if (liste.length) { aktiv = liste[0].id; skrivRegister({ liste, aktiv }); }
  else { aktiv = '1'; try { localStorage.removeItem(REGISTER); } catch {} }
  return les();
}

// Hvilket kamera skanneren skal bruke. Gjelder bare denne telefonen, så det blir ikke med i kopien
export const kameraId = {
  les: () => { try { return localStorage.getItem('caloriq-kamera'); } catch { return null; } },
  skriv: id => { try { localStorage.setItem('caloriq-kamera', id); } catch {} },
};

// Utseendet. Gjelder også bare denne telefonen
export const STILER = [['bento', 'Bento'], ['luft', 'Luft']];
export const stil = {
  les: () => { try { const s = localStorage.getItem('caloriq-stil'); return STILER.some(x => x[0] === s) ? s : 'bento'; } catch { return 'bento'; } },
  skriv: s => { try { localStorage.setItem('caloriq-stil', s); return true; } catch { return false; } },
};

const erTall = x => typeof x === 'number' && Number.isFinite(x);
const DATO = /^\d{4}-\d\d-\d\d$/;
const obj = x => x && typeof x === 'object' && !Array.isArray(x);
export function lesKopi(tekst) { // kaster feil hvis fila ikke er en kopi herfra
  const d = JSON.parse(tekst);
  const ok = obj(d) && d.v === 1 && Array.isArray(d.vekter) && obj(d.logg) && obj(d.varer)
    && d.vekter.every(v => DATO.test(v?.d) && erTall(v.kg))
    && Object.entries(d.logg).every(([k, r]) => DATO.test(k) && Array.isArray(r) && r.every(e => obj(e) && erTall(e.kcal)))
    // Kopier fra før midje- og brystmålet kom, mangler feltene
    && [d.midjer, d.brystmal].every(l => l === undefined || (Array.isArray(l) && l.every(m => DATO.test(m?.d) && erTall(m.cm))))
    // Kopier fra før treningen kom, mangler feltet
    && (d.trening === undefined || (obj(d.trening) && Object.entries(d.trening).every(([k, r]) => DATO.test(k) && Array.isArray(r) && r.every(e => obj(e) && erTall(e.min) && erTall(e.kcal) && [0, 1, 2].includes(e.innsats)))))
    && (d.ukemal == null || gyldigUkemal(d.ukemal))
    && [d.sistKopi, d.kopiUtsatt].every(x => x == null || DATO.test(x))
    && (d.paaminnelse == null || gyldigPaaminnelse(d.paaminnelse))
    && Object.values(d.varer).every(v => obj(v) && obj(v.per100) && Array.isArray(v.porsjoner))
    && (d.profil === null || (obj(d.profil) && ['fodt', 'hoyde', 'malvekt', 'aktivitet', 'tempo'].every(k => erTall(d.profil[k])) && ['mann', 'kvinne'].includes(d.profil.kjonn)));
  if (!ok) throw new Error('Ikke en CALORIQ-kopi');
  return { ...tom(), ...d };
}

// All lagring. Alt ligger på telefonen, under én nøkkel.
// Nøkkelen er fra da appen het Matvekt. Den vises aldri, og byttes den, forsvinner loggen
import { gyldigUkemal } from './trening.js';

const NOKKEL = 'matvekt';
const tom = () => ({ v: 1, profil: null, vekter: [], logg: {}, trening: {}, ukemal: null, varer: {}, sistKopi: null });

export function les() {
  try {
    const d = JSON.parse(localStorage.getItem(NOKKEL));
    return d?.v ? { ...tom(), ...d } : tom();
  } catch { return tom(); }
}
export function skriv(d) {
  try { localStorage.setItem(NOKKEL, JSON.stringify(d)); return true; } catch { return false; }
}
export const slett = () => { try { localStorage.removeItem(NOKKEL); } catch {} return tom(); };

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
    // Kopier fra før treningen kom, mangler feltet
    && (d.trening === undefined || (obj(d.trening) && Object.entries(d.trening).every(([k, r]) => DATO.test(k) && Array.isArray(r) && r.every(e => obj(e) && erTall(e.min) && erTall(e.kcal) && [0, 1, 2].includes(e.innsats)))))
    && (d.ukemal == null || gyldigUkemal(d.ukemal))
    && Object.values(d.varer).every(v => obj(v) && obj(v.per100) && Array.isArray(v.porsjoner))
    && (d.profil === null || (obj(d.profil) && ['fodt', 'hoyde', 'malvekt', 'aktivitet', 'tempo'].every(k => erTall(d.profil[k])) && ['mann', 'kvinne'].includes(d.profil.kjonn)));
  if (!ok) throw new Error('Ikke en CALORIQ-kopi');
  return { ...tom(), ...d };
}

// Ren regning, ingen skjerm eller lagring. Testes med: node --test
export const KCAL_PER_KG = 7700; // tommelfingerregel for energien i 1 kg kroppsvekt
export const GOLV = { mann: 1500, kvinne: 1200 }; // appen foreslår aldri et lavere dagsmål
// Hverdagen uten trening. Treningsøkter trekkes fra for seg, se dagsregnskap()
export const AKTIVITET = [
  [1.2, 'Lite: mest sitting'],
  [1.375, 'Lett: en del gåing'],
  [1.55, 'Middels: mye på beina'],
  [1.725, 'Høy: hardt fysisk arbeid'],
];
export const TEMPO = [0.25, 0.5, 0.75, 1];

export const dagKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const fraKey = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const flytt = (k, n) => { const d = fraKey(k); d.setDate(d.getDate() + n); return dagKey(d); };
export const dagerMellom = (a, b) => Math.round((fraKey(b) - fraKey(a)) / 864e5);

export function tall(s) { // «72,5» → 72.5. Tomt eller ugyldig → null
  const t = String(s ?? '').replace(/\s/g, '').replace(',', '.');
  return /^\d*\.?\d+$|^\d+\.$/.test(t) ? Number(t) : null;
}

export const minMalvekt = hoyde => Math.ceil(18.5 * (hoyde / 100) ** 2 * 10) / 10;

// Mifflin-St Jeor (1990) ganger aktivitetsfaktor
export function forbruk(p, kg, ar = new Date().getFullYear()) {
  const bmr = 10 * kg + 6.25 * p.hoyde - 5 * (ar - p.fodt) + (p.kjonn === 'mann' ? 5 : -161);
  return bmr * p.aktivitet;
}

export function plan(p, kg) {
  const tdee = forbruk(p, kg);
  if (kg <= p.malvekt) return { tdee, kcal: Math.round(tdee / 10) * 10, tempo: 0, iMal: true, golv: false };
  const tempo = Math.min(p.tempo, kg * 0.01); // aldri mer enn 1 % av kroppsvekta i uka
  const onsket = tdee - tempo * KCAL_PER_KG / 7;
  const golv = GOLV[p.kjonn];
  const kcal = Math.round(Math.max(onsket, Math.min(golv, tdee)) / 10) * 10;
  return { tdee, kcal, tempo: Math.max(0, (tdee - kcal) * 7 / KCAL_PER_KG), iMal: false, golv: onsket < golv };
}

// Går dag for dag, siden forbruket synker når vekta gjør det. null = kommer ikke fram på 5 år
export function dagerTilMal(p, kg) {
  for (let d = 0; d <= 1825; d++) {
    if (kg <= p.malvekt) return d;
    const r = plan(p, kg);
    if (r.tempo < 0.02) return null;
    kg -= r.tempo / 7;
  }
  return null;
}

// Snitt av veiingene de siste 7 dagene før siste veiing. Demper svingninger fra dag til dag
export function trend(vekter, i = vekter.length - 1) {
  if (i < 0) return null;
  const fra = flytt(vekter[i].d, -6);
  const s = vekter.slice(0, i + 1).filter(v => v.d >= fra);
  return s.reduce((a, v) => a + v.kg, 0) / s.length;
}

// Trening trekkes fra det som er spist den dagen
export function dagsregnskap(spist, trent, mal) {
  const netto = spist - trent;
  return { netto, igjen: Math.round(mal - netto), andel: Math.max(0, netto / mal) };
}

export const NARING = ['kcal', 'p', 'k', 'f'];
export function mengde(per100, gram) {
  return Object.fromEntries(NARING.map(n => [n, (per100[n] ?? 0) * gram / 100]));
}
export function sum(rader) {
  const s = { kcal: 0, p: 0, k: 0, f: 0 };
  for (const r of rader) for (const n of NARING) s[n] += r[n] || 0;
  return s;
}

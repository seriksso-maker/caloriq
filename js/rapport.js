// Ukesrapporten. Ren regning, ingen skjerm eller lagring
import { flytt, fraKey, dagerMellom, plan, trend, sum } from './beregn.js';
import { ukestart, uke, oktSum } from './trening.js';

// Ukenummer etter ISO: uke 1 er uka med 4. januar
export const ukenr = d => { const s = ukestart(d), ar = fraKey(flytt(s, 3)).getFullYear(); return 1 + Math.round(dagerMellom(ukestart(`${ar}-01-04`), s) / 7); };

// Mål i centimeter. liste er navnet på lista i lageret, med rader på formen { d, cm }
export const OMKRETS = [{ id: 'midje', liste: 'midjer', navn: 'Midje', ord: 'midjemål' }, { id: 'bryst', liste: 'brystmal', navn: 'Bryst', ord: 'brystmål' }];
const hver = f => Object.fromEntries(OMKRETS.map(o => [o.id, f(o)]));

const en = x => Math.round(x * 10) / 10;
const snitt = l => l.reduce((a, b) => a + b, 0) / l.length;
// Snittet av målingene i uka, mot snittet i den siste uka før som har en måling
function maaling(rader, felt, start) {
  const i = s => rader.filter(r => r.d >= s && r.d <= flytt(s, 6)).map(r => r[felt]), denne = i(start);
  const siste = rader.filter(r => r.d < start).map(r => r.d).sort().at(-1), forUke = siste ? ukestart(siste) : null;
  const naa = denne.length ? en(snitt(denne)) : null, for_ = forUke ? en(snitt(i(forUke))) : null;
  return { naa, antall: denne.length, for: for_, forUke, endring: naa == null || for_ == null ? null : en(naa - for_) };
}

// Bare dager med mat teller i snittet. Dagen i dag er ikke ferdig, og holdes utenfor
function mat(D, start, idag) {
  const slutt = flytt(start, 6), dager = Array.from({ length: 7 }, (_, i) => flytt(start, i)).filter(d => d < idag && D.logg[d]?.length);
  // Dagsmålet lagres ikke per dag. Det regnes av vekta den uka og innstillingene brukeren har nå
  const kg = trend(D.vekter.filter(v => v.d <= slutt)) ?? D.profil.startvekt, mal = plan(D.profil, kg).kcal;
  if (!dager.length) return { dager: 0, mal };
  const s = dager.map(d => { const n = sum(D.logg[d]), trent = oktSum(D.trening[d] || []).kcal; return { ...n, trent, netto: n.kcal - trent }; }), av = n => snitt(s.map(x => x[n]));
  return { dager: dager.length, mal, spist: av('kcal'), trent: av('trent'), netto: av('netto'), p: av('p'), k: av('k'), f: av('f'), innenfor: s.filter(x => Math.round(x.netto) <= mal).length };
}

export function rapport(D, start, idag) {
  const trening = uke(D.trening, start);
  return { nr: ukenr(start), start, slutt: trening.slutt, paagaar: trening.slutt >= idag, vekt: maaling(D.vekter, 'kg', start), ...hver(o => maaling(D[o.liste], 'cm', start)),
    mat: mat(D, start, idag), trening, ukemal: D.ukemal };
}

// Mandagen i den første uka med noe i
export function forsteUke(D, idag) {
  const d = [D.vekter, ...OMKRETS.map(o => D[o.liste])].flat().map(x => x.d).concat(...[D.logg, D.trening].map(o => Object.keys(o).filter(k => o[k].length)), idag).sort()[0];
  return ukestart(d);
}

// Hva som ikke er målt denne uka
export const mangler = (D, idag) => ({ vekt: !D.vekter.some(v => v.d >= ukestart(idag)), ...hver(o => !D[o.liste].some(v => v.d >= ukestart(idag))) });
// { vekt: true, bryst: true } → «vekt og brystmål»
export function ramse(m) {
  const l = [m.vekt && 'vekt', ...OMKRETS.map(o => m[o.id] && o.ord)].filter(Boolean);
  return l.length > 1 ? `${l.slice(0, -1).join(', ')} og ${l.at(-1)}` : l[0] ?? '';
}
export const gyldigOmkrets = cm => cm != null && cm >= 40 && cm <= 250;

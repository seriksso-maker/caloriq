// Matvarer: Matvaretabellen (ligger i appen), Open Food Facts (nett) og egne varer
import { vurder } from './renhet.js';

let tabell = null;

export async function lastTabell() {
  if (tabell) return tabell;
  const r = await fetch('data/matvarer.json');
  if (!r.ok) throw new Error('Fant ikke matvarelista');
  tabell = (await r.json()).map(([id, navn, kcal, p, k, f, , porsjoner, synonym]) => ({
    id: 'mt:' + id, navn, merke: '', per100: { kcal, p, k, f }, porsjoner, enhet: 'g', kilde: 'Matvaretabellen',
    sok: norm(navn + ' ' + synonym),
  }));
  return tabell;
}

export const norm = s => String(s).toLowerCase().replace(/[^\p{L}\p{N}%]+/gu, ' ').trim();

export function finn(liste, q, maks = 40) {
  const ord = norm(q).split(' ').filter(Boolean);
  if (!ord.length) return [];
  const treff = [];
  for (const v of liste) {
    const s = v.sok ?? norm(`${v.navn} ${v.merke}`);
    const deler = s.split(' ');
    let poeng = 0;
    const alle = ord.every(o => {
      if (deler[0] === o) poeng += 6;
      else if (deler.includes(o)) poeng += 4;
      else if (deler.some(d => d.startsWith(o))) poeng += 2;
      else return s.includes(o);
      return true;
    });
    if (alle) treff.push([poeng - s.length / 60, v]);
  }
  return treff.sort((a, b) => b[0] - a[0]).slice(0, maks).map(t => t[1]);
}

// Kontrollsiffer for EAN-8, UPC-A og EAN-13. Fanger feillesinger
export function gyldigKode(kode) {
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(kode)) return false;
  const s = [...kode].map(Number), siste = s.pop();
  const sumv = s.reverse().reduce((a, n, i) => a + n * (i % 2 ? 1 : 3), 0);
  return (10 - sumv % 10) % 10 === siste;
}
export const normKode = k => { k = String(k).replace(/\D/g, ''); return k.length === 12 ? '0' + k : k; };
// EAN-13 som starter på 2 er butikkens egne koder (løsvekt o.l.) og finnes ikke i åpne baser
export const butikkode = k => k.length === 13 && k[0] === '2';

const n = v => { const x = typeof v === 'string' ? parseFloat(v) : v; return Number.isFinite(x) && x >= 0 ? x : null; };
const r1 = x => x == null ? null : Math.round(x * 10) / 10;

export function fraOff(prod) {
  const u = prod.nutriments || {};
  let kcal = n(u['energy-kcal_100g']);
  if (kcal == null) { const kj = n(u['energy-kj_100g']) ?? n(u.energy_100g); if (kj != null) kcal = kj / 4.184; }
  if (kcal > 950) kcal = null; // rent fett er ca. 900, så dette er en tastefeil i basen
  const porsjon = n(prod.serving_quantity), pakke = n(prod.product_quantity);
  const porsjoner = [];
  if (porsjon > 0) porsjoner.push(['Porsjon', porsjon]);
  if (pakke > 0 && pakke <= 2000 && pakke !== porsjon) porsjoner.push(['Hele pakka', pakke]);
  const kode = normKode(prod.code || '');
  return {
    id: 'ean:' + kode, kode,
    navn: String(prod.product_name_nb || prod.product_name_no || prod.product_name || '').trim(),
    merke: String(Array.isArray(prod.brands) ? prod.brands[0] : prod.brands || '').split(',')[0].trim(),
    per100: { kcal: kcal == null ? null : Math.round(kcal), p: r1(n(u.proteins_100g)), k: r1(n(u.carbohydrates_100g)), f: r1(n(u.fat_100g)) },
    porsjoner, enhet: /^(ml|cl|dl|l)$/i.test(prod.product_quantity_unit || '') ? 'ml' : 'g',
    kilde: 'Open Food Facts',
  };
}

const OFF = 'https://world.openfoodfacts.org';
const FELT = 'code,product_name,product_name_no,product_name_nb,brands,nutriments,serving_quantity,product_quantity,product_quantity_unit';
const APP = 'app_name=CALORIQ&app_version=1.0';

async function hent(url) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try { return await fetch(url, { signal: c.signal }); } finally { clearTimeout(t); }
}

// Gir varen, eller null når basen ikke har den. Kaster feil når nettet svikter
async function offProdukt(kode, felt) {
  const r = await hent(`${OFF}/api/v2/product/${kode}.json?fields=${felt}&${APP}`);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json();
  return j.product && j.status !== 0 ? { ...j.product, code: kode } : null;
}
export async function offKode(kode) { const p = await offProdukt(kode, FELT); return p && fraOff(p); }

// Til «Er maten ren?». Gir både varen, så den kan loggføres etterpå, og vurderingen
export async function offRen(kode) {
  const p = await offProdukt(kode, FELT + ',nova_group,additives_n,additives_tags,ingredients_n,unknown_ingredients_n,categories_tags');
  return p && { vare: fraOff(p), ren: vurder(p) };
}

// Maks 10 søk i minuttet hos Open Food Facts: kall bare når brukeren trykker på søk
export async function offSok(q) {
  const r = await hent(`${OFF}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&fields=${FELT}&${APP}`);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return ((await r.json()).products || []).map(fraOff).filter(v => v.navn && v.kode && v.per100.kcal != null);
}

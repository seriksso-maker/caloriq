import test from 'node:test';
import assert from 'node:assert/strict';
import { plan, dagerTilMal, forbruk, minMalvekt, tall, trend, mengde, flytt, dagsregnskap } from '../js/beregn.js';
import { gyldigKode, normKode, fraOff, finn } from '../js/mat.js';
import { vurder, tilsetninger } from '../js/renhet.js';
import { lesKopi } from '../js/lager.js';
import { OKTER, oktKcal, sisteOkter, ukestart, uker } from '../js/trening.js';

const ar = new Date().getFullYear();
const mann = { kjonn: 'mann', fodt: ar - 50, hoyde: 180, aktivitet: 1.375, malvekt: 85, tempo: 0.5 };

test('forbruk følger Mifflin-St Jeor', () => {
  assert.equal(forbruk({ ...mann, aktivitet: 1 }, 100), 10 * 100 + 6.25 * 180 - 250 + 5);
});
test('underskudd på 550 kcal gir 0,5 kg i uka', () => {
  const r = plan(mann, 100);
  assert.ok(Math.abs(r.tdee - 550 - r.kcal) <= 5);
  assert.ok(Math.abs(dagerTilMal(mann, 100) - 210) < 5);
});
test('dagsmålet går aldri under golvet', () => {
  const kv = { kjonn: 'kvinne', fodt: ar - 60, hoyde: 160, aktivitet: 1.2, malvekt: 60, tempo: 1 };
  const r = plan(kv, 70);
  assert.equal(r.kcal, 1200); assert.ok(r.golv); assert.ok(r.tempo < 0.5);
});
test('ved målvekt holdes vekta', () => {
  const r = plan(mann, 85); assert.ok(r.iMal); assert.equal(r.kcal, Math.round(r.tdee / 10) * 10);
});
test('laveste målvekt er KMI 18,5', () => assert.equal(minMalvekt(180), 60));
test('norsk tallformat', () => {
  assert.equal(tall('72,5'), 72.5); assert.equal(tall(' 1 200 '), 1200); assert.equal(tall(''), null); assert.equal(tall('-3'), null); assert.equal(tall('a'), null);
});
test('trend er snitt av siste uke', () => {
  assert.equal(trend([{ d: '2026-01-01', kg: 100 }, { d: '2026-01-10', kg: 98 }, { d: '2026-01-12', kg: 96 }]), 97);
});
test('datoer over årsskifte og sommertid', () => { assert.equal(flytt('2026-12-31', 1), '2027-01-01'); assert.equal(flytt('2026-03-28', 2), '2026-03-30'); });
test('mengde regnes per 100', () => assert.equal(mengde({ kcal: 250, p: 10, k: null, f: 5 }, 40).kcal, 100));
test('strekkoder', () => {
  assert.ok(gyldigKode('4006381333931')); assert.ok(!gyldigKode('4006381333932')); assert.ok(gyldigKode('96385074')); assert.ok(gyldigKode('036000291452'));
  assert.equal(normKode('036000291452'), '0036000291452');
});
test('Open Food Facts: kJ regnes om, tull forkastes', () => {
  assert.equal(fraOff({ code: '1', nutriments: { energy_100g: 418.4 } }).per100.kcal, 100);
  assert.equal(fraOff({ code: '1', nutriments: { 'energy-kcal_100g': 4000 } }).per100.kcal, null);
  assert.equal(fraOff({ code: '1' }).per100.kcal, null);
});
test('søk setter eksakt ord først', () => {
  const l = ['Eggnudler', 'Egg, kokt', 'Pannekaker med egg'].map(navn => ({ navn, merke: '' }));
  assert.equal(finn(l, 'egg')[0].navn, 'Egg, kokt'); assert.equal(finn(l, 'egg').length, 3);
});
test('kopi må ha riktig form', () => {
  assert.throws(() => lesKopi('{"v":1}')); assert.throws(() => lesKopi('{"v":1,"vekter":[{"d":"x","kg":1}],"logg":{},"varer":{},"profil":null}'));
  assert.ok(lesKopi('{"v":1,"vekter":[],"logg":{},"varer":{},"profil":null}'));
});
test('trening gir bare forbruk ut over hvile', () => {
  assert.equal(oktKcal('gatur', 1, 60, 100), 280); assert.equal(oktKcal('gatur', 1, null, 100), 0); assert.equal(oktKcal('finnesikke', 1, 60, 100), 0);
  for (const o of OKTER) assert.ok(o[2] > 1 && o[2] <= o[3] && o[3] <= o[4], o[1]);
});
test('siste økter er ulike, nyeste først', () => {
  const a = { type: 'gatur', navn: 'Gåtur', innsats: 1, min: 30 }, b = { ...a, min: 45 };
  assert.deepEqual(sisteOkter({ '2026-01-01': [a, b], '2026-01-02': [a] }), [a, b]);
});
test('kopi med og uten trening', () => {
  const k = '"v":1,"vekter":[],"logg":{},"varer":{},"profil":null';
  assert.deepEqual(lesKopi(`{${k}}`).trening, {});
  assert.ok(lesKopi(`{${k},"trening":{"2026-01-01":[{"min":30,"kcal":100,"innsats":1}]}}`));
  assert.throws(() => lesKopi(`{${k},"trening":{"2026-01-01":[{"min":"x","kcal":1,"innsats":1}]}}`));
});
test('uker går fra mandag, også over årsskifte', () => {
  assert.equal(ukestart('2026-12-28'), '2026-12-28'); assert.equal(ukestart('2027-01-03'), '2026-12-28');
  const r = min => ({ min, kcal: 1 }), u = uker({ '2026-12-27': [r(10)], '2026-12-28': [r(20), r(30)], '2026-12-10': [r(5)] }, '2027-01-01');
  assert.deepEqual(u.map(x => [x.start, x.min, x.okter]), [['2026-12-28', 50, 2], ['2026-12-21', 10, 1], ['2026-12-14', 0, 0], ['2026-12-07', 5, 1]]);
  assert.equal(uker({}, '2027-01-01').length, 1);
  assert.equal(uker({ '2020-01-01': [r(1)] }, '2027-01-01').length, 8);
});
test('kopi med ukemål', () => {
  const k = m => `{"v":1,"vekter":[],"logg":{},"varer":{},"profil":null,"ukemal":${m}}`;
  assert.ok(lesKopi(k('{"type":"min","antall":150}'))); assert.ok(lesKopi(k('null'))); assert.throws(() => lesKopi(k('{"type":"x","antall":150}')));
});

const ren = { nova_group: 1, additives_n: 0, additives_tags: [], ingredients_n: 2, unknown_ingredients_n: 0 };
test('ren mat: svar etter bearbeiding og tilsetninger', () => {
  assert.equal(vurder(ren).svar, 'ja'); assert.equal(vurder({ ...ren, nova_group: 3 }).svar, 'delvis'); assert.equal(vurder({ ...ren, nova_group: 4 }).svar, 'nei');
  assert.equal(vurder({ ...ren, additives_n: 1, additives_tags: ['en:e330'] }).svar, 'delvis');
});
test('ren mat: mangler noe, er svaret vet ikke', () => {
  assert.deepEqual([vurder({}).svar, vurder({}).tilsatt, vurder({}).nova], ['vetikke', null, null]);
  assert.equal(vurder({ ...ren, unknown_ingredients_n: 1 }).svar, 'vetikke'); assert.equal(vurder({ ...ren, unknown_ingredients_n: 1 }).tilsatt, null);
  // Honning uten ingrediensliste har NOVA 2 i basen, men tilsetningene er ukjente
  const h = vurder({ nova_group: 2 }); assert.equal(h.svar, 'vetikke'); assert.equal(h.tilsatt, null);
  assert.equal(vurder({ ...ren, nova_group: undefined }).svar, 'vetikke'); assert.equal(vurder({ nova_group: 4 }).svar, 'nei');
  assert.ok(vurder({ nutriments: { salt_100g: '', sugars_100g: -1 } }).naering.every(n => n.niva === null));
});
test('tilsetninger telles én gang, med norsk navn', () => {
  assert.deepEqual(tilsetninger(['en:e322', 'en:e322i', 'en:e150', 'en:e150c', 'en:e14xx', 'en:e1442', 'en:e160ai', 'en:e999']),
    [['E150c', 'karamellfarge'], ['E160a', 'karoten'], ['E322', 'lecitin'], ['E999', ''], ['E1442', 'modifisert stivelse']].map(([nr, navn]) => ({ nr, navn })));
});
test('sukker, salt og mettet fett har egne grenser for drikke', () => {
  const n = p => vurder(p).naering.map(x => x.niva), nutriments = { sugars_100g: 5, salt_100g: 1.51, 'saturated-fat_100g': 5 };
  assert.deepEqual(n({ nutriments }), [0, 2, 1]); assert.deepEqual(n({ nutriments, product_quantity_unit: 'ml' }), [1, 2, 2]);
  assert.deepEqual(n({ nutriments, product_quantity_unit: 'ml', categories_tags: ['en:sauces'] }), [0, 2, 1]);
});
test('trening trekkes fra det som er spist', () => {
  assert.deepEqual(dagsregnskap(1200, 200, 2000), { netto: 1000, igjen: 1000, andel: 0.5 });
  assert.equal(dagsregnskap(2300, 400, 2000).igjen, 100); assert.equal(dagsregnskap(2300, 0, 2000).igjen, -300);
  assert.equal(dagsregnskap(0, 300, 2000).igjen, 2300); assert.equal(dagsregnskap(0, 300, 2000).andel, 0);
});

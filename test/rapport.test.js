import test from 'node:test';
import assert from 'node:assert/strict';
import { rapport, forsteUke, ukenr, mangler, ramse } from '../js/rapport.js';
import { lesKopi, tom } from '../js/lager.js';
import { plan } from '../js/beregn.js';

const profil = { kjonn: 'mann', fodt: 1980, hoyde: 180, aktivitet: 1.375, malvekt: 85, tempo: .5, startvekt: 100, startdato: '2026-12-07' };
const mat = kcal => [{ kcal, p: 10, k: 0, f: 0 }];
const D = x => ({ ...tom(), profil, ...x });

test('ukenummer over årsskifte', () => {
  assert.deepEqual(['2026-12-30', '2027-01-03', '2027-01-04', '2026-01-01', '2025-12-29', '2028-01-02'].map(ukenr), [53, 53, 1, 1, 1, 52]);
});
test('vekt og midje mot siste uke med måling', () => {
  const r = rapport(D({ vekter: [{ d: '2026-12-10', kg: 100 }, { d: '2026-12-28', kg: 98.2 }, { d: '2026-12-30', kg: 98 }], midjer: [{ d: '2026-12-21', cm: 104 }, { d: '2026-12-30', cm: 103.5 }] }), '2026-12-28', '2026-12-30');
  assert.deepEqual(r.vekt, { naa: 98.1, antall: 2, for: 100, forUke: '2026-12-07', endring: -1.9 });
  assert.deepEqual(r.midje, { naa: 103.5, antall: 1, for: 104, forUke: '2026-12-21', endring: -.5 });
});
test('uten måling er det ingen endring', () => {
  const r = rapport(D({ vekter: [{ d: '2026-12-22', kg: 100 }] }), '2026-12-28', '2026-12-30');
  assert.deepEqual([r.vekt.naa, r.vekt.endring, r.midje.naa, r.midje.forUke], [null, null, null, null]);
});
test('snittet teller bare ferdige dager med mat, og trekker fra trening', () => {
  const d = D({ vekter: [{ d: '2026-12-21', kg: 100 }], logg: { '2026-12-28': mat(2000), '2026-12-29': [], '2026-12-30': mat(300) },
    trening: { '2026-12-28': [{ min: 30, kcal: 200, innsats: 1 }], '2026-12-29': [{ min: 30, kcal: 500, innsats: 1 }] } });
  const r = rapport(d, '2026-12-28', '2026-12-30');
  assert.deepEqual([r.mat.dager, r.mat.spist, r.mat.trent, r.mat.netto], [1, 2000, 200, 1800]);
  assert.equal(r.mat.mal, plan(profil, 100).kcal); assert.equal(r.trening.kcal, 700); assert.ok(r.paagaar);
  assert.equal(rapport(d, '2026-12-28', '2027-01-04').mat.dager, 2);
  assert.equal(rapport(d, '2026-12-14', '2026-12-30').mat.dager, 0);
});
test('første uke og hva som mangler', () => {
  const d = D({ vekter: [{ d: '2026-12-27', kg: 100 }], midjer: [{ d: '2026-12-28', cm: 100 }], logg: { '2026-12-01': [], '2026-12-15': mat(1) } });
  assert.equal(forsteUke(d, '2026-12-30'), '2026-12-14'); assert.equal(forsteUke(tom(), '2026-12-30'), '2026-12-28');
  assert.deepEqual(mangler(d, '2026-12-30'), { vekt: true, midje: false, bryst: true });
});
test('kopi med og uten midjemål', () => {
  const k = '"v":1,"vekter":[],"logg":{},"varer":{},"profil":null';
  assert.deepEqual(lesKopi(`{${k}}`).midjer, []); assert.equal(lesKopi(`{${k},"midjer":[{"d":"2026-12-30","cm":99.5}]}`).midjer[0].cm, 99.5);
  assert.throws(() => lesKopi(`{${k},"midjer":[{"d":"2026-12-30","cm":"x"}]}`)); assert.throws(() => lesKopi(`{${k},"midjer":{}}`));
});
test('brystmål regnes som midjemål, og kan mangle i gamle kopier', () => {
  const r = rapport(D({ brystmal: [{ d: '2026-12-21', cm: 110 }, { d: '2026-12-30', cm: 109 }] }), '2026-12-28', '2026-12-30');
  assert.deepEqual([r.bryst.naa, r.bryst.endring, r.midje.naa], [109, -1, null]);
  const k = x => `{"v":1,"vekter":[],"logg":{},"varer":{},"profil":null${x}}`;
  assert.deepEqual(lesKopi(k(',"midjer":[]')).brystmal, []); assert.equal(lesKopi(k(',"brystmal":[{"d":"2026-12-30","cm":109}]')).brystmal[0].cm, 109);
  assert.throws(() => lesKopi(k(',"brystmal":[{"d":"2026-12-30","cm":"x"}]')));
});
test('det som mangler, ramses opp', () => {
  assert.deepEqual([{}, { bryst: true }, { vekt: true, bryst: true }, { vekt: true, midje: true, bryst: true }].map(ramse), ['', 'brystmål', 'vekt og brystmål', 'vekt, midjemål og brystmål']);
});

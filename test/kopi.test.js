import test from 'node:test';
import assert from 'node:assert/strict';
import { kopiForfalt } from '../js/paaminnelse.js';
import { lesKopi, tom } from '../js/lager.js';
import { flytt } from '../js/beregn.js';

const mat = [{ kcal: 1, p: 0, k: 0, f: 0 }];
const D = (fra, antall, x) => ({ ...tom(), logg: Object.fromEntries(Array.from({ length: antall }, (_, i) => [flytt(fra, i), mat])), ...x });

test('ny bruker får ingen påminnelse', () => {
  assert.equal(kopiForfalt(tom(), '2026-12-30'), false);
  assert.equal(kopiForfalt({ ...tom(), vekter: [{ d: '2026-11-01', kg: 90 }] }, '2026-12-30'), false);
  assert.equal(kopiForfalt(D('2026-12-01', 5, { logg: { '2026-12-01': [], '2026-12-02': [], '2026-12-03': [] } }), '2026-12-30'), false);
});
test('første påminnelse etter 7 dager', () => {
  assert.equal(kopiForfalt(D('2026-12-01', 7), '2026-12-07'), false); assert.equal(kopiForfalt(D('2026-12-01', 8), '2026-12-08'), true);
});
test('deretter 30 dager etter det første som ikke er kopiert', () => {
  const d = D('2026-11-01', 60, { sistKopi: '2026-11-20' });
  assert.equal(kopiForfalt(d, '2026-12-20'), false); assert.equal(kopiForfalt(d, '2026-12-21'), true);
  // Lang pause uten noe nytt
  assert.equal(kopiForfalt(D('2026-11-01', 20, { sistKopi: '2026-11-20' }), '2027-03-01'), false);
});
test('utsatt til og med dagen før', () => {
  const d = D('2026-12-01', 20, { kopiUtsatt: '2026-12-20' });
  assert.equal(kopiForfalt(d, '2026-12-19'), false); assert.equal(kopiForfalt(d, '2026-12-20'), true);
});
test('kopi med og uten utsettelse', () => {
  const k = x => `{"v":1,"vekter":[],"logg":{},"varer":{},"profil":null${x}}`;
  assert.equal(lesKopi(k('')).kopiUtsatt, null); assert.ok(lesKopi(k(',"sistKopi":"2026-12-30","kopiUtsatt":"2027-01-06"')));
  assert.throws(() => lesKopi(k(',"kopiUtsatt":"x"')));
});

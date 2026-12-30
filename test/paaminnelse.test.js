import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { UKEDAGER, TIMER, neste, googleLenke, kalenderfil, ics, forfalt, gyldigPaaminnelse } from '../js/paaminnelse.js';
import { lesKopi, tom } from '../js/lager.js';

test('neste gang: i dag hvis klokka ikke er passert, ellers uka etter', () => { // 2026-12-30 er en onsdag
  assert.equal(neste({ dag: 2, time: 8 }, '2026-12-30', 7), '2026-12-30'); assert.equal(neste({ dag: 2, time: 8 }, '2026-12-30', 8), '2027-01-06');
  assert.equal(neste({ dag: 0, time: 8 }, '2026-12-30', 7), '2027-01-04'); assert.equal(neste({ dag: 6, time: 8 }, '2026-12-30', 23), '2027-01-03');
});
test('lenka til Google Kalender gjentas hver uke', () => {
  const q = new URL(googleLenke({ dag: 0, time: 8 }, '2026-12-30', 7, 'Europe/Oslo')).searchParams;
  assert.deepEqual([q.get('dates'), q.get('recur'), q.get('ctz')], ['20270104T080000/20270104T081500', 'RRULE:FREQ=WEEKLY;BYDAY=MO', 'Europe/Oslo']);
});
test('alle kalenderfiler finnes og er oppdatert', () => {
  assert.equal(readdirSync('kalender').length, UKEDAGER.length * TIMER.length);
  UKEDAGER.forEach((_, dag) => TIMER.forEach(time => assert.equal(readFileSync(kalenderfil({ dag, time }), 'utf8'), ics({ dag, time }))));
  assert.match(ics({ dag: 6, time: 20 }), /DTSTART:20270103T200000\r\n/);
});
test('minner når målingen mangler, og følger valgt dag', () => {
  const D = (vekt, midje, dag) => ({ ...tom(), vekter: vekt ? [{ d: vekt, kg: 90 }] : [], midjer: midje ? [{ d: midje, cm: 90 }] : [], paaminnelse: dag == null ? null : { dag, time: 8 } });
  const f = (...a) => { const m = forfalt(D(...a), '2026-12-30'); assert.ok(m.bryst); return [m.vekt, m.midje]; }; // bryst er aldri målt her
  assert.deepEqual(f('2026-12-28', null), [false, true]); assert.deepEqual(f('2026-12-27', '2026-12-27'), [true, true]);
  assert.deepEqual(f('2026-12-27', '2026-12-27', 6), [false, false]); assert.deepEqual(f('2026-12-27', '2026-12-27', 2), [true, true]);
  assert.deepEqual(f('2026-12-20', '2026-12-28', 6), [true, false]);
});
test('kopi med og uten påminnelse', () => {
  const k = x => `{"v":1,"vekter":[],"logg":{},"varer":{},"profil":null${x}}`;
  assert.equal(lesKopi(k('')).paaminnelse, null); assert.ok(lesKopi(k(',"paaminnelse":{"dag":6,"time":20}')));
  assert.throws(() => lesKopi(k(',"paaminnelse":{"dag":7,"time":20}')));
  assert.ok(!gyldigPaaminnelse({ dag: 'length', time: 8 }));
});

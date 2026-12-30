import test from 'node:test';
import assert from 'node:assert/strict';

let full = false;
class Lager {
  getItem(k) { return Object.hasOwn(this, k) ? this[k] : null; }
  setItem(k, v) { if (full) throw new Error('full'); this[k] = String(v); }
  removeItem(k) { delete this[k]; }
}
for (const n of ['getItem', 'setItem', 'removeItem']) Object.defineProperty(Lager.prototype, n, { enumerable: false });
let nr = 0;
const start = async innhold => { full = false; globalThis.localStorage = Object.assign(new Lager(), innhold); return import(`../js/lager.js?${nr++}`); };
const gammel = JSON.stringify({ v: 1, profil: null, vekter: [{ d: '2026-01-01', kg: 100 }], logg: { '2026-01-01': [{ kcal: 5 }] }, varer: {} });

test('data fra før brukerne kom, blir første bruker og røres ikke', async () => {
  const l = await start({ matvekt: gammel });
  assert.deepEqual(l.brukere(), [{ id: '1', navn: 'Bruker 1', aktiv: true }]);
  assert.equal(l.les().vekter[0].kg, 100); assert.equal(localStorage.matvekt, gammel);
});
test('ny bruker har egne tall, og begge finnes etter omstart', async () => {
  let l = await start({ matvekt: gammel });
  l.navngi('Ola'); assert.ok(l.nyBruker({ ...l.tom(), vekter: [{ d: '2026-02-02', kg: 70 }] }, 'Kari'));
  assert.equal(l.les().vekter[0].kg, 70); assert.equal(localStorage.matvekt, gammel);
  l = await start({ ...localStorage });
  assert.equal(l.brukernavn(), 'Kari'); l.velg('1'); assert.equal(l.brukernavn(), 'Ola'); assert.equal(l.les().vekter[0].kg, 100);
});
test('slett tar bare den aktive', async () => {
  const l = await start({ matvekt: gammel }); l.nyBruker(l.tom(), 'Kari');
  assert.equal(l.slett().vekter[0].kg, 100); assert.equal(l.brukere().length, 1); assert.equal(localStorage.matvekt, gammel);
  assert.equal(l.slett().vekter.length, 0); assert.deepEqual(Object.keys(localStorage), []);
});
test('første bruker kan slettes uten at den andre forsvinner', async () => {
  const l = await start({ matvekt: gammel }); l.nyBruker({ ...l.tom(), vekter: [{ d: '2026-02-02', kg: 70 }] }, 'Kari'); l.velg('1');
  assert.equal(l.slett().vekter[0].kg, 70); assert.equal(l.brukernavn(), 'Kari');
});
test('ødelagt register mister ingen', async () => {
  const l = await start({ matvekt: gammel, 'matvekt-abc': gammel, 'caloriq-brukere': '{tull' });
  assert.deepEqual(l.brukere().map(b => [b.id, b.navn]), [['1', 'Bruker 1'], ['abc', 'Bruker 2']]);
});
test('full telefon: ny bruker opprettes ikke, og den gamle er fortsatt valgt', async () => {
  const l = await start({ matvekt: gammel }); full = true;
  assert.equal(l.nyBruker(l.tom(), 'Kari'), false); assert.equal(l.les().vekter[0].kg, 100); assert.equal(l.brukere().length, 1);
});

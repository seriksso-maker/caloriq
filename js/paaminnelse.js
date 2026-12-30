// Påminnelse om ukas måling. En nettside uten server kan ikke varsle når den er lukket, så varselet legges i telefonens kalender
import { flytt, fraKey, dagerMellom } from './beregn.js';
import { ukestart } from './trening.js';

export const UKEDAGER = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lørdag', 'Søndag'];
const KODE = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];
export const TIMER = Array.from({ length: 17 }, (_, i) => i + 6); // kl. 6 til 22. Hver har en fil i kalender/
export const klokke = t => String(t).padStart(2, '0') + '.00';
export const gyldigPaaminnelse = p => UKEDAGER[p?.dag] !== undefined && Number.isInteger(p.dag) && TIMER.includes(p.time);
export const ukedag = d => (fraKey(d).getDay() + 6) % 7;

const TITTEL = 'Ukas måling i CALORIQ', APP = 'https://seriksso-maker.github.io/caloriq/';
const tid = (d, t, min = '00') => `${d.replaceAll('-', '')}T${String(t).padStart(2, '0')}${min}00`;
const regel = dag => `RRULE:FREQ=WEEKLY;BYDAY=${KODE[dag]}`;

export function neste({ dag, time }, idag, naaTime) {
  const n = (dag - ukedag(idag) + 7) % 7;
  return flytt(idag, n || time > naaTime ? n : 7);
}
export function googleLenke(p, idag, naaTime, sone) {
  const d = neste(p, idag, naaTime);
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({ action: 'TEMPLATE', text: TITTEL, dates: `${tid(d, p.time)}/${tid(d, p.time, '15')}`, details: `Åpne CALORIQ: ${APP}`, recur: regel(p.dag), ...(sone && { ctz: sone }) });
}
// iPhone åpner bare kalenderfiler som ligger på nett, ikke filer laget i appen. Derfor er de laget på forhånd av verktoy/lag-kalender.js
export const kalenderfil = ({ dag, time }) => `kalender/${KODE[dag].toLowerCase()}-${String(time).padStart(2, '0')}.ics`;
export function ics({ dag, time }) { // uten tidssone: gjelder klokka der telefonen er
  const d = flytt('2026-12-28', dag);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CALORIQ//NO', 'BEGIN:VEVENT', `UID:ukas-maaling-${KODE[dag].toLowerCase()}-${time}@caloriq`, 'DTSTAMP:20261228T000000Z', `DTSTART:${tid(d, time)}`, `DTEND:${tid(d, time, '15')}`, regel(dag),
    `SUMMARY:${TITTEL}`, `URL:${APP}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${TITTEL}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}

// Hva appen skal minne om nå. Har brukeren valgt en dag, venter den til dagen er der, med mindre forrige uke ble hoppet over
export function forfalt(D, idag) {
  const for_ = D.paaminnelse && ukedag(idag) < D.paaminnelse.dag;
  const f = rader => { const siste = rader.map(r => r.d).sort().at(-1); return !siste || (siste < ukestart(idag) && (!for_ || dagerMellom(siste, idag) > 7)); };
  return { vekt: f(D.vekter), midje: f(D.midjer), bryst: f(D.brystmal) };
}

// Sikkerhetskopi: sant når noe loggført har ligget lenge uten kopi. Dager uten noe nytt teller ikke, så en pause gir ikke mas
export const KOPI = { forste: 7, siden: 30, dager: 3, utsett: 7 };
export function kopiForfalt(D, idag) {
  if (D.kopiUtsatt && idag < D.kopiUtsatt) return false;
  const nye = [...new Set([...D.vekter, ...D.midjer, ...D.brystmal].map(x => x.d).concat(...[D.logg, D.trening].map(o => Object.keys(o).filter(k => o[k].length))))].filter(d => d <= idag && (!D.sistKopi || d > D.sistKopi)).sort();
  return nye.length >= KOPI.dager && dagerMellom(nye[0], idag) >= (D.sistKopi ? KOPI.siden : KOPI.forste);
}

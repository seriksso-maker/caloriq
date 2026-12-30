import { AKTIVITET, TEMPO, GOLV, dagKey, fraKey, flytt, dagerMellom, tall, minMalvekt, plan, dagerTilMal, trend, mengde, sum, dagsregnskap } from './beregn.js';
import { lastTabell, finn, offKode, offRen, offSok, gyldigKode, normKode, butikkode } from './mat.js';
import { OKTER, INNSATS, oktKcal, oktSum, sisteOkter, ukestart, uke, uker, gyldigUkemal } from './trening.js';
import { rapport, forsteUke, ukenr, mangler, ramse, OMKRETS, gyldigOmkrets } from './rapport.js';
import { UKEDAGER, TIMER, klokke, ukedag, googleLenke, kalenderfil, forfalt, kopiForfalt, KOPI } from './paaminnelse.js';
import { NOVA, NIVA } from './renhet.js';
import * as lager from './lager.js';
import { start as startKamera, lesBilde } from './skann.js';

// Publisert som forhåndsvisning på claude.ai: der er nett, kamera og filer sperret
const PROVE = !!window.claude;
const MALTID = [['frokost', 'Frokost'], ['lunsj', 'Lunsj'], ['middag', 'Middag'], ['kveld', 'Kvelds'], ['snacks', 'Snacks og drikke']];

const MERKE = '<p class="merke"><b>CALORIQ</b>Smartere valg. Bedre vaner</p>';

let D = lager.les();
let venter = false; // sant mens skjemaet for en ny bruker fylles ut
let side = 'dag', dag = dagKey(), idag = dag, kamera = null, okt = 0;
const $ = s => document.querySelector(s);
const ark = $('#ark'), skjerm = $('#skjerm');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = (x, d = 0) => (x ?? 0).toLocaleString('nb-NO', { maximumFractionDigits: d });
const kg = x => x.toLocaleString('nb-NO', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const felt = x => x == null ? '' : String(x).replace('.', ',');
const datoTekst = (k, o = { day: 'numeric', month: 'long' }) => fraKey(k).toLocaleDateString('nb-NO', o);
const nyId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const IK = { x: 'M6 6l12 12M18 6L6 18', v: 'M15 5l-7 7 7 7', h: 'M9 5l7 7-7 7', p: 'M12 5v14M5 12h14' };
const ikon = n => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IK[n]}"/></svg>`;

function lagre() {
  if (venter) return; // den nye brukeren er ikke opprettet ennå, og den aktive skal ikke overskrives
  if (!lager.skriv(D)) beskjed('Fikk ikke lagret. Telefonen kan være full.');
}
let bt;
function beskjed(tekst, angre, knapp = 'Angre') {
  const b = $('#beskjed');
  // Et åpent ark ligger øverst i nettleseren, så beskjeden må bo inni det for å synes
  (ark.open ? ark : document.body).append(b);
  b.textContent = tekst;
  if (angre) { const k = document.createElement('button'); k.textContent = knapp; k.onclick = () => { b.hidden = true; angre(); }; b.append(k); }
  b.hidden = false; clearTimeout(bt); bt = setTimeout(() => b.hidden = true, angre ? 6000 : 3500);
}
const sisteVekt = () => D.vekter.at(-1)?.kg ?? null;
const vektNaa = () => trend(D.vekter);
const planNaa = () => D.profil && vektNaa() ? plan(D.profil, vektNaa()) : null;
const naaMaltid = () => { const t = new Date().getHours(); return t < 10 ? 'frokost' : t < 14 ? 'lunsj' : t < 19 ? 'middag' : 'kveld'; };

// Bento er grunnstilen. Luft ligger som et eget lag nederst i app.css
let stil = lager.stil.les();
function settStil(s) {
  stil = s; document.documentElement.dataset.stil = s;
  document.querySelectorAll('meta[name=theme-color]').forEach((m, i) => m.content = (s === 'luft' ? ['#cfe0ff', '#0a1330'] : ['#ece9f5', '#120e1a'])[i]);
}
const stilvalg = () => `<section class="del"><fieldset class="valg to2 stiler"><legend>Utseende</legend>${lager.STILER.map(([k, t]) => `<label><i class="s-${k}"></i><input type="radio" name="stil" value="${k}" ${k === stil ? 'checked' : ''}>${t}</label>`).join('')}</fieldset></section>`;

/* ---------- Skjermer ---------- */
function vis() {
  $('#meny').hidden = !D.profil;
  document.querySelectorAll('#meny [data-v]').forEach(b => b.dataset.v === side ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  if (!D.profil) side = 'mal';
  ({ dag: visDag, trening: visTrening, vekt: visVekt, mal: visMal })[side]();
}

// Ringen i Luft. Andel fra 0 til 1
const ring = (andel, stort, under, tekst, over) => `<div class="ring${over ? ' over' : ''}"><svg viewBox="0 0 280 280" role="img" aria-label="${tekst}"><circle class="bunn" cx="140" cy="140" r="130"/>
    ${andel > 0 ? `<circle class="fylt" cx="140" cy="140" r="130" pathLength="100" transform="rotate(-90 140 140)" stroke-dasharray="100 200" stroke-dashoffset="${(100 - Math.min(1, andel) * 100).toFixed(1)}"/>` : ''}</svg><div><p class="stort">${stort}</p>${under}</div></div>`;
function bue(spist, trent, mal) {
  const { netto, igjen, andel } = dagsregnskap(spist, trent, mal), B = 'M17 157A140 140 0 0 1 297 157';
  // Har du trent bort mer enn du har spist, er det mer igjen enn selve dagsmålet
  const under = igjen < 0 ? `kcal over ${nf(mal)}` : igjen > mal ? 'kcal igjen' : `kcal igjen av ${nf(mal)}`, tekst = `${nf(netto)} av ${nf(mal)} kalorier`;
  const stykke = trent ? `<p class="stykke">Spist ${nf(spist)} − trening ${nf(trent)} = <b>${nf(netto)} kcal</b></p>` : '';
  if (stil === 'luft') return ring(andel, nf(Math.abs(igjen)), under, tekst, igjen < 0) + stykke;
  return `<section class="bue farge ${igjen < 0 ? 'fersken' : 'lilla'}"><svg viewBox="0 0 314 178" role="img" aria-label="${tekst}"><path d="${B}" stroke-opacity=".16"/>
    ${andel ? `<path class="fylt" d="${B}" pathLength="100" stroke-dasharray="100 200" stroke-dashoffset="${(100 - Math.min(1, andel) * 100).toFixed(1)}"/>` : ''}</svg>
    <div><p class="stort">${nf(Math.abs(igjen))}</p>${under}</div></section>${stykke}`;
}

function visDag() {
  const rader = D.logg[dag] || [], s = sum(rader), p = planNaa();
  const navn = dag === idag ? 'I dag' : dag === flytt(idag, -1) ? 'I går' : datoTekst(dag, { weekday: 'short', day: 'numeric', month: 'short' });
  skjerm.innerHTML = `<header class="linje"><h1>${navn}${brukerknapp()}</h1><div><button class="rund" data-a="bla" data-n="-1" aria-label="Dagen før">${ikon('v')}</button>
      <button class="rund" data-a="bla" data-n="1" aria-label="Neste dag" ${dag >= idag ? 'disabled' : ''}>${ikon('h')}</button></div></header>
    ${paaminnelse() || kopipaaminnelse()}${bue(s.kcal, oktSum(D.trening[dag] || []).kcal, p.kcal)}
    <div class="makro"><div class="farge gul"><b>${nf(s.p)} g</b>protein</div><div class="farge mint"><b>${nf(s.k)} g</b>karbo</div><div class="farge fersken"><b>${nf(s.f)} g</b>fett</div></div>
    <button class="del rensjekk" data-a="ren"><span><b>Er maten ren?</b>Skann en vare uten å loggføre</span>${ikon('h')}</button><div class="maltider">` +
    MALTID.map(([id, tittel]) => {
      const m = rader.filter(r => r.m === id), igar = (D.logg[flytt(dag, -1)] || []).filter(r => r.m === id);
      return `<section class="del"><div class="hode"><h2>${tittel}</h2>
        <button class="pluss${m.length ? '' : ' tom'}" data-a="leggtil" data-m="${id}" aria-label="Legg til i ${tittel.toLowerCase()}">${ikon('p')}</button></div>` +
        m.map(r => `<button class="rad" data-a="endre" data-id="${esc(r.id)}"><span>${esc(r.navn)}<small>${r.gram ? `${nf(r.gram)} ${r.enhet === 'ml' ? 'ml' : 'g'}, ` : ''}${nf(r.kcal)} kcal</small></span></button>`).join('') +
        (!m.length && igar.length ? `<button class="lenke" data-a="somigar" data-m="${id}">Samme som dagen før (${nf(sum(igar).kcal)} kcal)</button>` : '') +
        `<p class="sum">${nf(sum(m).kcal)}<small> kcal</small></p></section>`;
    }).join('') + '</div>' + treningsdel() + (paaminnelse() ? kopipaaminnelse() : '');
}

function paaminnelse() {
  const m = forfalt(D, idag), hva = ramse(m);
  return dag === idag && hva ? `<button class="del farge gul rensjekk" data-a="maaling"><span><b>Husk ukas måling</b>Legg inn ${hva}</span>${ikon('h')}</button>` : '';
}
// Aldri to påminnelser øverst: mangler ukas måling, står denne nederst på siden
function kopipaaminnelse() {
  if (PROVE || dag !== idag || !kopiForfalt(D, idag)) return '';
  return `<section class="del farge gul stabel kopiminn"><div><h2>Ta sikkerhetskopi${lager.brukere().length > 1 ? ` for ${esc(lager.brukernavn())}` : ''}</h2><p class="under">${D.sistKopi ? `Siste kopi er fra ${datoTekst(D.sistKopi)}. Mister du telefonen, er alt etter det borte.` : 'Du har ikke tatt kopi ennå. Mister du telefonen, er hele loggen borte.'}</p></div>
    <div class="to"><button class="stor" data-a="kopi">Ta kopi</button><button class="lenke" data-a="utsettkopi">Senere</button></div></section>`;
}
const paaminnelseTekst = p => `${UKEDAGER[p.dag]} kl. ${klokke(p.time)}`;
function aapnePaaminnelse() {
  const p = D.paaminnelse ?? { dag: ukedag(idag), time: 8 }, valg = (l, v) => l.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
  aapne('Ukentlig påminnelse', `<form id="minnform" class="stabel" novalidate><p>Velg når du vil måle deg. Telefonens kalender varsler deg hver uke, også når appen er lukket.</p>
    <div class="to"><label>Dag<select id="minndag">${valg(UKEDAGER.map((t, i) => [i, t]), p.dag)}</select></label><label>Klokkeslett<select id="minntid">${valg(TIMER.map(t => [t, klokke(t)]), p.time)}</select></label></div>
    ${IPHONE ? `<a class="stor" id="minnfil" data-a="lagreminn">Legg i Kalender</a><p class="dus">Trykk på Legg til når kalenderen spør.</p><a class="lenke" id="minngoogle" data-a="lagreminn" target="_blank" rel="noopener">Bruk Google Kalender i stedet</a>`
    : '<a class="stor" id="minngoogle" data-a="lagreminn" target="_blank" rel="noopener">Legg i Google Kalender</a>'}
    <div class="svar"><p><b>I Google Kalender:</b> Sjekk at det står at hendelsen gjentas hver uke, og at den har et varsel. Trykk så Lagre.</p></div>
    ${D.paaminnelse ? '<p class="dus">Bytter du dag eller tid, må du slette den gamle påminnelsen i kalenderen selv.</p><button type="button" class="fare" data-a="slettminn">Fjern dagen fra appen</button>' : ''}</form>`);
  settMinnlenker();
}
const lesMinn = () => ({ dag: +$('#minndag').value, time: +$('#minntid').value });
function settMinnlenker() {
  const p = lesMinn();
  $('#minngoogle').href = googleLenke(p, idag, new Date().getHours(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  if ($('#minnfil')) $('#minnfil').href = kalenderfil(p);
}

const oktTekst = r => `${nf(r.min)} min, ${INNSATS[r.innsats].toLowerCase()}`;
function treningsdel() {
  const rader = D.trening[dag] || [], u = uke(D.trening, ukestart(dag));
  return `<section class="del farge mint"><div class="hode"><h2>Trening</h2>${rader.length ? `<span>−${nf(oktSum(rader).kcal)} kcal</span>` : ''}
    <button class="pluss" data-a="nyokt" aria-label="Legg til treningsøkt">${ikon('p')}</button></div>` +
    rader.map(r => oktRad(r, dag)).join('') +
    // Nivået kan være valgt den gang teksten regnet med trening. Borte når brukeren har lagret innstillingene på nytt
    (rader.length && !D.profil.utenTrening && D.profil.aktivitet > AKTIVITET[0][0] ? '<p class="liten varsel">Er treningen med i aktivitetsnivået ditt, blir den regnet to ganger. <button class="lenke" data-a="vis" data-v="mal">Sjekk nivået i Innstillinger</button></p>' : '') +
    (u.okter ? `<p class="dus liten">${dag >= ukestart(idag) ? 'Denne uka' : 'Den uka'}: ${antOkter(u.okter)}, ${nf(u.min)} min</p>` : '') + `</section>`;
}
const antOkter = n => `${nf(n)} ${n === 1 ? 'økt' : 'økter'}`;
const oktRad = (r, d, visDato) => `<button class="rad" data-a="endreokt" data-d="${esc(d)}" data-id="${esc(r.id)}"><span>${esc(r.navn)}<small>${visDato ? datoTekst(d, { weekday: 'long' }) + ', ' : ''}${oktTekst(r)}</small></span><b>${nf(r.kcal)}${visDato ? ' kcal' : ''}</b></button>`;

const ukespenn = x => `${x.start.slice(5, 7) === x.slutt.slice(5, 7) ? fraKey(x.start).getDate() + '.' : datoTekst(x.start, { day: 'numeric', month: 'short' })}–${datoTekst(x.slutt, { day: 'numeric', month: 'short' })}`;
function visTrening() {
  const alle = uker(D.trening, idag), [u, ...for_] = alle, m = D.ukemal, type = m?.type ?? 'min', enhet = n => type === 'min' ? `${nf(n)} min` : antOkter(n);
  const igjen = m ? m.antall - u[type] : 0, naadd = for_.filter(x => m && x[type] >= m.antall).length;
  const maks = Math.max(m?.antall ?? 0, ...alle.map(x => x[type]), 1), pst = n => (n / maks * 100).toFixed(1);
  const uketekst = x => x === u ? 'Denne uka' : ukespenn(x);
  const dager = 'MTOTFLS'.split('').map((b, i) => [b, u.rader.filter(r => r.d === flytt(u.start, i)).reduce((n, r) => n + r.min, 0), flytt(u.start, i)]);
  skjerm.innerHTML = `<header class="linje"><h1>Trening${brukerknapp()}</h1><button class="pille" data-a="ukemal">${m ? 'Endre mål' : 'Sett et ukemål'}</button></header>
    <section class="del farge mint treningstopp">${stil === 'luft' ? ring(m ? u[type] / m.antall : 0, nf(u[type]), m ? `av ${enhet(m.antall)} denne uka` : 'min denne uka', m ? `${nf(u[type])} av ${enhet(m.antall)}` : `${nf(u.min)} min`)
      : `<p class="stort">${nf(u[type])}<small> ${m ? `av ${enhet(m.antall)}` : 'min'}</small></p><p class="under">${!m ? 'Denne uka' : igjen > 0 ? `${enhet(igjen)} igjen denne uka` : 'Ukemålet er nådd'}</p>`}
    <ul class="dager">${dager.map(([b, n, d]) => `<li class="${n ? 'paa' : ''}" aria-label="${datoTekst(d, { weekday: 'long' })}: ${nf(n)} min"><span>${b}</span><span>${n ? nf(n) : '–'}</span></li>`).join('')}</ul></section>
    <button class="stor" data-a="nyokt">Ny treningsøkt</button>
    <section class="del"><h2>Denne uka</h2>${u.rader.length ? `<p class="dus liten">${antOkter(u.okter)}, ${nf(u.min)} min, ${nf(u.kcal)} kcal</p>` + [...u.rader].reverse().map(r => oktRad(r, r.d, true)).join('') : '<p class="dus">Ingen økter ennå.</p>'}</section>
    <section class="del farge lilla"><h2>${m && for_.length ? for_.length === 1 ? `Du nådde ${naadd ? '' : 'ikke '}målet forrige uke` : `Målet nådd ${naadd} av ${for_.length} uker` : 'Uke for uke'}</h2>${for_.length ? `
      <ul class="uker">${alle.map(x => `<li><span>${uketekst(x)}</span><span class="spor" aria-hidden="true"><i class="${!m || x[type] >= m.antall ? 'naadd' : ''}" style="width:${pst(x[type])}%"></i></span><b>${enhet(x[type])}</b></li>`).join('')}</ul>` : '<p>Oversikten kommer når du har trent i mer enn én uke.</p>'}</section>`;
}
function aapneUkemal() {
  const m = D.ukemal ?? { type: 'min', antall: 150 };
  aapne('Ukemål', `<form id="ukemalform" class="stabel" novalidate><fieldset class="valg to2"><legend>Hva vil du telle?</legend>${[['min', 'Minutter'], ['okter', 'Økter']].map(([k, t]) => `<label><input type="radio" name="maltype" value="${k}" ${k === m.type ? 'checked' : ''}>${t}</label>`).join('')}</fieldset>
    <label>Mål per uke<input id="malantall" inputmode="numeric" autocomplete="off" value="${m.antall}"></label>
    <p class="dus">Helsedirektoratet anbefaler voksne 150–300 minutter moderat aktivitet i uka.</p>
    <p id="ukemalfeil" class="feil" role="alert" hidden></p><button class="stor">Lagre</button>${D.ukemal ? '<button type="button" class="fare" data-a="slettukemal">Fjern ukemålet</button>' : ''}</form>`);
}

function visVekt() {
  const p = D.profil, naa = vektNaa(), start = p.startvekt, igjen = naa - p.malvekt;
  const andel = start > p.malvekt ? Math.max(0, Math.min(1, (start - naa) / (start - p.malvekt))) : 1;
  const dager = dagerTilMal(p, naa), endring = start - naa;
  skjerm.innerHTML = `<header class="linje"><h1>Vekt${brukerknapp()}</h1></header>
    <section class="del farge gul"><p class="stort">${kg(naa)}<small> kg</small></p><p class="under">${igjen > 0 ? `${kg(igjen)} kg igjen til målet` : 'Du er i mål'}. Snitt siste uke.</p>
    <div class="frem" role="img" aria-label="${nf(andel * 100)} prosent av veien"><i style="width:${andel * 100}%"></i></div>
    <div class="ender"><span>Start ${kg(start)}</span><span>Mål ${kg(p.malvekt)}</span></div></section>
    ${ukasdel()}
    <section class="del stabel"><form id="veiing" class="leggvekt"><label>Vekt ${dag === idag ? 'i dag' : datoTekst(dag)}<input id="nyvekt" inputmode="decimal" autocomplete="off" placeholder="${felt(sisteVekt())}"></label><button class="stor">Lagre</button></form>
      <p id="vektfeil" class="feil" hidden></p>
      ${igjen > 0 ? `<p>${dager == null ? 'Med dagsmålet du har nå går det svært sakte. Øk aktiviteten eller juster målvekta.' : `Holder du dagsmålet, er du framme rundt <b>${datoTekst(flytt(idag, dager), { day: 'numeric', month: 'long', year: 'numeric' })}</b>.`}</p>` : '<p>Dagsmålet er satt til å holde vekta.</p><button class="lenke" data-a="nyttmal">Legg inn ny målvekt</button>'}
      ${Math.abs(endring) >= 0.1 ? `<p class="dus">${endring > 0 ? 'Ned' : 'Opp'} ${kg(Math.abs(endring))} kg siden ${datoTekst(p.startdato)}.</p>` : ''}</section>
    <section class="del"><h2>Utvikling</h2>${D.vekter.length > 1 ? '<svg id="kurve" role="img" aria-label="Vektkurve"></svg>' : '<p class="dus">Kurven kommer etter to veiinger. Vei deg gjerne til samme tid på dagen.</p>'}</section>
    <section class="del"><h2>Veiinger</h2>${D.vekter.slice(-30).reverse().map(v => `<button class="rad" data-a="endrevekt" data-d="${esc(v.d)}"><span>${datoTekst(v.d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span><b>${kg(v.kg)} kg</b></button>`).join('')}</section>
    ${OMKRETS.map(o => D[o.liste].length ? `<section class="del"><h2>${o.navn}mål</h2>${D[o.liste].slice(-30).reverse().map(v => `<button class="rad" data-a="endreomkrets" data-o="${o.id}" data-d="${esc(v.d)}"><span>${datoTekst(v.d, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span><b>${kg(v.cm)} cm</b></button>`).join('')}</section>` : '').join('')}`;
  tegnKurve();
}

/* Ukas måling og ukesrapporten */
function ukasdel() {
  const m = mangler(D, idag), hva = ramse(m), r = rapport(D, ukestart(idag), idag);
  return `<section class="del farge mint stabel"><div><h2>Uke ${r.nr}</h2><p class="under">${hva ? `Mangler ${hva}` : `${kg(r.vekt.naa)} kg, ${OMKRETS.map(o => `${o.navn.toLowerCase()} ${kg(r[o.id].naa)}&nbsp;cm`).join(', ')}`}</p></div>
    ${hva ? '<button class="stor" data-a="maaling">Legg inn ukas måling</button>' : ''}<button class="${hva ? 'lenke' : 'stor'}" data-a="rapport">Se ukesrapporten</button>
    <button class="lenke" data-a="minn">${D.paaminnelse ? `Påminnelse: ${paaminnelseTekst(D.paaminnelse)}` : 'Få påminnelse hver uke'}</button></section>`;
}
function aapneMaaling(d = idag) {
  aapne('Ukas måling', `<form id="maalingform" class="stabel" novalidate><label>Dato<input id="maaldato" type="date" max="${idag}" value="${d}"></label>
    <label>Vekt (kg)<input id="maalvekt" inputmode="decimal" autocomplete="off" placeholder="${felt(sisteVekt())}"></label>
    <div class="to">${OMKRETS.map(o => `<label>${o.navn} (cm)<input id="maal${o.id}" inputmode="decimal" autocomplete="off" placeholder="${felt(D[o.liste].at(-1)?.cm)}"></label>`).join('')}</div>
    <p class="dus"><b>Midje:</b> Mål rett på huden, midt mellom nederste ribbein og hoftekammen, når du har pustet ut.</p>
    <p class="dus"><b>Bryst:</b> Mål der brystet er bredest, med armene ned langs siden. Mål til samme tid hver uke.</p>
    <p id="maalingfeil" class="feil" role="alert" hidden></p><button class="stor">Lagre og se rapporten</button></form>`);
}

const endringTekst = (m, enhet) => m.naa == null ? 'Ikke målt denne uka' : m.endring == null ? 'Første måling' :
  `${m.endring ? `${m.endring < 0 ? 'Ned' : 'Opp'} ${kg(Math.abs(m.endring))} ${enhet}` : 'Uendret'} siden ${m.forUke === flytt(vistUke, -7) ? 'forrige uke' : `uke ${ukenr(m.forUke)}`}`;
const treningTekst = r => {
  const { ukemal: m, trening: t } = r; if (!m) return '';
  return t[m.type] >= m.antall ? 'Ukemålet er nådd' : `${nf(t[m.type])} av ${m.type === 'min' ? `${nf(m.antall)} min` : antOkter(m.antall)} i ukemålet`;
};
const matTekst = m => { const x = Math.round(m.netto) - m.mal; return x ? `${nf(Math.abs(x))} kcal ${x < 0 ? 'under' : 'over'} dagsmålet på ${nf(m.mal)}` : `Akkurat på dagsmålet på ${nf(m.mal)}`; };
const dagTekst = n => `${n} ${n === 1 ? 'dag' : 'dager'}`;

let vistUke = null;
function aapneRapport(start = ukestart(idag)) {
  vistUke = start;
  const r = rapport(D, start, idag), { vekt: v, mat: m, trening: t } = r, forste = forsteUke(D, idag), alle = [];
  for (let s = ukestart(idag); s >= forste && alle.length < 12; s = flytt(s, -7)) alle.push(rapport(D, s, idag));
  const flis = (navn, farge, x, enhet) => `<div class="del farge ${farge}"><h3>${navn}</h3><p class="sum">${x.naa == null ? '–' : kg(x.naa)}<small> ${enhet}</small></p><p class="liten">${endringTekst(x, enhet)}${x.antall > 1 ? `. Snitt av ${x.antall} målinger` : ''}</p></div>`;
  aapne('Ukesrapport', `<div class="rapport"><div class="linje"><section><h3>Uke ${r.nr}</h3><p class="dus">${ukespenn(r)}${r.paagaar ? ', ikke ferdig' : ''}</p></section>
      <div><button class="rund" data-a="rapport" data-uke="${flytt(start, -7)}" aria-label="Uka før" ${start <= forste ? 'disabled' : ''}>${ikon('v')}</button><button class="rund" data-a="rapport" data-uke="${flytt(start, 7)}" aria-label="Neste uke" ${r.paagaar ? 'disabled' : ''}>${ikon('h')}</button></div></div>
    ${flis('Vekt', 'gul', v, 'kg')}<div class="to">${OMKRETS.map((o, i) => flis(o.navn, ['lilla', 'fersken'][i], r[o.id], 'cm')).join('')}</div>
    ${[v, ...OMKRETS.map(o => r[o.id])].some(x => x.naa == null) ? `<button class="alt" data-a="maaling" data-d="${r.paagaar ? idag : r.slutt}">Legg inn måling for uka</button>` : ''}
    <section class="del"><h3>Mat</h3>${m.dager ? `<p class="sum">${nf(m.netto)}<small> kcal per dag i snitt</small></p><p>${matTekst(m)}.</p>
      ${m.trent >= .5 ? `<p class="dus liten">Spist ${nf(m.spist)} − trening ${nf(m.trent)}</p>` : ''}<p class="dus liten">Protein ${nf(m.p)} g, karbo ${nf(m.k)} g, fett ${nf(m.f)} g</p>
      <p class="dus liten">${dagTekst(m.dager)} loggført, ${m.innenfor} av dem innenfor dagsmålet.${r.paagaar ? ' Dagen i dag teller fra i morgen.' : ' Dagsmålet er regnet med innstillingene du har nå.'}</p>` : `<p class="dus">${r.paagaar ? 'Ingen hele dager loggført ennå. Dagen i dag teller fra i morgen.' : 'Ingen mat loggført denne uka.'}</p>`}</section>
    <section class="del farge mint"><h3>Trening</h3>${t.okter ? `<p class="sum">${nf(t.min)}<small> min</small></p><p>${antOkter(t.okter)}, ${nf(t.kcal)} kcal</p>` : '<p>Ingen økter.</p>'}${r.ukemal ? `<p class="liten">${treningTekst(r)}</p>` : ''}</section>
    <button class="stor" data-a="delrapport">Del rapporten</button>
    ${alle.length > 1 ? `<section class="del"><h3>Uke for uke</h3><table><thead><tr><th scope="col">Uke</th><th scope="col">Vekt</th>${OMKRETS.map(o => `<th scope="col">${o.navn}</th>`).join('')}<th scope="col">Kcal</th></tr></thead><tbody>${alle.map(x => `<tr${x.start === start ? ' aria-current="true"' : ''}><th scope="row"><button class="lenke" data-a="rapport" data-uke="${x.start}" aria-label="Uke ${x.nr}">${x.nr}</button></th><td>${x.vekt.naa == null ? '–' : kg(x.vekt.naa)}</td>${OMKRETS.map(o => `<td>${x[o.id].naa == null ? '–' : kg(x[o.id].naa)}</td>`).join('')}<td>${x.mat.dager ? nf(x.mat.netto) : '–'}</td></tr>`).join('')}</tbody></table></section>` : ''}</div>`);
}
function rapportTekst() {
  const r = rapport(D, vistUke, idag), { mat: m, trening: t } = r, maalt = (x, e) => x.naa == null ? 'ikke målt' : `${kg(x.naa)} ${e} (${endringTekst(x, e).toLowerCase()})`;
  return [`CALORIQ, uke ${r.nr} (${ukespenn(r)})`, `Vekt: ${maalt(r.vekt, 'kg')}`, ...OMKRETS.map(o => `${o.navn}: ${maalt(r[o.id], 'cm')}`),
    m.dager ? `Mat: ${nf(m.netto)} kcal per dag i snitt, ${matTekst(m).toLowerCase()}. ${dagTekst(m.dager)} loggført` : 'Mat: ikke loggført',
    `Trening: ${t.okter ? `${antOkter(t.okter)}, ${nf(t.min)} min` : 'ingen økter'}${r.ukemal ? `. ${treningTekst(r)}` : ''}`].join('\n');
}

function tegnKurve() {
  const e = $('#kurve'); if (!e) return;
  const V = D.vekter.slice(-180), b = e.clientWidth, h = 220, v = 40, ned = 26, m = D.profil.malvekt;
  const lav = Math.min(m, ...V.map(x => x.kg)) - .8, hoy = Math.max(m, ...V.map(x => x.kg)) + .8, tot = Math.max(1, dagerMellom(V[0].d, V.at(-1).d));
  const X = d => v + dagerMellom(V[0].d, d) / tot * (b - v - 10), Y = k => 10 + (hoy - k) / (hoy - lav) * (h - ned - 10);
  const steg = [.5, 1, 2, 5, 10, 20, 50].find(s => (hoy - lav) / s <= 5) || 100; let s = '';
  for (let k = Math.ceil(lav / steg) * steg; k <= hoy; k += steg) s += `<path d="M${v} ${Y(k)}H${b}" stroke="var(--strek)"/><text x="${v - 8}" y="${Y(k) + 4}" text-anchor="end">${nf(k, 1)}</text>`;
  const av = D.vekter.length - V.length;
  s += `<path d="M${v} ${Y(m)}H${b}" stroke="var(--rod)" stroke-width="2" stroke-dasharray="6 5"/><text x="${b}" y="${Y(m) - 7}" text-anchor="end" style="fill:var(--rod);font-weight:600">Mål</text>
    <path d="M${V.map((x, i) => `${X(x.d).toFixed(1)} ${Y(trend(D.vekter, av + i)).toFixed(1)}`).join('L')}" stroke="var(--kurve)" stroke-width="5" stroke-linecap="round" fill="none" stroke-linejoin="round"/>` +
    V.map(x => `<circle cx="${X(x.d).toFixed(1)}" cy="${Y(x.kg).toFixed(1)}" r="3.5" fill="var(--kurve)" opacity=".4"/>`).join('') +
    `<text x="${v}" y="${h - 4}">${datoTekst(V[0].d, { day: 'numeric', month: 'short' })}</text><text x="${b}" y="${h - 4}" text-anchor="end">${datoTekst(V.at(-1).d, { day: 'numeric', month: 'short' })}</text>`;
  e.setAttribute('viewBox', `0 0 ${b} ${h}`); e.innerHTML = s;
}

const VEKTFELT = (p, navn = 'Målvekt') => `<div class="to"><label>Vekt nå (kg)<input name="vekt" inputmode="decimal" autocomplete="off" value="${felt(sisteVekt())}"></label><label>${navn} (kg)<input name="malvekt" inputmode="decimal" autocomplete="off" value="${felt(p.malvekt)}"></label></div>`;
const TEMPOFELT = p => `<fieldset class="valg"><legend>Tempo, kg ned i uka</legend>${TEMPO.map(t => `<label><input type="radio" name="tempo" value="${t}" ${t === (p.tempo ?? .5) ? 'checked' : ''}>${felt(t)}</label>`).join('')}</fieldset>`;
function aapneNyttMal() {
  aapne('Ny målvekt', `<form id="nyttmal" class="stabel" novalidate>${VEKTFELT({}, 'Ny målvekt')}${TEMPOFELT(D.profil)}
    <div class="svar" aria-live="polite"></div><p class="dus liten">Framdriften starter på nytt fra vekta di nå. Alle veiinger og alt du har loggført, blir liggende.</p><button class="stor">Lagre ny målvekt</button></form>`);
  visSvar();
}
// Navnet vises bare når det er flere å ta feil av
const brukerknapp = () => lager.brukere().length > 1 ? `<button class="bruker" data-a="bytt" aria-label="Bytt bruker. Nå: ${esc(lager.brukernavn())}">${esc(lager.brukernavn())}</button>` : '';
const brukerliste = () => lager.brukere().map(b => `<button class="rad" data-a="velgbruker" data-id="${esc(b.id)}" ${b.aktiv ? 'aria-current="true"' : ''}><span>${esc(b.navn)}</span>${b.aktiv ? '<b>Valgt</b>' : ''}</button>`).join('');
function byttTil() { // etter at lager har byttet
  D = lager.les(); venter = false; mvalg = null; nyKopi = null; lukk();
  $('#beskjed').hidden = true; // «Angre» gjaldt forrige bruker
  side = 'dag'; dag = idag; vis(); scrollTo(0, 0);
}
// Lagrer D som ny bruker når skjemaet er ferdig. Gir false hvis det ikke gikk
function fullforBruker(navn) {
  if (!venter) return true;
  if (!lager.nyBruker(D, navn)) { beskjed('Fikk ikke lagret den nye brukeren. Telefonen kan være full.'); return false; }
  venter = false; return true;
}
const NAVNFELT = v => `<label>Navn<input name="navn" autocomplete="off" maxlength="30" value="${esc(v)}"></label>`;
function visMal() {
  const p = D.profil || {}, ny = !D.profil, valg = (l, v) => l.map(([k, t]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${t}</option>`).join('');
  skjerm.innerHTML = `${ny ? `<section class="del farge lilla">${MERKE}<h1>${venter ? 'Ny bruker' : 'Fortell litt om deg selv'}</h1><p class="under">Appen trenger dette for å regne ut hvor mye du kan spise per dag. ${PROVE ? '' : 'Alt blir liggende på denne telefonen.'}</p>${venter ? `<button class="lenke" data-a="avbrytbruker">Avbryt, gå tilbake til ${esc(lager.brukernavn())}</button>` : ''}</section>` : `<header class="linje"><h1>Innstillinger</h1></header>
  <section class="del stabel"><div><h2>Brukere</h2>${brukerliste()}</div><button class="alt" data-a="nybruker">Legg til ny bruker</button></section>
  <section class="del stabel farge gul"><div><h2>Målvekt</h2><p class="stort">${felt(p.malvekt)}<small> kg</small></p><p class="under">Satt ${datoTekst(p.startdato, { day: 'numeric', month: 'long', year: 'numeric' })}. Startvekt ${kg(p.startvekt)} kg.</p></div>
    <button class="stor" data-a="nyttmal">Legg inn ny målvekt</button></section>
  <section class="del stabel"><div><h2>Påminnelse om ukas måling</h2><p class="dus">${D.paaminnelse ? paaminnelseTekst(D.paaminnelse) : 'Ikke satt opp'}</p></div><button class="alt" data-a="minn">${D.paaminnelse ? 'Endre' : 'Sett opp'}</button></section>`}
  <form id="maal" class="del stabel" novalidate>${ny ? NAVNFELT('') + VEKTFELT(p) : '<h2>Om deg</h2>' + NAVNFELT(lager.brukernavn())}
    <div class="to"><label>Høyde (cm)<input name="hoyde" inputmode="decimal" autocomplete="off" value="${felt(p.hoyde)}"></label><label>Fødselsår<input name="fodt" inputmode="numeric" autocomplete="off" value="${felt(p.fodt)}"></label></div>
    <label>Kjønn (brukes i utregningen)<select name="kjonn">${ny ? '<option value="">Velg</option>' : ''}${valg([['mann', 'Mann'], ['kvinne', 'Kvinne']], p.kjonn)}</select></label>
    <div class="felt"><label>Aktivitet i hverdagen<select name="aktivitet" aria-describedby="akttips">${valg(AKTIVITET, p.aktivitet ?? 1.375)}</select></label><p id="akttips" class="dus liten">Ikke regn med trening du legger inn i appen. Den trekkes fra dagens kalorier.</p></div>
    ${ny ? TEMPOFELT(p) : ''}
    <div class="svar" aria-live="polite"></div>
    <button class="stor">${ny ? 'Start' : 'Lagre'}</button></form>
  ${ny && !venter && lager.brukere().length > 1 ? `<section class="del"><h2>Bytt bruker</h2>${brukerliste()}</section>` : ''}
  ${stilvalg()}
  ${ny ? `<section class="del"><button class="lenke" data-a="hentkopi" ${PROVE ? 'hidden' : ''}>Hent inn sikkerhetskopi</button></section>` : `<section class="del stabel"><h2>Sikkerhetskopi</h2>
    <p class="dus">${PROVE ? 'Virker i den ferdige appen, ikke i forhåndsvisningen.' : `Alt ligger bare på denne telefonen. ${lager.brukere().length > 1 ? `Kopien gjelder bare ${esc(lager.brukernavn())}. ` : ''}${D.sistKopi ? 'Siste kopi: ' + datoTekst(D.sistKopi) + '.' : 'Du har ikke tatt kopi ennå.'}`}</p>
    ${PROVE ? '' : '<div class="to"><button class="alt" data-a="kopi">Ta kopi</button><button class="alt" data-a="hentkopi">Hent inn</button></div>'}</section>`}
  <section class="del stabel liten dus"><p>Dagsmålet er et anslag etter Mifflin-St Jeor-formelen. Appen foreslår aldri under ${nf(GOLV.mann)} kcal for menn og ${nf(GOLV.kvinne)} for kvinner. Snakk med legen først hvis du er gravid eller ammer, har diabetes eller annen sykdom, eller bruker faste medisiner.</p>
    <p>Matdata: <a class="lenke" href="https://www.matvaretabellen.no" target="_blank" rel="noopener">Matvaretabellen 2026</a>, Mattilsynet (CC BY 4.0, utdrag) og <a class="lenke" href="https://no.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a> (ODbL). Grensene for lavt og høyt i «Er maten ren?» er fra britiske helsemyndigheter. Forbruk ved trening: <a class="lenke" href="https://pacompendium.com" target="_blank" rel="noopener">2024 Adult Compendium</a>.</p></section>
  ${ny ? '' : '<section class="del"><button class="fare" data-a="slettalt">' + (lager.brukere().length > 1 ? `Slett ${esc(lager.brukernavn())}` : 'Slett alle data') + '</button></section><section class="del">' + MERKE + '</section>'}<input type="file" id="kopifil" accept=".json,.txt,application/json,text/plain" hidden>`;
  visSvar();
}

// Skjemaet i arket når det er åpent, ellers det på siden
const maalskjema = () => $('#nyttmal') ?? $('#maal');
function lesMaal() {
  // Felter skjemaet ikke har, hentes fra det som er lagret
  const f = new FormData(maalskjema()), g = D.profil || {}, t = k => f.has(k) ? tall(f.get(k)) : g[k] ?? null, ar = new Date().getFullYear();
  const p = { kjonn: f.get('kjonn') ?? g.kjonn, fodt: t('fodt'), hoyde: t('hoyde'), aktivitet: +(f.get('aktivitet') ?? g.aktivitet), malvekt: t('malvekt'), tempo: +(f.get('tempo') ?? g.tempo) }, vekt = f.has('vekt') ? t('vekt') : vektNaa();
  let feil = '';
  if ([p.fodt, p.hoyde, p.malvekt, vekt].includes(null) || !p.kjonn || (!D.profil && !f.get('navn').trim())) return { mangler: true, feil: f.has('hoyde') ? f.has('vekt') ? 'Fyll ut navn, vekt, målvekt, høyde, fødselsår og kjønn.' : 'Fyll ut høyde og fødselsår.' : 'Fyll ut vekta nå og den nye målvekta.' };
  if (vekt < 35 || vekt > 350) feil = 'Sjekk vekta. Den skal være i kilo.';
  else if (p.hoyde < 130 || p.hoyde > 230) feil = 'Sjekk høyden. Den skal være i centimeter.';
  else if (!Number.isInteger(p.fodt) || p.fodt < ar - 100 || p.fodt > ar) feil = 'Sjekk fødselsåret. Skriv fire siffer.';
  else if (ar - p.fodt < 18) feil = 'Appen er laget for voksne over 18 år.';
  else if (p.malvekt < minMalvekt(p.hoyde)) feil = `Målvekta er for lav. For høyden din går grensa for undervekt ved ${kg(minMalvekt(p.hoyde))} kg.`;
  return { p, vekt, feil };
}
function visSvar() {
  const { p, vekt, feil, mangler } = lesMaal(), s = maalskjema().querySelector('.svar');
  if (mangler) { s.innerHTML = '<p class="dus">Fyll ut feltene, så regner jeg ut dagsmålet.</p>'; return; }
  if (feil) { s.innerHTML = `<p class="feil">${feil}</p>`; return; }
  const r = plan(p, vekt), d = dagerTilMal(p, vekt);
  s.innerHTML = `<span>Du kan spise</span><strong>${nf(r.kcal)} kcal per dag</strong><p>${r.iMal ? 'Du er på eller under målvekta. Dette holder vekta stabil.'
    : `${d == null ? 'Da går det svært sakte ned.' : `Framme rundt ${datoTekst(flytt(idag, d), { month: 'long', year: 'numeric' })}.`}${r.tempo < p.tempo - .05 ? ` Tempoet blir ca. ${nf(r.tempo, 1)} kg i uka, fordi ${r.golv ? 'appen ikke går lavere i kalorier' : 'det ellers blir for raskt for vekta di'}.` : ''}`}</p>`;
}

/* ---------- Ark ---------- */
function aapne(tittel, html) {
  stoppKamera(); okt++;
  document.body.append($('#beskjed')); // ellers forsvinner den for godt når arket byttes ut
  ark.innerHTML = `<div class="arktopp"><button class="rund" data-a="lukk" aria-label="Lukk">${ikon('x')}</button><h2 id="arktittel" tabindex="-1">${esc(tittel)}</h2></div><div class="ark">${html}</div>`;
  if (!ark.open) ark.showModal();
  ark.scrollTop = 0; document.documentElement.style.overflow = 'hidden';
  return okt;
}
const lukk = () => ark.open && ark.close();
function stoppKamera() { kamera?.stopp(); kamera = null; }
ark.addEventListener('close', () => { sjekk = false; stoppKamera(); okt++; document.body.append($('#beskjed')); document.documentElement.style.overflow = ''; ark.innerHTML = ''; });

// sjekk er på når skanningen gjelder «Er maten ren?», og da loggføres ingenting
let mvalg = null, treff = [], sjekk = false;
const vareRad = (v, i) => `<button class="rad" data-a="velg" data-i="${i}"><span>${esc(v.navn)}<small>${esc([v.merke, v.kilde].filter(Boolean).join(', '))}</small></span><b>${nf(v.per100.kcal)}<small>per 100 ${v.enhet === 'ml' ? 'ml' : 'g'}</small></b></button>`;

function aapneLeggTil(m) {
  mvalg = m; sjekk = false;
  aapne('Legg til mat', `<div class="sok"><input id="sok" type="search" enterkeyhint="search" autocomplete="off" placeholder="Søk, f.eks. brunost" aria-label="Søk etter mat"></div>
    <div class="hurtig"><button class="alt" data-a="skann">Skann strekkode</button><button class="alt" data-a="nyvare">Egen vare</button><button class="alt" data-a="bare">Bare kalorier</button></div><div id="liste" class="liste"></div>`);
  lastTabell().catch(() => beskjed('Fikk ikke lastet matvarelista.')); sok();
}
function sisteBrukte() {
  const sett = new Set(), ut = [];
  for (const d of Object.keys(D.logg).sort().reverse()) for (const r of [...D.logg[d]].reverse())
    if (r.vare && D.varer[r.vare] && !sett.has(r.vare)) { sett.add(r.vare); ut.push(D.varer[r.vare]); if (ut.length >= 25) return ut; }
  return ut;
}
async function sok() {
  const q = $('#sok').value.trim(), o = okt;
  if (!q) { treff = sisteBrukte(); $('#liste').innerHTML = treff.length ? '<h3 class="dus">Sist brukt</h3>' + treff.map(vareRad).join('') : '<p class="dus">Det du legger til, dukker opp her neste gang.</p>'; return; }
  const t = await lastTabell().catch(() => []);
  if (o !== okt || $('#sok')?.value.trim() !== q) return;
  const egne = finn(Object.values(D.varer), q, 15), ids = new Set(egne.map(v => v.id));
  treff = [...egne, ...finn(t, q).filter(v => !ids.has(v.id))];
  $('#liste').innerHTML = (treff.length ? treff.map(vareRad).join('') : '<p class="dus">Ingen treff i lista på telefonen.</p>') +
    (PROVE ? '' : `<button class="alt" style="margin-top:14px" data-a="nettsok">Søk etter merkevarer på nett</button>`);
}
async function nettsok(knapp) {
  const q = $('#sok').value.trim(), o = okt; knapp.disabled = true; knapp.textContent = 'Søker …';
  try {
    const l = await offSok(q); if (o !== okt || $('#sok').value.trim() !== q) return;
    treff = l; $('#liste').innerHTML = l.length ? l.map(vareRad).join('') : '<p class="dus">Ingen treff på nett. Skann strekkoden eller legg inn varen selv.</p>';
  } catch { if (o === okt) { knapp.disabled = false; knapp.textContent = 'Fikk ikke kontakt. Prøv igjen'; } }
}

/* Skanning */
const IPHONE = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const KAMERAFEIL = {
  NotAllowedError: `Kameraet er sperret for appen. ${IPHONE ? 'Åpne Innstillinger på telefonen, velg Safari og så Kamera, og sett den til Tillat.' : 'Hold inne app-ikonet, velg Appinfo og Tillatelser, og slå på Kamera. I Chrome: trykk på ikonet foran adressen og velg Tillatelser.'}`,
  NotSupportedError: `Nettleseren her gir ikke tilgang til kameraet. Åpne siden i ${IPHONE ? 'Safari' : 'Chrome'} i stedet.`,
  NotReadableError: 'Kameraet svarer ikke. Det kan være i bruk i en annen app. Lukk den og prøv igjen.',
  NotFoundError: 'Fant ikke noe kamera.',
};
KAMERAFEIL.SecurityError = KAMERAFEIL.NotAllowedError;
async function aapneSkann() {
  if (!sjekk) mvalg ??= naaMaltid();
  const o = aapne(sjekk ? 'Er maten ren?' : 'Skann strekkode', `<div class="stabel"><div class="kamera" id="kam"><p id="kamtekst">${PROVE ? 'Kameraet virker i den ferdige appen, ikke i forhåndsvisningen.' : 'Starter kameraet …'}</p></div><p id="kamtips" class="dus liten"></p>
    <form id="kodeform" class="leggvekt"><label>Eller skriv tallene under streken<input id="kode" inputmode="numeric" autocomplete="off" maxlength="16"></label><button class="stor">Finn</button></form>
    <button class="alt" data-a="bilde">Ta bilde av strekkoden</button><input type="file" id="bildefil" accept="image/*" capture="environment" hidden>
    <p id="kodefeil" class="feil" role="alert" hidden></p></div>`);
  if (PROVE) return;
  const video = document.createElement('video'); video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
  $('#kam').prepend(video);
  setTimeout(() => { if (o === okt && !kamera && video.isConnected && !video.srcObject) $('#kamtekst').textContent = 'Venter på kameraet. Trykk Tillat hvis telefonen spør.'; }, 3000);
  try {
    const k = await startKamera(video, kode => { if (o === okt) { navigator.vibrate?.(60); slaaOpp(kode); } }, lager.kameraId.les());
    if (o !== okt) { k.stopp(); return; }
    kamera = k; $('#kamtekst').hidden = true;
    $('#kam').insertAdjacentHTML('beforeend', '<div class="sikte"></div>' + (k.lys ? '<button type="button" data-a="lys">Lys</button>' : '') + (k.neste ? '<button type="button" class="bytt" data-a="byttkamera">Bytt kamera</button>' : ''));
    if (k.fokuser) video.addEventListener('click', k.fokuser);
    $('#kamtips').innerHTML = `Hold telefonen 15–20 cm unna, med strekkoden på tvers i rammen.${k.fokuser ? ' Trykk på bildet for å fokusere.' : ''}${k.neste ? ' Blir det uskarpt, prøv et annet kamera.' : ''}`;
  } catch (e) {
    if (o !== okt) return;
    video.remove();
    $('#kamtekst').textContent = KAMERAFEIL[e.name] ?? 'Kameraet startet ikke. Prøv igjen.';
    $('#kam').insertAdjacentHTML('beforeend', '<button type="button" data-a="skann">Prøv igjen</button>');
  }
}
async function slaaOpp(kode) {
  if (sjekk) return sjekkRen(kode);
  const egen = D.varer['ean:' + kode];
  if (egen) return aapneMengde(egen);
  const o = aapne('Slår opp varen', `<p class="dus">${esc(kode)}</p>`), kropp = ark.querySelector('.ark');
  const knapper = `<button class="stor" data-a="nyvare" data-kode="${esc(kode)}">Legg inn varen selv</button><button class="alt" data-a="skann">Skann på nytt</button>`;
  if (butikkode(kode)) { $('#arktittel').textContent = 'Butikkens egen kode'; kropp.innerHTML = `<div class="stabel"><p>Slike koder brukes på løsvekt og ferskvarer, og finnes ikke i noen åpen base. Søk etter matvaren i stedet.</p><button class="stor" data-a="leggtil" data-m="${mvalg}">Søk etter mat</button></div>`; return; }
  try {
    if (PROVE) throw 0;
    const v = await offKode(kode); if (o !== okt) return;
    if (v?.navn && v.per100.kcal != null) return aapneMengde(v);
    if (v) { aapneNyVare(kode, v); beskjed('Varen mangler kalorier. Fyll inn fra pakka.'); return; }
    $('#arktittel').textContent = 'Fant ikke varen';
    kropp.innerHTML = `<div class="stabel"><p>Strekkode ${esc(kode)} er ikke registrert. Legg den inn fra pakka én gang, så husker appen den.</p>${knapper}</div>`;
  } catch {
    if (o !== okt) return;
    $('#arktittel').textContent = 'Fikk ikke slått opp varen';
    kropp.innerHTML = `<div class="stabel"><p>${PROVE ? 'Oppslag på strekkode virker i den ferdige appen, ikke i forhåndsvisningen.' : 'Sjekk nettet og prøv igjen, eller legg inn varen fra pakka.'}</p>${PROVE ? '' : `<button class="stor" data-a="slaaopp" data-kode="${esc(kode)}">Prøv igjen</button>`}${knapper.replace('stor', 'alt')}</div>`;
  }
}

/* Er maten ren? */
const SVAR = { ja: ['mint', 'Ja, maten er ren'], delvis: ['gul', 'Delvis ren'], nei: ['fersken', 'Nei, ikke ren'], vetikke: ['', 'Vet ikke'] };
const LYS = ['gronn', 'gult', 'rodt'];
let sjekket = null;
function renTekst({ svar, nova, tilsatt, antall, ukjente }) {
  if (svar === 'nei') return 'Varen er ultrabearbeidet.';
  if (svar === 'ja') return 'Lite bearbeidet og ingen kjente tilsetninger.';
  if (svar === 'delvis') return nova === 3 ? 'Varen er bearbeidet, men ikke ultrabearbeidet.' : 'Lite bearbeidet, men med tilsetninger.';
  if (!nova) return 'Basen mangler opplysninger om bearbeiding. Se på ingredienslista på pakka.';
  return antall ? `Varen ser lite bearbeidet ut, men basen kjenner ikke igjen ${nf(ukjente)} av ${nf(antall)} ingredienser.` : 'Varen ser lite bearbeidet ut, men basen mangler ingredienslista.';
}
function visRen({ vare, ren }) {
  const [farge, tittel] = SVAR[ren.svar], { nova, tilsatt, ukjente, antall, naering, drikke } = ren;
  aapne(vare.navn || 'Uten navn', `<div class="stabel renhet"><section class="del ${farge && `farge ${farge}`}"><p class="rensvar">${tittel}</p><p class="under">${renTekst(ren)}</p></section>
    <section class="del"><h3>Bearbeiding</h3><ol class="nova" role="img" aria-label="${nova ? `${nova} av 4` : 'Ukjent'}">${[1, 2, 3, 4].map(n => `<li class="${n === nova ? LYS[Math.max(0, n - 2)] : ''}">${n}</li>`).join('')}</ol>
      <p>${nova ? NOVA[nova] : 'Vet ikke'}</p></section>
    <section class="del"><h3>Tilsetninger${tilsatt?.length ? `: ${nf(tilsatt.length)}` : ''}</h3>${!tilsatt ? `<p>Vet ikke. ${antall ? `Basen kjenner ikke igjen ${nf(ukjente)} av ${nf(antall)} ingredienser.` : 'Ingredienslista mangler i basen.'}</p>` : tilsatt.length ? `<ul class="tilsatt">${tilsatt.map(t => `<li>${t.nr ? `<b>${esc(t.nr)}</b> ` : ''}${esc(t.navn)}</li>`).join('')}</ul>` : '<p>Ingen funnet</p>'}
      ${tilsatt && ukjente ? `<p class="dus liten">Basen kjenner ikke igjen ${nf(ukjente)} av ${nf(antall)} ingredienser, så det kan være flere.</p>` : ''}</section>
    <section class="del"><h3>Per 100 ${drikke ? 'ml' : 'g'}</h3><ul class="niva">${naering.map(n => `<li><span>${n.navn}</span>${n.niva == null ? '<span class="dus">Vet ikke</span>' : `<span>${nf(n.mengde, n.mengde < 1 ? 2 : 1)} g</span><b class="${LYS[n.niva]}">${NIVA[n.niva]}</b>`}</li>`).join('')}</ul></section>
    <button class="stor" data-a="ren">Skann en ny vare</button><button class="alt" data-a="loggsjekket">Legg til i loggen</button>
    <p class="dus liten">Kilde: Open Food Facts, der hvem som helst kan legge inn varer. Pakka gjelder hvis de er uenige.</p></div>`);
  sjekket = vare;
}
async function sjekkRen(kode) {
  const o = aapne('Sjekker varen', `<p class="dus">${esc(kode)}</p>`), kropp = ark.querySelector('.ark'), igjen = '<button class="alt" data-a="ren">Skann på nytt</button>';
  const vis = (tittel, tekst, knapp = '') => { $('#arktittel').textContent = tittel; kropp.innerHTML = `<div class="stabel"><p>${tekst}</p>${knapp}${igjen}</div>`; };
  if (butikkode(kode)) return vis('Butikkens egen kode', 'Slike koder brukes på løsvekt og ferskvarer, og finnes ikke i noen åpen base. Se på ingredienslista på pakka.');
  if (PROVE) return vis('Fikk ikke slått opp varen', 'Oppslag på strekkode virker i den ferdige appen, ikke i forhåndsvisningen.');
  try {
    const r = await offRen(kode); if (o !== okt) return;
    if (r) visRen(r); else vis('Vet ikke', `Strekkode ${esc(kode)} er ikke registrert i basen. Se på ingredienslista på pakka.`);
  } catch { if (o === okt) vis('Fikk ikke slått opp varen', 'Sjekk nettet og prøv igjen.', `<button class="stor" data-a="slaaopp" data-kode="${esc(kode)}">Prøv igjen</button>`); }
}

/* Egen vare */
let utkast = null;
function aapneNyVare(kode = '', v = null) {
  utkast = v;
  const g = v?.per100 || {}, f = (n, t, x, a = 'inputmode="decimal"') => `<label>${t}<input name="${n}" ${a} autocomplete="off" value="${esc(felt(x))}"></label>`;
  aapne(v?.id && D.varer[v.id] ? 'Rett varen' : 'Egen vare', `<form id="vareform" class="stabel" novalidate>${f('navn', 'Navn', v?.navn, '')}
    <p class="dus">Skriv av næringsinnholdet per 100 g eller 100 ml.</p>
    <div class="to">${f('kcal', 'Kalorier (kcal)', g.kcal)}${f('p', 'Protein (g)', g.p)}</div><div class="to">${f('k', 'Karbohydrat (g)', g.k)}${f('f', 'Fett (g)', g.f)}</div>
    <div class="to">${f('porsjon', 'Én porsjon', v?.porsjoner?.[0]?.[1])}<label>Måles i<select name="enhet"><option value="g">gram</option><option value="ml" ${v?.enhet === 'ml' ? 'selected' : ''}>milliliter</option></select></label></div>
    ${f('kode', 'Strekkode (kan stå tom)', kode || v?.kode, 'inputmode="numeric"')}<p id="varefeil" class="feil" role="alert" hidden></p><button class="stor">Lagre varen</button></form>`);
}
function lagreVare(form) {
  const f = new FormData(form), t = k => tall(f.get(k)), navn = f.get('navn').trim(), kode = normKode(f.get('kode')), kcal = t('kcal'), po = t('porsjon');
  const mak = ['p', 'k', 'f'].map(t), feil = !navn ? 'Gi varen et navn.' : kcal == null ? 'Fyll inn kalorier per 100.' : kcal > 950 ? 'Så høye tall er trolig kJ. Bruk tallet som står ved kcal.'
    : mak.reduce((a, b) => a + (b || 0), 0) > 105 ? 'Protein, karbohydrat og fett blir over 100 g til sammen. Sjekk tallene.' : kode && !gyldigKode(kode) ? 'Strekkoden stemmer ikke. Sjekk tallene.' : '';
  if (feil) { const e = $('#varefeil'); e.textContent = feil; e.hidden = false; return; }
  const v = { id: kode ? 'ean:' + kode : utkast?.id && !utkast.id.startsWith('ean:') ? utkast.id : 'egen:' + nyId(), kode, navn, merke: utkast?.merke || '',
    per100: { kcal, p: mak[0], k: mak[1], f: mak[2] }, porsjoner: po ? [['Porsjon', po], ...(utkast?.porsjoner || []).slice(1)] : [], enhet: f.get('enhet'), kilde: 'Egen vare' };
  D.varer[v.id] = v; lagre(); aapneMengde(v);
}

/* Mengde */
let valgt = null, rediger = null;
function aapneMengde(v, r = null) {
  valgt = v; rediger = r; mvalg = r?.m ?? mvalg ?? naaMaltid();
  const e = v.enhet === 'ml' ? 'ml' : 'g', po = v.porsjoner || [], forrige = r ?? Object.keys(D.logg).sort().reverse().flatMap(d => D.logg[d]).find(x => x.vare === v.id);
  // Husk forrige mengde. Ellers første porsjon, ellers 100
  const ei = forrige ? (forrige.pi != null && po[forrige.pi] ? forrige.pi : -1) : po.length ? 0 : -1;
  const antall = forrige ? Math.round(ei >= 0 ? forrige.gram / po[ei][1] * 100 : forrige.gram * 10) / (ei >= 0 ? 100 : 10) : ei >= 0 ? 1 : 100;
  aapne(v.navn, `<form id="mengdeform" class="stabel" novalidate><p class="dus">${esc([v.merke, `${nf(v.per100.kcal)} kcal per 100 ${e}`, v.kilde].filter(Boolean).join(' · '))}</p>
    <div class="to"><label>Mengde<input id="antall" inputmode="decimal" autocomplete="off" value="${felt(antall)}"></label>
    <label>Enhet<select id="enhet">${po.map(([n, g], i) => `<option value="${i}" ${i === ei ? 'selected' : ''}>${esc(n)} (${nf(g, 1)} ${e})</option>`).join('')}<option value="-1" ${ei < 0 ? 'selected' : ''}>${e === 'ml' ? 'milliliter' : 'gram'}</option></select></label></div>
    <div class="tall4" id="tall4" aria-live="polite"></div>${maltidvalg()}<button class="stor">${r ? 'Lagre' : 'Legg til'}</button>
    ${r ? '<button type="button" class="fare" data-a="slettrad">Fjern fra dagen</button>' : ''}<button type="button" class="lenke" data-a="rett">Feil tall? Rett varen</button></form>`);
  regnMengde();
}
const maltidvalg = () => `<label>Måltid<select id="maltid">${MALTID.map(([k, t]) => `<option value="${k}" ${k === mvalg ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`;
function lesMengde() {
  const a = tall($('#antall').value), i = +$('#enhet').value;
  const gram = a == null ? null : i >= 0 ? a * valgt.porsjoner[i][1] : a;
  return { gram, pi: i >= 0 ? i : null, ok: gram > 0 && gram <= 10000 };
}
function regnMengde() {
  const { gram } = lesMengde(), n = mengde(valgt.per100, gram || 0);
  $('#tall4').innerHTML = [['kcal', n.kcal], ['protein', n.p], ['karbo', n.k], ['fett', n.f]].map(([t, x], i) => `<div><b>${nf(x)}${i ? ' g' : ''}</b>${t}</div>`).join('');
}
function loggfor(rad) {
  const dagen = D.logg[dag] ||= [];
  if (rediger) { const i = dagen.findIndex(r => r.id === rediger.id); if (i >= 0) dagen[i] = { ...rad, id: rediger.id }; }
  else dagen.push({ ...rad, id: nyId() });
  lagre(); lukk(); side = 'dag'; vis(); beskjed(rediger ? 'Lagret' : `${rad.navn} er lagt til`); mvalg = null;
}
function aapneBare(r = null) {
  rediger = r; mvalg = r?.m ?? mvalg ?? naaMaltid();
  aapne('Bare kalorier', `<form id="bareform" class="stabel" novalidate><label>Hva var det?<input id="barenavn" autocomplete="off" placeholder="F.eks. middag ute" value="${esc(r?.navn)}"></label><label>Kalorier (kcal)<input id="barekcal" inputmode="decimal" autocomplete="off" value="${r ? Math.round(r.kcal) : ''}"></label>
    ${maltidvalg()}<p id="barefeil" class="feil" role="alert" hidden>Skriv inn kalorier mellom 1 og 10 000.</p><button class="stor">${r ? 'Lagre' : 'Legg til'}</button>${r ? '<button type="button" class="fare" data-a="slettrad">Fjern fra dagen</button>' : ''}</form>`);
}

/* Trening */
let okta = null, oktdag = null, gjenta = [];
function aapneOkt(d, r = null) {
  okta = r; oktdag = d; gjenta = r ? [] : sisteOkter(D.trening);
  const v = r ?? gjenta[0] ?? { type: 'gatur', innsats: 1, min: 30 };
  aapne(r ? 'Rett økta' : 'Ny treningsøkt', `<form id="oktform" class="stabel" novalidate>
    ${gjenta.length ? `<div class="liste"><h3 class="dus">Gjenta</h3>${gjenta.map((g, i) => `<button type="button" class="rad" data-a="gjentaokt" data-i="${i}"><span>${esc(g.navn)}<small>${oktTekst(g)}</small></span>${ikon('p').replace('<svg', '<svg width="22"')}</button>`).join('')}</div>` : ''}
    <label>Aktivitet<select id="okttype">${OKTER.map(([k, t]) => `<option value="${k}" ${k === v.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
    <label id="oktnavnfelt">Hva gjorde du?<input id="oktnavn" autocomplete="off" maxlength="60" value="${esc(v.type === 'annet' ? v.navn : '')}"></label>
    <label>Varighet (minutter)<input id="oktmin" inputmode="numeric" autocomplete="off" value="${felt(v.min)}"></label>
    <div class="valg">${[15, 30, 45, 60].map(m => `<button type="button" class="alt" data-a="oktmin" data-min="${m}">${m} min</button>`).join('')}</div>
    <fieldset class="valg tre"><legend>Innsats</legend>${INNSATS.map((t, i) => `<label><input type="radio" name="innsats" value="${i}" ${i === v.innsats ? 'checked' : ''}>${t}</label>`).join('')}</fieldset>
    <label>Kalorier fra klokke (kan stå tom)<input id="oktkcal" inputmode="decimal" autocomplete="off" value="${r?.egen ? felt(r.kcal) : ''}"></label>
    <div class="svar" aria-live="polite"><strong id="oktsvar"></strong><p class="dus">Trekkes fra det du har spist den dagen, så du får mer igjen av dagsmålet.</p></div>
    <p id="oktfeil" class="feil" role="alert" hidden></p><button class="stor">${r ? 'Lagre' : 'Legg til'}</button>
    ${r ? '<button type="button" class="fare" data-a="slettokt">Fjern økta</button>' : ''}</form>`);
  regnOkt();
}
function lesOkt() {
  const type = $('#okttype').value, innsats = +$('[name=innsats]:checked').value, min = tall($('#oktmin').value), k = $('#oktkcal').value.trim(), egen = k !== '';
  const kcal = egen ? tall(k) : oktKcal(type, innsats, min, vektNaa());
  const navn = type === 'annet' ? $('#oktnavn').value.trim() || 'Trening' : OKTER.find(o => o[0] === type)[1].replace(/ \(.*/, '');
  const feil = !(min >= 1 && min <= 1440) ? 'Skriv varigheten i minutter, mellom 1 og 1440.' : egen && !(kcal > 0 && kcal <= 10000) ? 'Skriv kalorier mellom 1 og 10 000, eller la feltet stå tomt.' : '';
  return { feil, rad: { type, navn, innsats, min, kcal, egen } };
}
function regnOkt() {
  const { feil, rad } = lesOkt();
  $('#oktnavnfelt').hidden = rad.type !== 'annet';
  $('#oktsvar').textContent = feil ? '–' : `${rad.egen ? '' : 'ca. '}${nf(rad.kcal)} kcal`;
}
function loggforOkt(rad) {
  const d = oktdag, dagen = D.trening[d] ||= [], ny = { ...rad, id: okta?.id ?? nyId() }, i = dagen.findIndex(r => r.id === ny.id);
  if (i >= 0) dagen[i] = ny; else dagen.push(ny);
  lagre(); lukk(); vis();
  if (i >= 0) beskjed('Lagret'); else beskjed(`${rad.navn} er lagt til`, () => { D.trening[d] = D.trening[d].filter(r => r.id !== ny.id); lagre(); vis(); });
}

/* ---------- Handlinger ---------- */
const A = {
  vis: b => { side = b.dataset.v; dag = idag; vis(); scrollTo(0, 0); },
  bla: b => { dag = flytt(dag, +b.dataset.n); vis(); },
  lukk: () => { lukk(); mvalg = null; },
  leggtil: b => aapneLeggTil(b.dataset.m),
  skann: b => { if (b.closest('nav')) { mvalg = null; sjekk = false; if (side !== 'dag') dag = idag; } aapneSkann(); },
  ren: () => { sjekk = true; aapneSkann(); },
  loggsjekket: () => {
    const v = sjekket; sjekk = false; mvalg = null; if (side !== 'dag') dag = idag;
    if (D.varer[v.id]) return aapneMengde(D.varer[v.id]);
    if (v.navn && v.per100.kcal != null) return aapneMengde(v);
    aapneNyVare(v.kode, v); beskjed('Varen mangler kalorier eller navn. Fyll inn fra pakka.');
  },
  bilde: () => {
    // Kamera-appen legger denne i bakgrunnen, og da lukkes arket hvis kameraet her fortsatt er på
    stoppKamera(); okt++; $('#kam').innerHTML = `<p id="kamtekst">Kameraet er av mens du tar bildet.</p><button type="button" data-a="skann">Skann i stedet</button>`;
    $('#bildefil').click();
  },
  byttkamera: () => { lager.kameraId.skriv(kamera.neste); aapneSkann(); },
  lys: b => b.textContent = kamera.lys() ? 'Lys av' : 'Lys',
  slaaopp: b => slaaOpp(b.dataset.kode),
  nyvare: b => aapneNyVare(b.dataset.kode),
  rett: () => aapneNyVare(valgt.kode, valgt),
  bare: () => aapneBare(),
  velg: b => aapneMengde(treff[+b.dataset.i]),
  nettsok,
  endre: b => {
    const r = D.logg[dag].find(x => x.id === b.dataset.id);
    if (!r.gram) return aapneBare(r);
    // Raden husker sine egne tall, så den kan endres selv om varen er borte
    aapneMengde(D.varer[r.vare] ?? { id: r.vare, navn: r.navn, merke: '', enhet: r.enhet, porsjoner: [], per100: Object.fromEntries(['kcal', 'p', 'k', 'f'].map(n => [n, (r[n] || 0) / r.gram * 100])) }, r);
  },
  nyttmal: aapneNyttMal,
  nyokt: () => aapneOkt(dag),
  endreokt: b => aapneOkt(b.dataset.d, D.trening[b.dataset.d].find(r => r.id === b.dataset.id)),
  ukemal: aapneUkemal,
  slettukemal: () => { const m = D.ukemal; D.ukemal = null; lagre(); lukk(); vis(); beskjed('Ukemålet er fjernet', () => { D.ukemal = m; lagre(); vis(); }); },
  oktmin: b => { $('#oktmin').value = b.dataset.min; regnOkt(); },
  // Vekta kan ha endret seg, så anslaget regnes på nytt. Tall fra klokka kopieres ikke
  gjentaokt: b => { const { type, navn, innsats, min } = gjenta[+b.dataset.i]; loggforOkt({ type, navn, innsats, min, kcal: oktKcal(type, innsats, min, vektNaa()), egen: false }); },
  slettokt: () => {
    const d = oktdag, i = D.trening[d].findIndex(r => r.id === okta.id), [r] = D.trening[d].splice(i, 1);
    lagre(); lukk(); vis(); beskjed(`${r.navn} er fjernet`, () => { D.trening[d].splice(i, 0, r); lagre(); vis(); });
  },
  slettrad: () => {
    const d = dag, i = D.logg[d].findIndex(r => r.id === rediger.id), [r] = D.logg[d].splice(i, 1);
    lagre(); lukk(); vis(); mvalg = null; beskjed(`${r.navn} er fjernet`, () => { (D.logg[d] ||= []).splice(i, 0, r); lagre(); vis(); });
  },
  somigar: b => {
    const d = dag, nye = D.logg[flytt(d, -1)].filter(r => r.m === b.dataset.m).map(r => ({ ...r, id: nyId() }));
    (D.logg[d] ||= []).push(...nye); lagre(); vis();
    beskjed('Kopiert', () => { D.logg[d] = D.logg[d].filter(r => !nye.some(n => n.id === r.id)); lagre(); vis(); });
  },
  endrevekt: b => {
    const v = D.vekter.find(x => x.d === b.dataset.d);
    aapne(datoTekst(v.d), `<form id="vektform" data-d="${esc(v.d)}" class="stabel" novalidate><label>Vekt (kg)<input id="endretvekt" inputmode="decimal" autocomplete="off" value="${felt(v.kg)}"></label><p id="endrefeil" class="feil" role="alert" hidden>${VEKTFEIL}</p><button class="stor">Lagre</button>
      ${D.vekter.length > 1 ? `<button type="button" class="fare" data-a="slettvekt" data-d="${esc(v.d)}">Slett veiingen</button>` : ''}</form>`);
  },
  slettvekt: b => {
    const v = D.vekter.find(x => x.d === b.dataset.d); D.vekter = D.vekter.filter(x => x !== v);
    lagre(); lukk(); vis(); beskjed('Veiingen er slettet', () => { settVekt(v.d, v.kg); vis(); });
  },
  endreomkrets: b => {
    const o = omkrets(b.dataset.o), v = D[o.liste].find(x => x.d === b.dataset.d);
    aapne(datoTekst(v.d), `<form id="omkretsform" data-o="${o.id}" data-d="${esc(v.d)}" class="stabel" novalidate><label>${o.navn} (cm)<input id="endretomkrets" inputmode="decimal" autocomplete="off" value="${felt(v.cm)}"></label><p id="omkretsfeil" class="feil" role="alert" hidden>${omkretsfeil(o)}</p><button class="stor">Lagre</button>
      <button type="button" class="fare" data-a="slettomkrets" data-o="${o.id}" data-d="${esc(v.d)}">Slett målingen</button></form>`);
  },
  slettomkrets: b => {
    const o = omkrets(b.dataset.o), v = D[o.liste].find(x => x.d === b.dataset.d); D[o.liste] = D[o.liste].filter(x => x !== v);
    lagre(); lukk(); vis(); beskjed('Målingen er slettet', () => { settOmkrets(o, v.d, v.cm); vis(); });
  },
  maaling: b => aapneMaaling(b.dataset.d),
  minn: aapnePaaminnelse,
  // Lenka åpner kalenderen selv. Her huskes bare valget, så påminnelsen i appen følger samme dag
  lagreminn: () => { D.paaminnelse = lesMinn(); lagre(); vis(); },
  slettminn: () => { D.paaminnelse = null; lagre(); lukk(); vis(); beskjed('Dagen er fjernet. Slett også hendelsen i kalenderen.'); },
  rapport: b => aapneRapport(b.dataset.uke),
  delrapport: async () => {
    const text = rapportTekst();
    if (navigator.share) try { return await navigator.share({ title: 'Ukesrapport', text }); } catch (e) { if (e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); beskjed('Rapporten er kopiert. Lim den inn der du vil.'); } catch { beskjed('Fikk ikke delt rapporten.'); }
  },
  kopi: async () => {
    D.sistKopi = idag; D.kopiUtsatt = null;
    const hvem = lager.brukere().length > 1 ? lager.brukernavn().toLowerCase().replace(/[^a-zæøå0-9]+/g, '-') + '-' : '', navn = `caloriq-${hvem}${idag}.json`, fil = new File([JSON.stringify(D)], navn, { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(fil); a.download = navn; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    lagre(); vis();
    // Nedlastinger ligger på samme telefon. Chrome deler ikke .json, så den delte kopien heter .txt
    const ut = new File([fil], navn.replace('.json', '.txt'), { type: 'text/plain' });
    if (navigator.canShare?.({ files: [ut] })) beskjed('Kopien ligger i nedlastinger. Lagre den utenfor telefonen også.', async () => {
      try { await navigator.share({ files: [ut] }); } catch (e) { if (e.name !== 'AbortError') beskjed('Fikk ikke delt kopien. Den ligger i nedlastinger.'); }
    }, 'Del');
    else beskjed('Kopien ligger i nedlastinger. Lagre den utenfor telefonen også.');
  },
  utsettkopi: () => { D.kopiUtsatt = flytt(idag, KOPI.utsett); lagre(); vis(); beskjed('Du får en ny påminnelse om en uke'); },
  hentkopi: () => $('#kopifil').click(),
  brukkopi: () => { const for_ = D; const navn = !for_.profil && $('#maal [name=navn]')?.value.trim(); D = nyKopi; if (!fullforBruker(navn)) { D = for_; return; } if (navn) lager.navngi(navn); lagre(); lukk(); side = D.profil ? 'dag' : 'mal'; dag = idag; vis(); beskjed('Kopien er hentet inn'); },
  slettalt: () => aapne(lager.brukere().length > 1 ? `Slette ${lager.brukernavn()}?` : 'Slette alt?', (lager.brukere().length > 1 ? '<p>De andre brukerne blir ikke rørt.</p>' : '') + '<div class="stabel"><p>Mål, veiinger, kroppsmål, trening og alt annet du har loggført blir borte. Det kan ikke angres.</p><button class="stor" data-a="lukk">Behold</button><button class="fare" data-a="slettnaa">Slett alt</button></div>'),
  slettnaa: () => { lager.slett(); byttTil(); },
  nybruker: () => { venter = true; D = { ...lager.tom(), varer: { ...D.varer } }; $('#beskjed').hidden = true; side = 'mal'; vis(); scrollTo(0, 0); },
  bytt: () => aapne('Bytt bruker', `<div class="liste">${brukerliste()}</div><button class="alt" style="margin-top:14px" data-a="nybrukerark">Legg til ny bruker</button>`),
  avbrytbruker: () => { byttTil(); side = 'mal'; vis(); },
  nybrukerark: () => { lukk(); A.nybruker(); },
  velgbruker: b => {
    if (lager.brukere().find(x => x.aktiv)?.id === b.dataset.id) { lukk(); return; }
    lager.velg(b.dataset.id); byttTil(); beskjed(`Nå logger du for ${lager.brukernavn()}`);
  },
};
let nyKopi = null;
function settVekt(d, v) { D.vekter = [...D.vekter.filter(x => x.d !== d), { d, kg: v }].sort((a, b) => a.d < b.d ? -1 : 1); lagre(); }
const omkrets = id => OMKRETS.find(o => o.id === id);
function settOmkrets(o, d, v) { D[o.liste] = [...D[o.liste].filter(x => x.d !== d), { d, cm: v }].sort((a, b) => a.d < b.d ? -1 : 1); lagre(); }
const VEKTFEIL = 'Skriv vekta i kilo, mellom 35 og 350.', omkretsfeil = o => `Skriv ${o.ord}et i centimeter, mellom 40 og 250.`;
const gyldigVekt = v => v != null && v >= 35 && v <= 350;

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b); });
document.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  if (f.id === 'maal' || f.id === 'nyttmal') {
    const { p, vekt, feil } = lesMaal();
    if (feil) { const s = f.querySelector('.svar'); s.innerHTML = `<p class="feil">${feil}</p>`; s.scrollIntoView({ block: 'center' }); return; }
    const ny = !D.profil, nyttMal = !ny && D.profil.malvekt !== p.malvekt;
    if (f.elements.vekt && vekt !== sisteVekt()) settVekt(idag, vekt);
    // Start fra snittet, slik Vekt-siden regner. Ellers ser et nytt mål ut til å ha framdrift fra første stund
    D.profil = { ...p, utenTrening: f.id === 'maal' || D.profil.utenTrening, startvekt: ny || nyttMal ? vektNaa() : D.profil.startvekt, startdato: ny || nyttMal ? idag : D.profil.startdato };
    if (f.id === 'nyttmal') { lagre(); lukk(); vis(); beskjed(nyttMal ? 'Den nye målvekta er lagret' : 'Lagret'); return; }
    const navn = f.elements.navn?.value.trim();
    if (!fullforBruker(navn)) { D.profil = null; D.vekter = []; return; }
    if (navn) lager.navngi(navn);
    lagre(); navigator.storage?.persist?.().catch(() => {}); side = 'dag'; dag = idag; vis(); scrollTo(0, 0); beskjed(ny ? 'Klar! Legg til det første måltidet.' : 'Innstillingene er lagret');
  } else if (f.id === 'veiing' || f.id === 'vektform') {
    const v = tall($(f.id === 'veiing' ? '#nyvekt' : '#endretvekt').value);
    if (!gyldigVekt(v)) { const x = $(f.id === 'veiing' ? '#vektfeil' : '#endrefeil'); x.textContent = VEKTFEIL; x.hidden = false; return; }
    settVekt(f.dataset.d || dag, v); lukk(); vis(); beskjed('Vekta er lagret');
  } else if (f.id === 'omkretsform') {
    const v = tall($('#endretomkrets').value);
    if (!gyldigOmkrets(v)) { $('#omkretsfeil').hidden = false; return; }
    settOmkrets(omkrets(f.dataset.o), f.dataset.d, v); lukk(); vis(); beskjed('Målingen er lagret');
  } else if (f.id === 'maalingform') {
    // Felter kan stå tomme, men det som er skrevet må være gyldig
    const d = $('#maaldato').value, a = $('#maalvekt').value.trim(), v = tall(a), nye = OMKRETS.map(o => [o, $('#maal' + o.id).value.trim()]).filter(x => x[1]), galt = nye.find(x => !gyldigOmkrets(tall(x[1])));
    const feil = !/^\d{4}-\d\d-\d\d$/.test(d) || d > idag ? 'Velg en dato som ikke er fram i tid.' : !a && !nye.length ? 'Fyll inn minst ett av målene.' : a && !gyldigVekt(v) ? VEKTFEIL : galt ? omkretsfeil(galt[0]) : '';
    if (feil) { const x = $('#maalingfeil'); x.textContent = feil; x.hidden = false; return; }
    if (a) settVekt(d, v);
    for (const [o, t] of nye) settOmkrets(o, d, tall(t));
    vis(); aapneRapport(ukestart(d)); beskjed('Målingen er lagret');
  } else if (f.id === 'kodeform') {
    const k = normKode($('#kode').value), x = $('#kodefeil');
    if (!gyldigKode(k)) { x.textContent = 'Koden stemmer ikke. Den skal ha 8 eller 13 siffer.'; x.hidden = false; return; }
    slaaOpp(k);
  } else if (f.id === 'vareform') lagreVare(f);
  else if (f.id === 'mengdeform') {
    const { gram, pi, ok } = lesMengde(); if (!ok) { beskjed('Skriv inn en mengde.'); $('#antall').focus(); return; }
    const { sok: _, ...v } = valgt; if (v.id) D.varer[v.id] ??= v;
    loggfor({ m: $('#maltid').value, navn: v.navn, vare: v.id, gram, pi, enhet: v.enhet, ...mengde(v.per100, gram) });
  } else if (f.id === 'ukemalform') {
    const m = { type: f.elements.maltype.value, antall: tall($('#malantall').value) };
    if (!gyldigUkemal(m)) { const x = $('#ukemalfeil'); x.textContent = `Skriv et helt tall mellom 1 og ${m.type === 'min' ? '5000' : '30'}.`; x.hidden = false; return; }
    D.ukemal = m; lagre(); lukk(); vis(); beskjed('Ukemålet er lagret');
  } else if (f.id === 'oktform') {
    const { feil, rad } = lesOkt(); if (feil) { const x = $('#oktfeil'); x.textContent = feil; x.hidden = false; return; }
    loggforOkt(rad);
  } else if (f.id === 'bareform') {
    const k = tall($('#barekcal').value); if (!(k > 0 && k <= 10000)) { $('#barefeil').hidden = false; return; }
    loggfor({ m: $('#maltid').value, navn: $('#barenavn').value.trim() || 'Kalorier', kcal: k, p: 0, k: 0, f: 0 });
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'sok') sok();
  else if (e.target.closest('#maal, #nyttmal')) visSvar();
  else if (e.target.closest('#oktform')) regnOkt();
  else if (e.target.name === 'maltype') $('#malantall').value = D.ukemal?.type === e.target.value ? D.ukemal.antall : e.target.value === 'min' ? 150 : 3;
  else if (e.target.closest('#minnform')) settMinnlenker();
  else if (e.target.id === 'maltid') mvalg = e.target.value;
  else if (e.target.id === 'antall') regnMengde();
  else if (e.target.id === 'enhet') { $('#antall').value = +e.target.value >= 0 ? '1' : '100'; regnMengde(); }
});
document.addEventListener('change', async e => {
  if (e.target.name === 'stil') { settStil(e.target.value); if (!lager.stil.skriv(stil)) beskjed('Fikk ikke lagret valget.'); return; }
  if (e.target.id === 'bildefil' && e.target.files[0]) {
    const o = okt, x = $('#kodefeil'), knapp = $('[data-a=bilde]'); x.hidden = true; knapp.disabled = true; knapp.textContent = 'Leser bildet …';
    const kode = await lesBilde(e.target.files[0]).catch(() => null);
    if (o !== okt) return;
    if (kode) return slaaOpp(kode);
    e.target.value = ''; knapp.disabled = false; knapp.textContent = 'Ta bilde av strekkoden';
    x.textContent = 'Fant ingen strekkode i bildet. Hold telefonen rett over, med hele koden skarp i bildet.'; x.hidden = false; return;
  }
  if (e.target.id !== 'kopifil' || !e.target.files[0]) return;
  try {
    nyKopi = lager.lesKopi(await e.target.files[0].text());
    if (!D.profil) return A.brukkopi();
    aapne('Hente inn kopien?', `<div class="stabel"><p>Kopien har ${nyKopi.vekter.length} veiinger, ${OMKRETS.map(o => `${nyKopi[o.liste].length} ${o.ord}`).join(', ')}, ${Object.keys(nyKopi.logg).length} dager med mat og ${Object.values(nyKopi.trening).flat().length} treningsøkter. Den erstatter alt som ligger ${lager.brukere().length > 1 ? `hos ${esc(lager.brukernavn())}` : 'i appen'} nå.</p><button class="stor" data-a="brukkopi">Hent inn</button><button class="alt" data-a="lukk">Avbryt</button></div>`);
  } catch { beskjed('Fila er ikke en kopi fra CALORIQ.'); }
  e.target.value = '';
});
// Ny dag mens appen lå i bakgrunnen, og kamera av når den forlates
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (kamera) lukk(); return; }
  const n = dagKey(); if (n !== idag) { if (dag === idag) dag = n; idag = n; if (!ark.open && D.profil) vis(); }
});
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(tegnKurve, 150); });

settStil(stil);
vis();
if (!PROVE && 'serviceWorker' in navigator) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});

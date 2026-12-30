// Strekkodeskanning. Bruker telefonens egen leser når den finnes, ellers ZXing (lib/)
import { gyldigKode, normKode } from './mat.js';

function lastSkript(src) {
  return new Promise((ok, feil) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => feil(new Error('Fikk ikke lastet leseren'));
    document.head.append(s);
  });
}

async function lagLeser() {
  let egen = null;
  if ('BarcodeDetector' in window) {
    try {
      const f = await BarcodeDetector.getSupportedFormats();
      if (f.includes('ean_13')) egen = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'].filter(x => f.includes(x)) });
    } catch { /* bruk ZXing */ }
  }
  if (!window.ZXing) await lastSkript('lib/zxing.min.js').catch(e => { if (!egen) throw e; });
  const Z = window.ZXing, les = Z && new Z.MultiFormatReader();
  les?.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A]], [Z.DecodeHintType.TRY_HARDER, true]]));
  // Den innebygde leseren svarer ikke på alle telefoner, så ZXing prøver også
  return async lerret => {
    const svar = egen && (await egen.detect(lerret).catch(() => []))[0]?.rawValue;
    if (svar || !les) return svar || null;
    try { return les.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(lerret)))).getText(); }
    catch { return null; }
  };
}

// Glatter over (2r + 1) piksler, først bortover og så nedover
function glatt(inn, b, h, r) {
  for (const [steg, linjer, hopp, n] of [[1, h, b, b], [b, b, 1, h]]) {
    const ut = new Float32Array(inn.length);
    for (let l = 0; l < linjer; l++) {
      const p = l * hopp, v = i => inn[p + Math.max(0, Math.min(n - 1, i)) * steg];
      let t = 0; for (let i = -r; i <= r; i++) t += v(i);
      for (let i = 0; i < n; i++) { ut[p + i * steg] = t / (2 * r + 1); t += v(i + r + 1) - v(i - r); }
    }
    inn = ut;
  }
  return inn;
}
// Henter fram strekene i et litt uskarpt bilde
function skjerp(c, b, h) {
  const d = c.getImageData(0, 0, b, h), p = d.data, g = new Float32Array(b * h);
  for (let i = 0; i < g.length; i++) g[i] = p[i * 4] * .3 + p[i * 4 + 1] * .59 + p[i * 4 + 2] * .11;
  const rolig = glatt(g, b, h, 1), snitt = glatt(glatt(rolig, b, h, 4), b, h, 4);
  for (let i = 0; i < g.length; i++) p[i * 4] = p[i * 4 + 1] = p[i * 4 + 2] = rolig[i] + 8 * (rolig[i] - snitt[i]);
  c.putImageData(d, 0, 0);
}

const evner = spor => { try { return spor.getCapabilities?.() ?? {}; } catch { return {}; } };
const pause = ms => new Promise(ok => setTimeout(ok, ms));

// Starter kameraet i <video>. vedKode kalles én gang. onsket er id-en til kameraet som ble brukt sist.
// Gir { stopp, lys, fokuser, id, neste }. neste er id-en til et annet kamera på baksiden, eller null
export async function start(video, vedKode, onsket = null) {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotSupportedError');
  const STR = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  const hent = v => navigator.mediaDevices.getUserMedia({ audio: false, video: v });
  const bak = () => hent({ facingMode: { ideal: 'environment' }, ...STR })
    // Noen telefoner klarer ikke den oppløsningen. Da holder det med et hvilket som helst bilde
    .catch(e => ['NotReadableError', 'OverconstrainedError', 'AbortError'].includes(e.name) ? hent({ facingMode: 'environment' }) : Promise.reject(e));
  const aapne = id => hent({ deviceId: { exact: id }, ...STR });
  const slukk = s => s.getTracks().forEach(t => t.stop());
  let strom = onsket ? await aapne(onsket).catch(bak) : await bak(), aktiv = true;
  const stopp = () => { aktiv = false; slukk(strom); video.srcObject = null; };
  try {
    const idNaa = () => strom.getVideoTracks()[0].getSettings().deviceId;
    // Navnene kommer først når brukeren har sagt ja til kameraet
    const kameraer = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'videoinput' && /back|rear|environment|bak/i.test(d.label)).map(d => d.deviceId);
    const vis = async () => {
      video.srcObject = strom;
      // Egen feil, ellers ser en avspillingssperre ut som et nei til kameraet
      await video.play().catch(() => { throw new DOMException('', 'AbortError'); });
      if (!evner(strom.getVideoTracks()[0]).focusMode) await pause(400); // Android melder evnene litt etter start
    };
    await vis();
    // Vidvinkelen på mange telefoner har fast fokus og blir uskarp på nært hold. Finn et kamera som kan fokusere
    const fast = () => { const f = evner(strom.getVideoTracks()[0]).focusMode; return f?.length && !f.includes('continuous'); };
    if (!onsket && fast()) for (const id of kameraer.filter(k => k !== idNaa())) {
      const forst = idNaa(); slukk(strom);
      strom = await aapne(id).catch(() => aapne(forst)); await vis();
      if (!fast()) break;
    }

    const spor = strom.getVideoTracks()[0], kan = evner(spor), valg = {};
    // Alt sendes samlet, for et nytt kall opphever det forrige
    const still = nytt => { Object.assign(valg, nytt); return spor.applyConstraints({ advanced: Object.entries(valg).map(([k, v]) => ({ [k]: v })) }).catch(() => {}); };
    // Med zoom kan telefonen holdes lenger unna, der kameraet klarer å fokusere
    if (kan.zoom?.max >= 1.5) valg.zoom = Math.min(2, kan.zoom.max);
    if (kan.focusMode?.includes('continuous')) valg.focusMode = 'continuous';
    if (Object.keys(valg).length) await still({});
    let sist = Date.now();
    const kanFokusere = kan.focusMode?.includes('single-shot');
    const fokuser = async () => {
      if (!kanFokusere) return;
      sist = Date.now();
      await still({ pointsOfInterest: [{ x: .5, y: .5 }], focusMode: 'single-shot' });
      await pause(1500);
      if (aktiv && valg.focusMode === 'single-shot' && Date.now() - sist >= 1400 && kan.focusMode.includes('continuous')) still({ focusMode: 'continuous' });
    };

    const les = await lagLeser();
    const lerret = document.createElement('canvas'), c = lerret.getContext('2d', { willReadFrequently: true });
    let forrige = null, nr = 0;
    const runde = async () => {
      if (!aktiv) return;
      const { videoWidth: vb, videoHeight: vh } = video;
      if (vb) {
        // Annenhver gang: hele bildet som det er, og feltet rundt siktet skjerpet
        const skarp = nr++ % 2 === 1, b = vb * 0.9, h = vh * (skarp ? 0.35 : 0.6), skala = Math.min(1, 1000 / b);
        lerret.width = b * skala; lerret.height = h * skala;
        c.drawImage(video, (vb - b) / 2, (vh - h) / 2, b, h, 0, 0, lerret.width, lerret.height);
        if (skarp) skjerp(c, lerret.width, lerret.height);
        const kode = await les(lerret).catch(() => null);
        if (!aktiv) return;
        if (kode && gyldigKode(kode)) {
          if (kode === forrige) { stopp(); vedKode(normKode(kode)); return; } // samme svar to ganger
          forrige = kode;
        }
        if (Date.now() - sist > 4000) fokuser(); // fokus kan ha låst seg på bakgrunnen
      }
      setTimeout(runde, 60);
    };
    runde();
    let pa = false;
    const id = idNaa(), i = kameraer.indexOf(id);
    return { stopp, id, neste: kameraer.length > 1 ? kameraer[(i + 1) % kameraer.length] : null, fokuser: kanFokusere ? fokuser : null,
      lys: kan.torch ? () => { pa = !pa; still({ torch: pa }); return pa; } : null };
  } catch (e) { stopp(); throw e; }
}

// Leser strekkoden fra et bilde tatt med telefonens egen kamera-app. Gir null når den ikke finnes
export async function lesBilde(fil) {
  const url = URL.createObjectURL(fil);
  try {
    const bilde = new Image(); bilde.src = url; await bilde.decode();
    const les = await lagLeser(), lerret = document.createElement('canvas'), c = lerret.getContext('2d', { willReadFrequently: true });
    const { naturalWidth: b, naturalHeight: h } = bilde;
    // Hele bildet først, så midten. Koden kan ligge på tvers, derfor også snudd
    for (const utsnitt of [1, 0.6, 0.35]) for (const maks of [1000, 1800]) for (const snu of [false, true]) {
      const ub = b * utsnitt, uh = h * utsnitt, skala = Math.min(1, maks / Math.max(ub, uh)), w = Math.round(ub * skala), k = Math.round(uh * skala);
      lerret.width = snu ? k : w; lerret.height = snu ? w : k;
      if (snu) { c.translate(k, 0); c.rotate(Math.PI / 2); }
      c.drawImage(bilde, (b - ub) / 2, (h - uh) / 2, ub, uh, 0, 0, w, k);
      for (const skarp of [false, true]) {
        if (skarp) { c.setTransform(1, 0, 0, 1, 0, 0); skjerp(c, lerret.width, lerret.height); }
        const kode = await les(lerret).catch(() => null);
        if (kode && gyldigKode(kode)) return normKode(kode);
      }
    }
    return null;
  } finally { URL.revokeObjectURL(url); }
}

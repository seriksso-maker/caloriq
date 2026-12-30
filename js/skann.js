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
  if ('BarcodeDetector' in window) {
    try {
      const f = await BarcodeDetector.getSupportedFormats();
      if (f.includes('ean_13')) {
        const d = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a'].filter(x => f.includes(x)) });
        return async lerret => (await d.detect(lerret))[0]?.rawValue ?? null;
      }
    } catch { /* prøv ZXing */ }
  }
  if (!window.ZXing) await lastSkript('lib/zxing.min.js');
  const Z = window.ZXing;
  const les = new Z.MultiFormatReader();
  les.setHints(new Map([[Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A]], [Z.DecodeHintType.TRY_HARDER, true]]));
  return async lerret => {
    try { return les.decodeWithState(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(lerret)))).getText(); }
    catch { return null; }
  };
}

// Starter kameraet i <video>. Gir { stopp, lys }. vedKode kalles én gang
export async function start(video, vedKode) {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotFoundError');
  let aktiv = true;
  const strom = await navigator.mediaDevices.getUserMedia({
    audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
  });
  const spor = strom.getVideoTracks()[0];
  const stopp = () => { aktiv = false; strom.getTracks().forEach(t => t.stop()); video.srcObject = null; };
  try {
    video.srcObject = strom;
    await video.play();
    const les = await lagLeser();
    const lerret = document.createElement('canvas'), c = lerret.getContext('2d', { willReadFrequently: true });
    let forrige = null;
    const runde = async () => {
      if (!aktiv) return;
      const { videoWidth: vb, videoHeight: vh } = video;
      if (vb) {
        const b = vb * 0.9, h = vh * 0.6, skala = Math.min(1, 1000 / b);
        lerret.width = b * skala; lerret.height = h * skala;
        c.drawImage(video, (vb - b) / 2, (vh - h) / 2, b, h, 0, 0, lerret.width, lerret.height);
        const kode = await les(lerret).catch(() => null);
        if (!aktiv) return;
        if (kode && gyldigKode(kode)) {
          if (kode === forrige) { stopp(); vedKode(normKode(kode)); return; } // samme svar to ganger
          forrige = kode;
        }
      }
      setTimeout(runde, 90);
    };
    runde();
  } catch (e) { stopp(); throw e; }
  const harLys = !!spor.getCapabilities?.().torch;
  let pa = false;
  return { stopp, lys: harLys ? () => { pa = !pa; spor.applyConstraints({ advanced: [{ torch: pa }] }).catch(() => {}); return pa; } : null };
}

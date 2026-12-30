// Reads barcodes on the phone. Safari has no reader of its own, so zxing-wasm 3.1.9 does it (MIT, zxing/LICENSE.txt). No picture leaves the phone.
import { isCode } from './foods.js';
let cam = null, lib = null;
const reader = () => lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'zxing/zxing.js'; s.onload = () => { ZXingWASM.prepareZXingModule({ overrides: { locateFile: () => new URL('zxing/zxing_reader.wasm', document.baseURI).href } }); ok(ZXingWASM); }; s.onerror = () => { lib = null; no(new Error('reader')); }; document.head.append(s); });
const codeIn = async (img, z) => (await z.readBarcodes(img, { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 })).find(x => x.isValid !== false && isCode(x.text))?.text;
export const photo = async file => codeIn(file, await reader());
export function stop() { if (!cam) return; clearTimeout(cam.timer); cam.stream?.getTracks().forEach(t => t.stop()); cam = null; }
export async function start(video, say, found) {
  stop(); const me = cam = {}, mine = () => cam === me;
  try {
    me.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }); if (!mine()) { me.stream.getTracks().forEach(t => t.stop()); return; }
    me.stream.getVideoTracks()[0].applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {}); video.srcObject = me.stream; await video.play(); if (!mine()) return; say('Hold the barcode in front of the camera.');
  } catch (e) { if (!mine()) return; stop(); video.hidden = true; say(`${e?.name === 'NotAllowedError' ? 'The camera isn’t allowed.' : 'The camera doesn’t start.'} Take a photo of the barcode instead, or type the number.`); return; }
  let z; try { z = await reader(); } catch { if (mine()) say('The barcode reader didn’t load. Type the number instead.'); return; }
  const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const look = async () => {
    if (!mine()) return;
    if (video.videoWidth) try { const w = video.videoWidth, h = video.videoHeight, cw = Math.round(w * .9), ch = Math.round(h * .7); c.width = cw; c.height = ch; x.drawImage(video, (w - cw) / 2, (h - ch) / 2, cw, ch, 0, 0, cw, ch); const code = await codeIn(x.getImageData(0, 0, cw, ch), z); if (!mine()) return; if (code) { stop(); found(code); return; } } catch { /* the next picture may work */ }
    me.timer = setTimeout(look, 120);
  }; look();
}

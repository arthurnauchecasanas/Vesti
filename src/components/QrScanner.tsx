import { useEffect, useRef, useState } from 'react';
import { X, Keyboard } from 'lucide-react';
import { codeFromText } from '../services/friends/code';

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/**
 * Full-screen camera that reads a friend's QR code. Uses the browser's BarcodeDetector when it has one
 * (Chrome, Android), otherwise decodes the frames with jsQR (Safari, Firefox).
 */
export function QrScanner({ onCode, onClose }: { onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'starting' | 'live' | 'error'>('starting');
  const [hint, setHint] = useState<string | null>(null);
  const done = useRef(false);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let raf = 0;
    let alive = true;
    const canvas = document.createElement('canvas');
    const found = (text: string) => {
      if (done.current) return;
      const code = codeFromText(text);
      if (!code) { setHint('Ce QR code n’est pas un code d’ami VESTY.'); return; }
      done.current = true;
      navigator.vibrate?.(40);
      onCode(code);
    };
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no camera');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!alive) { stream.getTracks().forEach((t) => t.stop()); return; }
        const v = video.current!;
        v.srcObject = stream;
        await v.play().catch(() => {});
        setState('live');
        const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
        const detector = BD ? new BD({ formats: ['qr_code'] }) : null;
        const jsQR = detector ? null : (await import('jsqr')).default;
        let last = 0;
        const tick = async (t: number) => {
          if (!alive || done.current) return;
          if (t - last > 180 && v.videoWidth) {
            last = t;
            try {
              if (detector) {
                const r = await detector.detect(v);
                if (r[0]) found(r[0].rawValue);
              } else if (jsQR) {
                const scale = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
                canvas.width = Math.round(v.videoWidth * scale); canvas.height = Math.round(v.videoHeight * scale);
                const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
                ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const r = jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
                if (r?.data) found(r.data);
              }
            } catch { /* next frame */ }
          }
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      } catch {
        if (alive) setState('error');
      }
    })();
    return () => { alive = false; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onCode]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  return (
    <div className="camera qr-scan" role="dialog" aria-modal="true" aria-label="Scanner le QR code d’un ami">
      <video ref={video} playsInline muted autoPlay />
      <div className="qr-frame" aria-hidden="true"><i /><i /><i /><i /></div>
      <div className="camera-top">
        <button className="camera-round" onClick={onClose} aria-label="Fermer"><X size={22} /></button>
        <span className="camera-hint">{state === 'live' ? (hint ?? 'Vise le QR code de ton ami') : state === 'starting' ? 'Ouverture de l’appareil photo…' : ''}</span>
        <span style={{ width: 46 }} />
      </div>
      {state === 'error' && (
        <div className="camera-error">
          <p><b>Appareil photo indisponible</b></p>
          <p className="small">Autorise l’appareil photo pour VESTY, ou tape le code de ton ami.</p>
          <button className="btn btn-primary" onClick={onClose}><Keyboard size={18} /> Taper le code</button>
        </div>
      )}
    </div>
  );
}

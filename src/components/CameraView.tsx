import { useEffect, useRef, useState } from 'react';
import { X, RefreshCw, Images, Camera } from 'lucide-react';

/**
 * Full-screen live camera (getUserMedia). Takes a photo and hands it back as a File,
 * exactly like a file input would. If the browser refuses the camera, it offers the
 * phone's own camera app instead (file input with capture).
 */
export function CameraView({ onShot, onClose, initialFacing = 'environment', hint = 'Pose la pièce à plat, sur un fond uni', multiple = true, guide = true }: {
  onShot: (files: File[]) => void; onClose: () => void;
  initialFacing?: 'environment' | 'user'; hint?: string; multiple?: boolean; guide?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [facing, setFacing] = useState<'environment' | 'user'>(initialFacing);
  const [state, setState] = useState<'starting' | 'live' | 'error'>('starting');
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setState('starting');
    if (!('mediaDevices' in navigator)) { setState('error'); return; }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        stream.current = s;
        if (video.current) { video.current.srcObject = s; video.current.play().catch(() => {}); }
        setState('live');
      })
      .catch(() => !cancelled && setState('error'));
    return () => { cancelled = true; stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; };
  }, [facing]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);

  const shoot = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    setFlash(true);
    c.toBlob((b) => { if (b) onShot([new File([b], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' })]); }, 'image/jpeg', 0.92);
  };

  const pick = (files: FileList | null) => { if (files?.length) onShot([...files]); };

  return (
    <div className="camera" role="dialog" aria-modal="true" aria-label="Appareil photo">
      <video ref={video} playsInline muted autoPlay className={facing === 'user' ? 'mirror' : undefined} />
      {flash && <div className="camera-flash" />}
      {guide && <div className="camera-guide" aria-hidden="true"><i /><i /><i /><i /></div>}
      <div className="camera-top">
        <button className="camera-round" onClick={onClose} aria-label="Fermer l’appareil photo"><X size={22} /></button>
        <span className="camera-hint">{state === 'live' ? hint : state === 'starting' ? 'Ouverture de l’appareil photo…' : ''}</span>
        <span style={{ width: 46 }} />
      </div>
      {state === 'error' && (
        <div className="camera-error">
          <Camera size={34} strokeWidth={1.4} />
          <p>L’appareil photo n’a pas pu s’ouvrir ici. Autorise l’accès à la caméra, ou utilise celui du téléphone.</p>
          <label className="btn btn-primary">
            <input type="file" accept="image/*" capture={facing} className="sr" onChange={(e) => pick(e.target.files)} />
            <Camera size={18} /> Ouvrir l’appareil photo du téléphone
          </label>
        </div>
      )}
      <div className="camera-bar">
        <label className="camera-round" aria-label="Choisir dans la galerie">
          <input type="file" accept="image/*" multiple={multiple} className="sr" onChange={(e) => pick(e.target.files)} /><Images size={22} />
        </label>
        <button className="shutter" onClick={shoot} disabled={state !== 'live'} aria-label="Prendre la photo"><span /></button>
        <button className="camera-round" onClick={() => setFacing(facing === 'environment' ? 'user' : 'environment')} disabled={state === 'error'} aria-label="Changer de caméra"><RefreshCw size={22} /></button>
      </div>
    </div>
  );
}

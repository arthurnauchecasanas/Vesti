import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { Camera, Images, Trash2, Check, ZoomIn, ZoomOut } from 'lucide-react';
import { Sheet } from './ui';
import { Avatar } from './Avatar';
import { CameraView } from './CameraView';
import { useVesti } from '../store/store';
import { loadImage } from '../services/image';
import { MAX_ZOOM, clampCrop, displaySize, renderAvatar, type Crop } from '../services/avatar';

const FRAME = 260;

/**
 * Change the profile photo: take one with the front camera or pick one from the gallery,
 * then frame it in the circle (drag to move, pinch or slider to zoom). Saved as a 256 px JPEG.
 */
export function AvatarSheet({ onClose }: { onClose: () => void }) {
  const { state, dispatch, toast } = useVesti();
  const p = state.profile;
  const [camera, setCamera] = useState(false);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [busy, setBusy] = useState(false);

  const open = async (file?: File) => {
    if (!file) return;
    setCamera(false);
    setBusy(true);
    try {
      setImg(await loadImage(file));
    } catch {
      toast(/hei[cf]/i.test(file.type) || file.name.match(/\.hei[cf]$/i) ? 'Format HEIC non lu par ce navigateur : choisis une photo JPEG ou PNG.' : 'Cette image ne peut pas être lue.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const save = (dataUrl: string) => {
    dispatch({ type: 'profile', profile: { avatar: dataUrl } });
    toast('Photo de profil enregistrée');
    onClose();
  };

  return (
    <>
      <Sheet title={img ? 'Cadrer ta photo' : 'Photo de profil'} onClose={onClose}>
        {img ? (
          <Cropper img={img} onCancel={() => setImg(null)} onDone={save} />
        ) : (
          <>
            <div style={{ display: 'grid', placeItems: 'center', margin: '6px 0 22px' }}>
              <Avatar src={p.avatar} name={p.name} size={132} />
            </div>
            <div className="list">
              <button className="list-row" onClick={() => setCamera(true)} disabled={busy}><Camera size={18} /><span className="grow"><b>Prendre une photo</b></span></button>
              <label className="list-row" style={{ cursor: 'pointer' }}>
                <input type="file" accept="image/*" className="sr" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
                <Images size={18} /><span className="grow"><b>Choisir dans la galerie</b></span>
              </label>
              {p.avatar && (
                <button className="list-row" onClick={() => { dispatch({ type: 'profile', profile: { avatar: undefined } }); toast('Photo de profil retirée'); onClose(); }}>
                  <Trash2 size={18} color="var(--danger)" /><span className="grow" style={{ color: 'var(--danger)' }}>Retirer la photo</span>
                </button>
              )}
            </div>
            <p className="muted small" style={{ margin: '14px 2px 0' }}>Ta photo apparaît sur ton profil et sur l’accueil. Elle est réduite et compressée avant d’être enregistrée.</p>
          </>
        )}
      </Sheet>
      {camera && (
        <CameraView initialFacing="user" multiple={false} guide={false} hint="Centre ton visage"
          onShot={(files) => open(files[0])} onClose={() => setCamera(false)} />
      )}
    </>
  );
}

/** Square frame with a circular window. Drag to move, wheel / pinch / slider to zoom. */
function Cropper({ img, onCancel, onDone }: { img: HTMLImageElement; onCancel: () => void; onDone: (dataUrl: string) => void }) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const [crop, setCrop] = useState<Crop>({ zoom: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);
  const frame = useRef<HTMLDivElement>(null);

  const set = (c: Crop) => setCrop(clampCrop(c, w, h, FRAME));
  const { dw, dh } = displaySize(w, h, FRAME, crop.zoom);

  const down = (e: RPointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: crop.zoom };
    }
  };
  const move = (e: RPointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      set({ ...crop, zoom: pinch.current.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.dist) });
    } else if (pointers.current.size === 1) {
      set({ ...crop, x: crop.x + e.clientX - prev.x, y: crop.y + e.clientY - prev.y });
    }
  };
  const up = (e: RPointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  };

  // Wheel zoom (desktop); passive: false so the sheet does not scroll instead.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); setCrop((c) => clampCrop({ ...c, zoom: c.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08) }, w, h, FRAME)); };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, [w, h]);

  return (
    <>
      <div className="crop-frame" ref={frame} style={{ width: FRAME, height: FRAME }}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <img src={img.src} alt="" draggable={false}
          style={{ width: dw, height: dh, left: FRAME / 2 + crop.x - dw / 2, top: FRAME / 2 + crop.y - dh / 2 }} />
        <div className="crop-mask" aria-hidden="true" />
      </div>
      <p className="muted small" style={{ textAlign: 'center', margin: '10px 0 14px' }}>Fais glisser pour déplacer, pince ou utilise le curseur pour zoomer.</p>
      <label className="crop-zoom">
        <ZoomOut size={18} />
        <input className="range" type="range" min={1} max={MAX_ZOOM} step={0.01} value={crop.zoom} aria-label="Zoom"
          onChange={(e) => set({ ...crop, zoom: Number(e.target.value) })} />
        <ZoomIn size={18} />
      </label>
      <div className="row2" style={{ marginTop: 18 }}>
        <button className="btn btn-secondary" onClick={onCancel}>Autre photo</button>
        <button className="btn btn-primary" onClick={() => onDone(renderAvatar(img, crop, FRAME))}><Check size={17} /> Enregistrer</button>
      </div>
    </>
  );
}


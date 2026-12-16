import { useEffect, useRef, useState } from 'react';
import { Camera, Images, PencilLine, Sparkles, Info, ArrowRight, SkipForward, Check, RotateCw, Eraser } from 'lucide-react';
import { useVesti } from '../store/store';
import { useNav } from '../lib/nav';
import { GarmentForm, emptyDraft, type GarmentDraft } from '../components/GarmentForm';
import { Progress } from '../components/ui';
import { CameraView } from '../components/CameraView';
import { compress, dominantColor, ImageError } from '../services/image';
import { cleanPhoto, rotatePhoto, type BBox, type Rotation, type Outline, type CutMethod } from '../services/cutout';
import { colorInfo, subtypeLabel } from '../domain/catalog';
import { readiness } from '../services/stylist/engine';
import { AIError } from '../services/ai';
import { uid, cx } from '../lib/util';

/** Outside the claude.ai sandbox (website build) the camera can open directly. */
const DIRECT_CAMERA = import.meta.env.MODE !== 'artifact' && import.meta.env.MODE !== 'test';

interface QueueItem { file: File; preview: string; status: 'pending' | 'done' | 'skipped' }

export function Scanner() {
  const { state, dispatch, ai, aiReady, toast, disableAI } = useVesti();
  const nav = useNav();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [cur, setCur] = useState(-1);
  const [draft, setDraft] = useState<GarmentDraft | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [note, setNote] = useState<{ text: string; warn?: boolean; retry?: boolean } | null>(null);
  const [added, setAdded] = useState(0);
  const [proc, setProc] = useState<{ blob: Blob; original: string; rotation: Rotation; bbox?: BBox; outline?: Outline; white: boolean; cutout: boolean; method: CutMethod; busy: boolean } | null>(null);
  const run = useRef(0);
  const [camera, setCamera] = useState(false);
  const heroInput = useRef<HTMLInputElement>(null);
  // Website: live camera inside the app. Claude preview: the camera is blocked in the frame, so ask the phone's camera app.
  const openCamera = () => { if (DIRECT_CAMERA && 'mediaDevices' in navigator) setCamera(true); else heroInput.current?.click(); };
  const ready = readiness(state.wardrobe);
  const canRecognize = !!ai?.supportsImages;

  useEffect(() => () => queue.forEach((q) => URL.revokeObjectURL(q.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const onFiles = (files: FileList | null) => { if (files?.length) onFilesList([...files]); };
  const onFilesList = (files: File[]) => {
    if (!files.length) return;
    const items = files.filter((f) => f.type.startsWith('image/')).slice(0, 20)
      .map((file) => ({ file, preview: URL.createObjectURL(file), status: 'pending' as const }));
    if (!items.length) { toast('Ce fichier n’est pas une image.', 'error'); return; }
    const start = queue.length;
    setQueue((q) => [...q, ...items]);
    analyze(items[0].file, start);
  };

  const analyze = async (file: File, index: number) => {
    const token = ++run.current;
    setCur(index); setAnalyzing(true); setNote(null); setDraft(null); setProc(null);
    try {
      const { blob, dataUrl } = await compress(file, 900, 0.85);
      // Keep the photo as taken (only turned upright). White background is a manual option.
      const process = async (rotation: Rotation, bbox?: BBox, outline?: Outline) => {
        const photo = rotation ? await rotatePhoto(dataUrl, rotation).catch(() => dataUrl) : dataUrl;
        if (token === run.current) setProc({ blob, original: dataUrl, rotation, bbox, outline, white: false, cutout: false, method: 'none', busy: false });
        return photo;
      };
      const base: GarmentDraft = { ...emptyDraft(), photoClean: true };
      if (canRecognize && ai) {
        try {
          const r = await ai.recognizeGarment(blob);
          if (token !== run.current) return;
          const hex = colorInfo(r.color)?.hex ?? '#999999';
          const photo = await process(r.rotation, r.bbox, r.outline);
          if (token !== run.current) return;
          const { rotation: _r, bbox: _b, outline: _o, confidence: _c, ...fields } = r; // eslint-disable-line @typescript-eslint/no-unused-vars
          setDraft({ ...base, ...fields, photo, colorHex: hex, material: r.material || undefined });
          setNote(r.confidence < 0.4
            ? { text: 'Claude n’est pas sûr de cette pièce : vérifie la fiche avant d’enregistrer.', warn: true }
            : { text: `Reconnu par Claude : ${subtypeLabel(r.subtype).toLowerCase()}, ${r.color.toLowerCase()}. Corrige ce qui doit l’être.` });
          return;
        } catch (e) {
          const code = e instanceof AIError ? e.code : 'network';
          if (code === 'not_granted') disableAI();
          const reason = e instanceof AIError ? e.message : 'Claude n’a pas pu analyser la photo.';
          const retry = code === 'network' || code === 'rate_limited' || code === 'invalid_output' || code === 'session_expired';
          setNote({ text: `${reason} Couleur estimée depuis la photo, complète le reste.`, warn: true, retry });
        }
      } else {
        setNote({ text: ai
          ? 'Cette app Claude ne permet pas encore d’envoyer des photos à l’IA. Ouvre VESTY sur claude.ai dans ton navigateur pour la reconnaissance automatique. En attendant, la couleur est estimée depuis la photo.'
          : 'Reconnaissance IA non connectée ici : la couleur est estimée depuis la photo, complète le type et le style.', warn: true });
      }
      const color = await dominantColor(blob).catch(() => 'Beige');
      const photo = await process(0);
      if (token !== run.current) return;
      setDraft({ ...base, photo, color, colorHex: colorInfo(color)?.hex ?? '#999999' });
    } catch (e) {
      toast(e instanceof ImageError && e.reason === 'heic'
        ? 'Format HEIC non lisible ici. Réessaie avec « Prendre une photo » ou une photo en JPEG.'
        : 'Impossible de lire cette image. Essaie une autre photo.', 'error');
      setQueue((q) => q.map((x, i) => (i === index ? { ...x, status: 'skipped' } : x)));
      setCur(-1);
    } finally {
      if (token === run.current) setAnalyzing(false);
    }
  };

  const reprocess = async (patch: Partial<{ rotation: Rotation; white: boolean }>) => {
    if (!proc || !draft) return;
    const n = { ...proc, ...patch, busy: true };
    setProc(n);
    const upright = n.rotation ? await rotatePhoto(n.original, n.rotation).catch(() => n.original) : n.original;
    const r = n.white
      ? await cleanPhoto(n.blob, { rotation: n.rotation, bbox: n.bbox, outline: n.outline }).catch(() => ({ dataUrl: n.original, cutout: false, method: 'none' as CutMethod }))
      : { dataUrl: upright, cutout: false, method: 'none' as CutMethod };
    setProc({ ...n, cutout: r.cutout, method: r.method, busy: false });
    setDraft((d) => (d ? { ...d, photo: r.dataUrl, photoOriginal: n.white ? upright : undefined } : d));
  };

  const next = (status: 'done' | 'skipped') => {
    const q = queue.map((x, i) => (i === cur ? { ...x, status } : x));
    setQueue(q);
    const n = q.findIndex((x) => x.status === 'pending');
    if (n >= 0) analyze(q[n].file, n);
    else { setCur(-1); setDraft(null); setProc(null); setNote(null); }
  };

  const save = () => {
    if (!draft) return;
    const name = draft.name.trim() || `${subtypeLabel(draft.subtype)} ${draft.color.toLowerCase()}`;
    dispatch({ type: 'addGarment', garment: { ...draft, name, id: uid('g'), wearCount: 0, createdAt: new Date().toISOString() } });
    setAdded((a) => a + 1);
    toast(`« ${name} » ajouté au dressing`);
    next('done');
  };

  const pending = queue.filter((q) => q.status === 'pending').length;
  const reviewing = cur >= 0 && queue[cur];

  if (reviewing) {
    return (
      <>
        <header className="topbar">
          <span className="eyebrow">Pièce {queue.filter((q) => q.status !== 'pending').length + 1} sur {queue.length}</span>
          <button className="btn btn-ghost btn-sm" onClick={() => next('skipped')}><SkipForward size={16} /> Ignorer</button>
        </header>
        <div className="review-photo">
          <img src={!analyzing && draft?.photo ? draft.photo : queue[cur].preview} alt="Photo du vêtement" style={!analyzing && draft?.photo ? { objectFit: 'contain', background: '#fff' } : undefined} />
          {analyzing && <div className="analyzing"><span className="line" /><div><Sparkles size={22} style={{ margin: '0 auto 6px' }} />{canRecognize ? 'Analyse par Claude…' : 'Lecture de la photo…'}</div></div>}
        </div>
        {draft && !analyzing && proc && (
          <div className="photo-tools">
            <button className="btn btn-secondary btn-sm" disabled={proc.busy} onClick={() => reprocess({ rotation: (((proc.rotation + 90) % 360) as Rotation) })}><RotateCw size={16} /> Pivoter</button>
            <button className={cx('btn btn-sm', proc.white ? 'btn-primary' : 'btn-secondary')} disabled={proc.busy} aria-pressed={proc.white} onClick={() => reprocess({ white: !proc.white })}><Eraser size={16} /> Fond blanc</button>
            <span className="muted small">{proc.busy ? 'Traitement…' : !proc.white ? 'Photo telle que prise' : !proc.cutout ? 'Détourage impossible, photo posée sur blanc'
              : proc.method === 'colors' ? 'Fond blanc (fond chargé : vérifie le résultat)' : 'Fond blanc appliqué'}</span>
          </div>
        )}
        {queue.length > 1 && <div className="queue">{queue.map((q, i) => <img key={q.preview} src={q.preview} alt="" className={cx(i === cur && 'cur', q.status === 'done' && 'done')} />)}</div>}
        {note && <div className={cx('ai-note', note.warn && 'warn')}>{note.warn ? <Info size={18} style={{ flex: 'none' }} /> : <Sparkles size={18} style={{ flex: 'none' }} />}
          <span>{note.text}{note.retry && <><br /><button className="link" onClick={() => analyze(queue[cur].file, cur)}>Réessayer l’analyse</button></>}</span></div>}
        {draft && !analyzing && <>
          <h2 className="h2" style={{ margin: '8px 0 14px' }}>Vérifie la fiche</h2>
          <GarmentForm value={draft} onChange={setDraft} />
          <button className="btn btn-primary btn-block" onClick={save}>
            {pending > 1 ? <>Enregistrer et continuer <ArrowRight size={17} /></> : <><Check size={18} /> Enregistrer dans le dressing</>}
          </button>
        </>}
      </>
    );
  }

  return (
    <>
      <header className="topbar"><h1 className="h1" style={{ fontSize: 34 }}>Scanner</h1>
        <span className={cx('source', !canRecognize && 'local')}>{!aiReady ? 'Connexion…' : canRecognize ? <><Sparkles size={13} /> IA active</> : 'IA non connectée'}</span>
      </header>

      {camera && <CameraView onClose={() => setCamera(false)} onShot={(files) => { setCamera(false); onFilesList(files); }} />}
      <section className="scan-hero" role="button" tabIndex={0} aria-label="Ouvrir l’appareil photo" onClick={openCamera}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCamera(); } }}>
        <input ref={heroInput} type="file" accept="image/*" capture="environment" className="sr" tabIndex={-1} aria-hidden="true"
          onClick={(e) => e.stopPropagation()} onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} />
        <div className="frame"><i /><i /><i /><i /><span className="line" /><Camera size={40} strokeWidth={1.2} color="var(--accent-soft, #d8c6a8)" /></div>
        <h2 className="h2" style={{ color: 'inherit' }}>Photographie une pièce à plat, sur un fond uni.</h2>
        <p style={{ margin: '8px 0 0', color: 'inherit', opacity: .82, fontSize: 14 }}>
          {canRecognize ? 'Claude identifie le type, la couleur, la matière et le style. Tu valides avant d’enregistrer.' : 'Tu complètes la fiche en quelques secondes. La reconnaissance automatique s’active dès que Claude est connecté.'}
        </p>
        <span className="hero-cta"><Camera size={17} /> Touche pour ouvrir l’appareil photo</span>
      </section>

      <div className="scan-opts">
        <label className="scan-opt">
          <input type="file" accept="image/*" capture={DIRECT_CAMERA ? 'environment' : undefined} onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} aria-label="Prendre une photo" />
          <span className="ic"><Camera size={20} /></span><b>Prendre une photo</b><span className="muted small">{DIRECT_CAMERA ? 'Ouvre l’appareil photo' : 'Choisis « Appareil photo »'}</span>
        </label>
        <label className="scan-opt">
          <input type="file" accept="image/*" multiple onChange={(e) => { onFiles(e.target.files); e.target.value = ''; }} aria-label="Importer des photos" />
          <span className="ic"><Images size={20} /></span><b>Importer</b><span className="muted small">Plusieurs photos à la suite</span>
        </label>
      </div>
      <button className="btn btn-ghost btn-block" style={{ marginTop: 8 }} onClick={() => nav.openGarment('new')}><PencilLine size={17} /> Ajouter sans photo</button>

      <section className="card build-card" style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h3 className="h3">Ton dressing</h3><span className="muted small">{state.wardrobe.length} pièce{state.wardrobe.length > 1 ? 's' : ''}{added ? ` · +${added} aujourd’hui` : ''}</span>
        </div>
        <div style={{ margin: '12px 0' }}><Progress value={ready.progress} /></div>
        <p className="muted small" style={{ margin: 0 }}>
          {ready.ready ? 'Assez de pièces pour composer des tenues. Plus ton dressing est complet, plus les propositions sont variées.'
            : `Il manque ${ready.missing.join(', ')} pour ton premier look.`}
        </p>
        {ready.ready && added > 0 && <button className="btn btn-primary btn-block" style={{ marginTop: 14 }} onClick={() => nav.go('home')}>Voir mon look du jour</button>}
      </section>
    </>
  );
}

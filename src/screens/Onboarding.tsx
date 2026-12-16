import { useRef, useState, type CSSProperties } from 'react';
import { ScanLine, Sparkles, Heart, ChevronLeft, Shirt, ArrowRight } from 'lucide-react';
import { useVesti } from '../store/store';
import { STYLES } from '../domain/catalog';
import type { StyleTag } from '../domain/types';
import type { Tab } from '../components/TabBar';
import { cx } from '../lib/util';
import { Logo } from '../components/ui';
import { useAuth } from '../store/auth';
import { AccountSheet } from '../components/AccountSheet';
import { useTilt } from '../lib/tilt';

// Collage de l'accueil : uniquement de vraies photos produit, détourées sur fond blanc.
// z = profondeur de parallaxe (px de déplacement max quand on incline le téléphone).
type CollagePiece = { img: string; alt: string; x: string; y: number; w: number; ar: number; r: number; d: number; z: number };
const COLLAGE: CollagePiece[] = [
  { img: '/onboarding/pull-torsade-bleu.webp', alt: 'Pull bleu en maille torsadée', x: '3%', y: 6, w: 46, ar: 0.95, r: -4, d: 0, z: 12 },
  { img: '/onboarding/jean-large-delave.webp', alt: 'Jean large délavé', x: '58%', y: 0, w: 36, ar: 0.62, r: 3, d: 0.08, z: 8 },
  { img: '/onboarding/pull-maille-moutarde.webp', alt: 'Pull moutarde en grosse maille', x: '5%', y: 170, w: 36, ar: 0.95, r: 4, d: 0.16, z: 16 },
  { img: '/onboarding/sneaker-blanche-noire.webp', alt: 'Sneaker blanche et noire à motif dessiné', x: '40%', y: 200, w: 56, ar: 1.8, r: -3, d: 0.24, z: 20 },
];

export function Onboarding({ onDone }: { onDone: (t: Tab) => void }) {
  const { state, dispatch } = useVesti();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.profile.name);
  const [styles, setStyles] = useState<StyleTag[]>(state.profile.styles);
  const { available: accounts } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  const collageRef = useRef<HTMLDivElement>(null);
  useTilt(collageRef);

  const finish = (withDemo: boolean) => {
    dispatch({ type: 'finishOnboarding', withDemo, profile: { ...state.profile, name: name.trim(), styles } });
    onDone(withDemo ? 'home' : 'scan');
  };

  return (
    <div className="onb" role="dialog" aria-label="Bienvenue sur VESTY">
      <div className="screen" key={step}>
        <header className="topbar">
          {step > 0 ? <button className="back" onClick={() => setStep(step - 1)}><ChevronLeft size={22} /> Retour</button> : <Logo />}
          <div className="onb-dots" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={cx(i === step && 'on')} />)}</div>
        </header>

        {step === 0 && (
          <div className="onb-hero">
            <div className="onb-collage" aria-hidden="true" ref={collageRef}>
              {COLLAGE.map((p, i) => (
                <div key={i} className="pc pc-photo" style={{ left: p.x, top: p.y, width: `${p.w}%`, aspectRatio: String(p.ar), rotate: `${p.r}deg`, animationDelay: `${p.d}s`, '--z': p.z } as CSSProperties}>
                  <img src={p.img} alt={p.alt} decoding="async" />
                </div>
              ))}
            </div>
            <h1 className="h1" style={{ fontSize: 44 }}>Ton dressing,<br /><span className="serif-i">ton styliste</span> personnel.</h1>
            <p className="lead">Scanne les vêtements que tu possèdes déjà. Chaque matin, VESTY compose ta tenue avec tes propres pièces.</p>
            <div className="onb-foot">
              <button className="btn btn-primary btn-block" onClick={() => setStep(1)}>Commencer <ArrowRight size={18} /></button>
              {accounts && <button className="btn btn-ghost btn-block" onClick={() => setLoginOpen(true)}>J’ai déjà un compte · Se connecter</button>}
              <p className="muted small" style={{ textAlign: 'center', margin: 0 }}>Ton dressing, ton style, des possibilités infinies.</p>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="onb-hero">
            <h1 className="h1">Comment ça marche</h1>
            <div style={{ display: 'grid', gap: 12, margin: '24px 0 0' }}>
              {[
                [ScanLine, 'Scanne tes vêtements', 'Une photo suffit : type, couleur, matière et style sont reconnus.'],
                [Sparkles, 'Reçois ton look du jour', 'Des tenues composées uniquement avec ce que tu possèdes, selon la météo.'],
                [Heart, 'Affine tes goûts', 'Aime, sauvegarde, remplace une pièce : VESTY apprend de toi.'],
              ].map(([Icon, t, d], i) => {
                const I = Icon as typeof ScanLine;
                return (
                  <div key={i} className="choice" style={{ animation: `rise .5s ${i * 0.08}s var(--ease) both` }}>
                    <span className="ic"><I size={20} /></span><span><b>{t as string}</b><span>{d as string}</span></span>
                  </div>
                );
              })}
            </div>
            <div className="onb-foot"><button className="btn btn-primary btn-block" onClick={() => setStep(2)}>Continuer</button></div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h1 className="h1">Faisons connaissance</h1>
            <label className="field" style={{ marginTop: 20 }}><span>Ton prénom</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Arthur" maxLength={30} autoComplete="given-name" />
            </label>
            <p className="h3" style={{ margin: '8px 0 4px' }}>Tes styles préférés</p>
            <p className="muted small" style={{ margin: '0 0 12px' }}>Choisis-en au moins un. Tu pourras changer plus tard.</p>
            <div className="style-grid">
              {STYLES.map((s) => (
                <button key={s.id} className={cx('style-card', styles.includes(s.id) && 'on')} aria-pressed={styles.includes(s.id)}
                  onClick={() => setStyles(styles.includes(s.id) ? styles.filter((x) => x !== s.id) : [...styles, s.id])}>
                  <b>{s.label}</b><span>{s.hint}</span>
                </button>
              ))}
            </div>
            <div className="onb-foot"><button className="btn btn-primary btn-block" disabled={!styles.length} onClick={() => setStep(3)}>Continuer</button></div>
          </div>
        )}

        {step === 3 && (
          <div className="onb-hero">
            <h1 className="h1">Créons ton dressing{name.trim() ? `, ${name.trim()}` : ''}.</h1>
            <p className="lead">Avec un haut, un bas et une paire de chaussures, ton premier look est prêt. Huit pièces donnent déjà de belles variations.</p>
            <div style={{ display: 'grid', gap: 10, marginTop: 24 }}>
              <button className="choice" onClick={() => finish(false)}>
                <span className="ic" style={{ background: 'var(--btn-grad)', color: '#fff' }}><ScanLine size={20} /></span>
                <span><b>Scanner mes vêtements</b><span>Photo ou galerie, plusieurs pièces à la suite</span></span>
              </button>
              <button className="choice" onClick={() => finish(true)}>
                <span className="ic"><Shirt size={20} /></span>
                <span><b>Explorer avec un dressing de démo</b><span>30 pièces pour tester VESTY tout de suite</span></span>
              </button>
            </div>
          </div>
        )}
      </div>
      {loginOpen && <AccountSheet mode="login" onClose={() => setLoginOpen(false)} />}
    </div>
  );
}

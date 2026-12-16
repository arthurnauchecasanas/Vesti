import { useRef, useState, type CSSProperties } from 'react';
import { ScanLine, Sparkles, Heart, ChevronLeft, Shirt, ArrowRight, Sun, BarChart3 } from 'lucide-react';
import { useVesti } from '../store/store';
import { STYLES } from '../domain/catalog';
import { StyleIcon } from '../components/StyleIcon';
import type { StyleTag } from '../domain/types';
import type { Tab } from '../components/TabBar';
import { cx } from '../lib/util';
import { Logo } from '../components/ui';
import { useAuth } from '../store/auth';
import { AccountSheet } from '../components/AccountSheet';
import { useTilt } from '../lib/tilt';

// Collage de l'accueil : les vraies photos, détourées (fond retiré), posées en vrac comme une tenue qu'on prépare.
// x / y = position, w = largeur en % du collage, r = rotation, z = profondeur de parallaxe (px max quand on incline le téléphone).
// L'ordre du tableau est l'ordre d'empilement : le dernier est au premier plan.
type CollagePiece = { img: string; alt: string; x: string; y: number; w: number; ar: number; r: number; d: number; z: number };
const COLLAGE: CollagePiece[] = [
  { img: '/onboarding/jean-large-delave-detoure.webp', alt: 'Jean large délavé', x: '63%', y: 0, w: 31, ar: 246 / 440, r: 7, d: 0.06, z: 11 },
  { img: '/onboarding/sweat-capuche-blanc-detoure.webp', alt: 'Sweat à capuche blanc, vu de dos', x: '45%', y: 112, w: 40, ar: 389 / 440, r: 8, d: 0.12, z: 7 },
  { img: '/onboarding/maillot-cerisier-detoure.webp', alt: 'Maillot blanc à motif fleurs de cerisier', x: '3%', y: 14, w: 48, ar: 440 / 367, r: -7, d: 0, z: 16 },
  { img: '/onboarding/sneaker-blanche-noire-detoure.webp', alt: 'Sneaker blanche et noire à motif dessiné', x: '7%', y: 226, w: 52, ar: 440 / 219, r: -8, d: 0.2, z: 24 },
];
// Page 2 : exemple de tenue du jour, avec les photos d'origine sur fond blanc.
const WHY_DEMO = [
  { img: '/onboarding/pull-torsade-bleu.webp', alt: 'Pull bleu en maille torsadée' },
  { img: '/onboarding/jean-large-delave.webp', alt: 'Jean large délavé' },
  { img: '/onboarding/sneaker-blanche-noire.webp', alt: 'Sneaker blanche et noire à motif dessiné' },
];

export function Onboarding({ onDone }: { onDone: (t: Tab) => void }) {
  const { state, dispatch } = useVesti();
  const [step, setStep] = useState(0);
  const [name, setName] = useState(state.profile.name);
  const [styles, setStyles] = useState<StyleTag[]>(state.profile.styles);
  const { available: accounts } = useAuth();
  const [loginOpen, setLoginOpen] = useState(false);
  const collageRef = useRef<HTMLDivElement>(null);
  useTilt(collageRef, step);

  const finish = (withDemo: boolean) => {
    dispatch({ type: 'finishOnboarding', withDemo, profile: { ...state.profile, name: name.trim(), styles } });
    onDone(withDemo ? 'home' : 'scan');
  };

  return (
    <div className="onb" role="dialog" aria-label="Bienvenue sur VESTY">
      <div className="screen" key={step}>
        <header className="topbar">
          {step > 0 ? <button className="back" onClick={() => setStep(step - 1)}><ChevronLeft size={22} /> Retour</button> : <span />}
          <div className="onb-dots" aria-hidden="true">{[0, 1, 2, 3].map((i) => <i key={i} className={cx(i === step && 'on')} />)}</div>
        </header>

        {step === 0 && (
          <div className="onb-hero">
            <div className="onb-brand">
              <Logo height={50} />
              <span>ton dressing · ton style</span>
            </div>
            <div className="onb-collage" aria-hidden="true" ref={collageRef}>
              <div className="onb-halo" style={{ '--z': 4 } as CSSProperties} />
              {COLLAGE.map((p, i) => (
                <div key={i} className="pc" style={{ left: p.x, top: p.y, width: `${p.w}%`, aspectRatio: String(p.ar), rotate: `${p.r}deg`, animationDelay: `${p.d}s`, '--z': p.z, '--f': `${i * -1.3}s` } as CSSProperties}>
                  <img src={p.img} alt={p.alt} decoding="async" />
                </div>
              ))}
              <span className="onb-note" style={{ '--z': 30 } as CSSProperties}><Sun size={13} /> 14° · tenue du jour</span>
            </div>
            <h1 className="h1 onb-title">Tes vêtements,<br /><em>tes plus belles tenues.</em></h1>
            <p className="lead">Photographie ce que tu as déjà. Chaque matin, VESTY t’aide à composer une tenue avec tes propres pièces.</p>
            <div className="onb-foot">
              <button className="btn btn-primary btn-block" onClick={() => setStep(1)}>Commencer <ArrowRight size={18} /></button>
              {accounts && <button className="btn btn-ghost btn-block" onClick={() => setLoginOpen(true)}>J’ai déjà un compte · Se connecter</button>}
              <p className="muted small" style={{ textAlign: 'center', margin: 0 }}>Rien à acheter : tout part de ce que tu as dans ton placard.</p>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="onb-hero onb-why">
            <p className="eyebrow">À quoi sert VESTY ?</p>
            <h1 className="h1">Fini le « je n’ai <span className="serif-i">rien</span> à me mettre ».</h1>
            <p className="lead">VESTY transforme les vêtements que tu as déjà en tenues prêtes à porter, chaque matin.</p>

            <div className="why-demo" aria-label="Exemple : trois pièces de ton dressing deviennent la tenue du jour">
              <div className="why-demo-head">
                <span><Sun size={14} /> 14°C · Ensoleillé</span>
                <b>Ta tenue du jour</b>
              </div>
              <div className="why-demo-row">
                {WHY_DEMO.map((p, i) => (
                  <div key={i} className="why-thumb"><img src={p.img} alt={p.alt} decoding="async" /></div>
                ))}
              </div>
            </div>

            <ol className="why-steps">
              {[
                [ScanLine, 'Photographie tes vêtements', 'Type, couleur et matière reconnus tout seuls.'],
                [Sparkles, 'Reçois ta tenue du jour', 'Avec tes pièces, selon la météo et ton style.'],
                [Heart, 'VESTY apprend tes goûts', 'Aime ou remplace une pièce : les looks s’affinent.'],
                [BarChart3, 'Redécouvre ton dressing', 'Ce que tu portes vraiment, ce que tu oublies.'],
              ].map(([Icon, t, d], i) => {
                const I = Icon as typeof ScanLine;
                return (
                  <li key={i} style={{ animation: `rise .5s ${0.1 + i * 0.07}s var(--ease) both` }}>
                    <span className="ic"><I size={18} /></span><span><b>{t as string}</b><span>{d as string}</span></span>
                  </li>
                );
              })}
            </ol>
            <div className="onb-foot"><button className="btn btn-primary btn-block" onClick={() => setStep(2)}>J’ai compris, continuer <ArrowRight size={18} /></button></div>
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
                  <i className="style-ic"><StyleIcon style={s.id} size={18} /></i><b>{s.label}</b><span>{s.hint}</span>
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
                <span className="ic" style={{ background: 'var(--btn-grad)', color: 'var(--on-btn)' }}><ScanLine size={20} /></span>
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

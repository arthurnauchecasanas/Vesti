import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, KeyRound, LogIn, Mail, UserPlus } from 'lucide-react';
import { Sheet, Segmented } from './ui';
import { useAuth } from '../store/auth';
import { AccountError } from '../services/account/api';

/** 'forgot': asks for the reset e-mail. 'newPassword': after opening the link in that e-mail. */
export type AccountMode = 'login' | 'signup' | 'forgot' | 'newPassword';

const TITLE: Record<AccountMode, string> = {
  signup: 'Créer un compte', login: 'Se connecter', forgot: 'Mot de passe oublié', newPassword: 'Nouveau mot de passe',
};
const INTRO: Record<AccountMode, string> = {
  signup: 'Ton dressing, tes tenues et tes goûts sont sauvegardés sur ton compte et te suivent sur tous tes appareils. Ce qui est déjà sur cet appareil est gardé.',
  login: 'Retrouve ton dressing sauvegardé sur ton compte.',
  forgot: 'Indique l’adresse de ton compte : tu recevras un lien pour choisir un nouveau mot de passe.',
  newPassword: 'Choisis le nouveau mot de passe de ton compte.',
};
const SUBMIT = {
  signup: { icon: UserPlus, label: 'Créer mon compte' },
  login: { icon: LogIn, label: 'Me connecter' },
  forgot: { icon: Mail, label: 'Recevoir le lien' },
  newPassword: { icon: KeyRound, label: 'Enregistrer' },
};

/** Log in, create an account, or recover a password (e-mail + password, Supabase Auth). */
export function AccountSheet({ mode: initialMode = 'signup', onClose, onDone }: { mode?: AccountMode; onClose: () => void; onDone?: (mode: AccountMode) => void }) {
  const { login, signup, requestPasswordReset, setPassword: savePassword } = useAuth();
  const [mode, setMode] = useState<AccountMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Message shown instead of the form once an e-mail is on its way. */
  const [sent, setSent] = useState<string | null>(null);

  const choosing = mode === 'signup' || mode === 'newPassword';
  const go = (m: AccountMode) => { setMode(m); setError(null); };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (choosing && password.length < 8) return setError('Le mot de passe doit faire au moins 8 caractères.');
    if (choosing && password !== confirm) return setError('Les deux mots de passe ne sont pas identiques.');
    setBusy(true);
    try {
      if (mode === 'forgot') {
        await requestPasswordReset(email);
        setSent(`Si un compte existe pour ${email.trim()}, un e-mail vient de partir. Ouvre le lien qu’il contient pour choisir un nouveau mot de passe.`);
        return;
      }
      if (mode === 'signup' && await signup(email, password) === 'confirm') {
        setSent(`Ton compte est créé. Ouvre le lien envoyé à ${email.trim()} pour confirmer ton adresse : ton dressing sera alors sauvegardé.`);
        return;
      }
      if (mode === 'login') await login(email, password);
      if (mode === 'newPassword') await savePassword(password);
      onDone?.(mode);
      // Close on success: otherwise a screen that stays (onboarding, settings) keeps the button stuck on "Un instant…".
      onClose();
    } catch (err) {
      setError(err instanceof AccountError ? err.message : 'Une erreur est survenue, réessaie.');
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <Sheet title="Regarde tes e-mails" onClose={onClose}>
        <p role="status" style={{ margin: '0 0 10px' }}>{sent}</p>
        <p className="muted small" style={{ margin: '0 0 16px' }}>Rien reçu après quelques minutes ? Vérifie les indésirables.</p>
        <button className="btn btn-primary btn-block" onClick={onClose}>J’ai compris</button>
      </Sheet>
    );
  }

  const { icon: Icon, label } = SUBMIT[mode];
  return (
    <Sheet title={TITLE[mode]} onClose={onClose}>
      {(mode === 'signup' || mode === 'login') && (
        <Segmented label="Connexion ou inscription" value={mode} onChange={go}
          options={[{ id: 'signup', label: 'Créer un compte' }, { id: 'login', label: 'Se connecter' }]} />
      )}
      <p className="muted small" style={{ margin: '14px 0 16px' }}>{INTRO[mode]}</p>
      <form onSubmit={submit} noValidate>
        {mode !== 'newPassword' && (
          <label className="field"><span>E-mail</span>
            <input className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required
              value={email} onChange={(e) => setEmail(e.target.value)} placeholder="toi@exemple.fr" />
          </label>
        )}
        {mode !== 'forgot' && (
          <label className="field"><span>Mot de passe</span>
            <div style={{ position: 'relative' }}>
              <input className="input" type={show ? 'text' : 'password'} autoComplete={choosing ? 'new-password' : 'current-password'} required
                value={password} onChange={(e) => setPassword(e.target.value)} placeholder={choosing ? '8 caractères minimum' : ''} style={{ paddingRight: 48 }} />
              <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
            </div>
          </label>
        )}
        {choosing && (
          <label className="field"><span>Confirme le mot de passe</span>
            <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
        )}
        {error && <div className="banner" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy || (mode !== 'newPassword' && !email) || (mode !== 'forgot' && !password)}>
          <Icon size={18} />
          {busy ? 'Un instant…' : label}
        </button>
        {mode === 'login' && <button type="button" className="btn btn-ghost btn-block" onClick={() => go('forgot')}>Mot de passe oublié ?</button>}
        {mode === 'forgot' && <button type="button" className="btn btn-ghost btn-block" onClick={() => go('login')}>Retour à la connexion</button>}
      </form>
    </Sheet>
  );
}

import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, LogIn, UserPlus } from 'lucide-react';
import { Sheet, Segmented } from './ui';
import { useAuth } from '../store/auth';
import { AccountError } from '../services/account/api';

export type AccountMode = 'login' | 'signup';

/** Log in / create an account (email + password). */
export function AccountSheet({ mode: initialMode = 'signup', onClose, onDone }: { mode?: AccountMode; onClose: () => void; onDone?: (mode: AccountMode) => void }) {
  const { login, signup } = useAuth();
  const [mode, setMode] = useState<AccountMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (mode === 'signup' && password.length < 8) return setError('Le mot de passe doit faire au moins 8 caractères.');
    if (mode === 'signup' && password !== confirm) return setError('Les deux mots de passe ne sont pas identiques.');
    setBusy(true);
    try {
      await (mode === 'signup' ? signup(email, password) : login(email, password));
      onDone?.(mode);
    } catch (err) {
      setError(err instanceof AccountError ? err.message : 'Une erreur est survenue, réessaie.');
      setBusy(false);
    }
  };

  return (
    <Sheet title={mode === 'signup' ? 'Créer un compte' : 'Se connecter'} onClose={onClose}>
      <Segmented label="Connexion ou inscription" value={mode} onChange={(m) => { setMode(m); setError(null); }}
        options={[{ id: 'signup', label: 'Créer un compte' }, { id: 'login', label: 'Se connecter' }]} />
      <p className="muted small" style={{ margin: '14px 0 16px' }}>
        {mode === 'signup'
          ? 'Ton dressing, tes tenues et tes goûts sont sauvegardés sur ton compte et te suivent sur tous tes appareils. Ce qui est déjà sur cet appareil est gardé.'
          : 'Retrouve ton dressing sauvegardé sur ton compte.'}
      </p>
      <form onSubmit={submit} noValidate>
        <label className="field"><span>E-mail</span>
          <input className="input" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="toi@exemple.fr" />
        </label>
        <label className="field"><span>Mot de passe</span>
          <div style={{ position: 'relative' }}>
            <input className="input" type={show ? 'text' : 'password'} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required
              value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === 'signup' ? '8 caractères minimum' : ''} style={{ paddingRight: 48 }} />
            <button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label={show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
              style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)' }}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
        </label>
        {mode === 'signup' && (
          <label className="field"><span>Confirme le mot de passe</span>
            <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </label>
        )}
        {error && <div className="banner" role="alert">{error}</div>}
        <button className="btn btn-primary btn-block" type="submit" disabled={busy || !email || !password}>
          {mode === 'signup' ? <UserPlus size={18} /> : <LogIn size={18} />}
          {busy ? 'Un instant…' : mode === 'signup' ? 'Créer mon compte' : 'Me connecter'}
        </button>
      </form>
    </Sheet>
  );
}

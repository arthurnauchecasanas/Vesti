import { ChevronLeft, Heart } from 'lucide-react';
import { useVesti } from '../store/store';
import { useNav } from '../lib/nav';
import { MiniOutfit } from './Home';

/** Full-screen page of the saved looks, opened from the « Mes looks sauvegardés » button in Profile. */
export function SavedLooksPage({ onClose }: { onClose: () => void }) {
  const { state } = useVesti();
  const nav = useNav();
  const saved = state.outfits.filter((o) => o.saved);
  return (
    <div className="page" role="dialog" aria-label="Looks sauvegardés">
      <div className="screen">
        <header className="topbar">
          <button className="back" onClick={onClose}><ChevronLeft size={22} /> Profil</button>
        </header>
        <h1 className="h1" style={{ fontSize: 30, margin: '0 0 22px' }}>Looks sauvegardés</h1>
        {saved.length ? (
          <div className="saved-grid">
            {saved.map((o) => <MiniOutfit key={o.id} o={o} hideSaved onOpen={() => nav.openOutfit(o.id)} />)}
          </div>
        ) : (
          <div className="add-tile" style={{ height: 190 }}><div><Heart size={20} style={{ margin: '0 auto 8px' }} />Touche le cœur d’une tenue pour la retrouver ici.</div></div>
        )}
      </div>
    </div>
  );
}

import { Home, Shirt, ScanLine, BarChart3, User } from 'lucide-react';
import { cx } from '../lib/util';

export type Tab = 'home' | 'wardrobe' | 'scan' | 'stats' | 'profile';

const TABS: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Accueil', icon: Home },
  { id: 'wardrobe', label: 'Dressing', icon: Shirt },
  { id: 'scan', label: 'Scanner', icon: ScanLine },
  { id: 'stats', label: 'Statistiques', icon: BarChart3 },
  { id: 'profile', label: 'Profil', icon: User },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  return (
    <nav className="tabbar" aria-label="Navigation principale">
      {TABS.map(({ id, label, icon: Icon }) =>
        id === 'scan' ? (
          <button key={id} className={cx('tab-scan', tab === id && 'on')} onClick={() => onChange(id)} aria-label={label} aria-current={tab === id ? 'page' : undefined}>
            <Icon size={24} strokeWidth={1.8} />
          </button>
        ) : (
          <button key={id} className={cx('tab', tab === id && 'on')} onClick={() => onChange(id)} aria-current={tab === id ? 'page' : undefined}>
            <Icon className="ic" size={22} strokeWidth={tab === id ? 2.1 : 1.7} />
            <span>{label === 'Statistiques' ? 'Stats' : label}</span>
          </button>
        ),
      )}
    </nav>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { VestiProvider, useVesti } from './store/store';
import { AuthProvider, useAuth } from './store/auth';
import { AccountSheet } from './components/AccountSheet';
import { TabBar, type Tab } from './components/TabBar';
import { NavContext, OverlayContext } from './lib/nav';
import { Home } from './screens/Home';
import { Wardrobe } from './screens/Wardrobe';
import { Scanner } from './screens/Scanner';
import { Messages, ChatPage } from './screens/Messages';
import { ChatProvider, useChat } from './store/chat';
import { Profile } from './screens/Profile';
import { OutfitDetail } from './screens/OutfitDetail';
import { GarmentEditor } from './screens/GarmentEditor';
import { Settings, type SettingsSection } from './screens/Settings';
import { StatsPage } from './screens/Stats';
import { SavedLooksPage } from './screens/SavedLooks';
import { Onboarding } from './screens/Onboarding';
import { cx } from './lib/util';
import { applyTheme, useAppearance } from './lib/theme';
import { themeChoice } from './services/streak/theme';
import { FriendsProvider, useFriends } from './store/friends';
import { FriendsSheet } from './components/FriendsSheet';
import { StreakLaunch } from './components/StreakLaunch';

const TAB_HASH: Record<Tab, string> = { home: 'accueil', wardrobe: 'dressing', scan: 'scanner', messages: 'messages', profile: 'profil' };
// Old links to the statistics tab land on Profile, which opens the statistics page.
const fromHash = (): Tab => location.hash === '#statistiques' ? 'profile' : (Object.entries(TAB_HASH).find(([, h]) => `#${h}` === location.hash)?.[0] as Tab) ?? 'home';

function Shell() {
  const { state, toasts, toast } = useVesti();
  const { recovering, endRecovery, notice, clearNotice } = useAuth();
  const friends = useFriends();
  const chat = useChat();
  const [tab, setTab] = useState<Tab>(fromHash);
  const [outfitId, setOutfitId] = useState<string | null>(null);
  const [garmentId, setGarmentId] = useState<string | null>(null);
  const [settings, setSettings] = useState<SettingsSection | 'hub' | false>(false);
  const [stats, setStats] = useState(() => location.hash === '#statistiques');
  const [savedOpen, setSavedOpen] = useState(false);
  const [launching, setLaunching] = useState(false);

  // A link from an e-mail (confirmation, forgotten password) that did not work.
  useEffect(() => { if (notice) { toast(notice, 'error'); clearNotice(); } }, [notice, toast, clearNotice]);

  // Theme follows the favourite colour chosen in Profile (explicit choice first, else the first favourite).
  const themeHex = themeChoice(state).hex;
  const { dark } = useAppearance();
  useEffect(() => { applyTheme(themeHex, dark); }, [themeHex, dark]);

  useEffect(() => {
    const on = () => { setTab(fromHash()); if (location.hash === '#statistiques') setStats(true); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);

  const chatClose = useRef(chat.close);
  chatClose.current = chat.close;
  const nav = useMemo(() => ({
    go: (t: Tab) => {
      setOutfitId(null); setGarmentId(null); setSettings(false); setStats(false); setSavedOpen(false); chatClose.current(); setTab(t);
      try { history.replaceState(null, '', `#${TAB_HASH[t]}`); } catch { /* sandboxed */ }
      document.querySelector('.screen')?.scrollTo({ top: 0 });
    },
    openOutfit: (id: string) => setOutfitId(id),
    openGarment: (id: string) => setGarmentId(id),
    openSettings: (section?: SettingsSection) => setSettings(section ?? 'hub'),
    openStats: () => setStats(true),
    openSaved: () => setSavedOpen(true),
  }), []);

  return (
    <NavContext.Provider value={nav}>
      <div className="stage">
        <div className="device">
          <OverlayContext.Provider value={!!outfitId || !!garmentId || !!settings || stats || savedOpen || !!chat.openId || launching}>
          <main className="screen" key={tab}>
            {tab === 'home' && <Home />}
            {tab === 'wardrobe' && <Wardrobe />}
            {tab === 'scan' && <Scanner />}
            {tab === 'messages' && <Messages />}
            {tab === 'profile' && <Profile />}
          </main>
          </OverlayContext.Provider>
          <TabBar tab={tab} onChange={nav.go} />
          {chat.openId && state.onboarded && <ChatPage />}
          {settings && <Settings key={settings} initial={settings === 'hub' ? undefined : settings} onClose={() => setSettings(false)} />}
          {stats && <StatsPage onClose={() => setStats(false)} />}
          {savedOpen && <SavedLooksPage onClose={() => setSavedOpen(false)} />}
          {outfitId && <OutfitDetail id={outfitId} onClose={() => setOutfitId(null)} />}
          {garmentId && <GarmentEditor id={garmentId} onClose={() => setGarmentId(null)} />}
          {!state.onboarded && <Onboarding onDone={(t) => nav.go(t)} />}
          {friends.sheet.open && state.onboarded && <FriendsSheet key={friends.sheet.friendId ?? friends.sheet.code ?? 'friends'} />}
          <StreakLaunch onActive={setLaunching} />
          {recovering && <AccountSheet mode="newPassword" onClose={endRecovery} onDone={() => toast('Mot de passe modifié')} />}
          <div className="toasts" aria-live="polite">
            {toasts.map((t) => <div key={t.id} className={cx('toast', t.tone === 'error' && 'error')}>{t.text}</div>)}
          </div>
        </div>
      </div>
    </NavContext.Provider>
  );
}

/** Each account (or the guest) gets its own store, rebuilt when the user logs in or out. */
function Accounted() {
  const { session, expire } = useAuth();
  return <VestiProvider key={session?.user.id ?? 'guest'} account={session} onExpired={expire}><FriendsProvider><ChatProvider><Shell /></ChatProvider></FriendsProvider></VestiProvider>;
}

export default function App() {
  return <AuthProvider><Accounted /></AuthProvider>;
}

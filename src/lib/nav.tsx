import { createContext, useContext } from 'react';
import type { Tab } from '../components/TabBar';
import type { SettingsSection } from '../screens/Settings';

export interface Nav {
  go: (t: Tab) => void;
  openOutfit: (id: string) => void;
  openGarment: (id: string | 'new') => void;
  /** Opens the settings list, or one settings page directly. */
  openSettings: (section?: SettingsSection) => void;
  openStats: () => void;
  openSaved: () => void;
}
export const NavContext = createContext<Nav>({ go: () => {}, openOutfit: () => {}, openGarment: () => {}, openSettings: () => {}, openStats: () => {}, openSaved: () => {} });
export const useNav = () => useContext(NavContext);

/** True while a full-screen page (outfit, garment, settings, statistics, saved looks) covers the tabs. */
export const OverlayContext = createContext(false);

import { createContext, useContext } from 'react';
import type { Tab } from '../components/TabBar';

export interface Nav {
  go: (t: Tab) => void;
  openOutfit: (id: string) => void;
  openGarment: (id: string | 'new') => void;
}
export const NavContext = createContext<Nav>({ go: () => {}, openOutfit: () => {}, openGarment: () => {} });
export const useNav = () => useContext(NavContext);

/** True while a full-screen page (outfit, garment) covers the tabs. */
export const OverlayContext = createContext(false);

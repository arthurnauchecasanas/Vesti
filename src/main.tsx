import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';
import { cleanPhoto } from './services/cutout';
import { enableWheelToHorizontalScroll } from './lib/wheelScroll';

if (import.meta.env.MODE === 'test') (window as unknown as Record<string, unknown>).__cleanPhoto = cleanPhoto;

enableWheelToHorizontalScroll();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// Website build: offline cache + "Add to home screen".
if (import.meta.env.PROD && import.meta.env.MODE === 'production' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

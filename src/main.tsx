import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/space-grotesk';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './styles/global.css';
import App from './App';

const container = document.getElementById('root');
if (!container) throw new Error('ORBIT root element was not found.');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Offline shell: only register for production builds so dev HMR is never cached.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      /* Offline cache is an enhancement; the app works without it. */
    });
  });
}

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import App from './App.tsx';
import ErrorBoundary from './components/ui/ErrorBoundary';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
);

// DEF-05: the boot splash is gone (index.html now holds a static
// skeleton inside #root until React mounts). The lazy routes drive the
// rest: /app/* renders the shell immediately with per-page skeletons,
// and eager public pages ship in this chunk, so mount == ready.

// PWA: register the service worker so the app is installable
// ("Add to Home Screen"). Failures are console-only — never block the UI.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  });
}

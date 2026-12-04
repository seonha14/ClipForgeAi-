import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import App from './App.tsx';
import ErrorBoundary from './components/ui/ErrorBoundary';
import { setBootProgress, hideBootSplash } from './lib/bootSplash';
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

// Boot splash (batch 3): the entry chunk downloaded and React mounted —
// a real milestone, not a timer. The lazy routes drive the rest:
//   /           → Landing hides it when its chunk mounts
//   /app/*      → AppShell hides it when boot completes (session + data)
// Eager public pages (login/register/forgot/reset/terms/privacy) ship in
// this chunk, so mount == ready: hide after first paint.
setBootProgress(30);
{
  const path = window.location.pathname;
  if (!path.startsWith('/app') && path !== '/') {
    requestAnimationFrame(() => requestAnimationFrame(() => hideBootSplash()));
  }
}

// PWA: register the service worker so the app is installable
// ("Add to Home Screen"). Failures are console-only — never block the UI.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('Service worker registration failed:', err);
    });
  });
}

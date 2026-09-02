import { createRoot } from 'react-dom/client';

import App from './App';
import { ErrorBoundary } from '@/components/error-boundary';

import './index.css';

async function clearLegacyOfflineState() {
  if (!('serviceWorker' in navigator)) return;

  try {
    const hadController = Boolean(navigator.serviceWorker.controller);
    await navigator.serviceWorker.register(
      `${import.meta.env.BASE_URL}sw.js?cleanup=1`,
      { updateViaCache: 'none' },
    );

    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));

    if ('caches' in window) {
      const cacheNames = await caches.keys();
      await Promise.all(cacheNames.map((cacheName) => caches.delete(cacheName)));
    }

    if (hadController && sessionStorage.getItem('legacy-cache-cleared') !== '1') {
      sessionStorage.setItem('legacy-cache-cleared', '1');
      window.location.reload();
    }
  } catch (error) {
    console.warn('No se pudo limpiar la caché heredada.', error);
  }
}

void clearLegacyOfflineState();

createRoot(document.getElementById('root')!, {
  // Keeps caught errors off reportError(), which would raise the dev overlay.
  onCaughtError: (error, errorInfo) => {
    console.error(error, errorInfo.componentStack);
  },
}).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);

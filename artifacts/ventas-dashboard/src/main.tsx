import { createRoot } from 'react-dom/client';

import { ErrorBoundary } from '@/components/error-boundary';

import './index.css';

const CURRENT_CACHE = 'ventas-dashboard-v4';
const CACHE_MIGRATION_KEY = 'ventas-dashboard-cache-v4';

async function clearOutdatedDashboardCaches() {
  if (!('caches' in window) || localStorage.getItem(CACHE_MIGRATION_KEY) === '1') return;

  const cacheNames = await caches.keys();
  await Promise.all(
    cacheNames
      .filter((cacheName) => cacheName.startsWith('ventas-dashboard-') && cacheName !== CURRENT_CACHE)
      .map((cacheName) => caches.delete(cacheName)),
  );
  localStorage.setItem(CACHE_MIGRATION_KEY, '1');
}

async function registerProgressiveWebApp() {
  if (!('serviceWorker' in navigator)) return;

  try {
    const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js?v=4`, {
      scope: import.meta.env.BASE_URL,
      updateViaCache: 'none',
    });
    await registration.update();
  } catch (error) {
    console.warn('No se pudo activar el modo PWA.', error);
  }
}

async function startApplication() {
  try {
    await clearOutdatedDashboardCaches();
  } catch (error) {
    console.warn('No se pudo limpiar la caché anterior del dashboard.', error);
  }

  await registerProgressiveWebApp();
  const { default: App } = await import('./App');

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
}

void startApplication();

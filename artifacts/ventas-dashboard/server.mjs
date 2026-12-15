import { createHmac, createHash, timingSafeEqual } from 'node:crypto';
import { createReadStream, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBelowTradeDashboardData, loadBelowTradePhoto } from './live-data.mjs';

const appDir = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT);
const basePath = `/${String(process.env.BASE_PATH || '/').replace(/^\/+|\/+$/g, '')}`.replace(/^\/$/, '');
const apiPrefix = `${basePath}/api/analyst`;
const dashboardDataPath = `${basePath}/api/dashboard/data`;
const dashboardEventsPath = `${basePath}/api/dashboard/events`;
const dashboardPhotoPrefix = `${basePath}/api/dashboard/photo/`;
const isProduction = process.env.NODE_ENV === 'production';
const sessionCookie = 'below_trade_analyst';
const sessionLifetimeSeconds = 8 * 60 * 60;
const loginAttempts = new Map();

if (!Number.isInteger(port) || port <= 0) {
  throw new Error('PORT debe ser un número válido.');
}

function digest(value) {
  return createHash('sha256').update(String(value)).digest();
}

function valuesMatch(left, right) {
  return timingSafeEqual(digest(left), digest(right));
}

function signSession(expiresAt) {
  const payload = `analyst:${expiresAt}`;
  const signature = createHmac('sha256', process.env.SESSION_SECRET || '').update(payload).digest('base64url');
  return `${expiresAt}.${signature}`;
}

function hasValidSession(request) {
  if (!process.env.SESSION_SECRET) return false;
  const cookieHeader = request.headers.cookie || '';
  const cookieValue = cookieHeader
    .split(';')
    .map((part) => part.trim().split('='))
    .find(([name]) => name === sessionCookie)?.[1];
  if (!cookieValue) return false;
  const [expiresText, providedSignature] = cookieValue.split('.');
  const expiresAt = Number(expiresText);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now() || !providedSignature) return false;
  const expected = signSession(expiresAt).split('.')[1];
  return valuesMatch(providedSignature, expected);
}

function sendJson(response, status, body, extraHeaders = {}) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  response.end(JSON.stringify(body));
}

function isSameOrigin(request) {
  const origin = request.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === request.headers.host;
  } catch {
    return false;
  }
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 10_000) throw new Error('PAYLOAD_TOO_LARGE');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function clientKey(request) {
  return String(request.headers['x-forwarded-for'] || request.socket.remoteAddress || 'unknown').split(',')[0].trim();
}

function rateLimitState(request) {
  const key = clientKey(request);
  const now = Date.now();
  const current = loginAttempts.get(key);
  if (!current || current.resetAt <= now) {
    const fresh = { failures: 0, resetAt: now + 15 * 60 * 1000 };
    loginAttempts.set(key, fresh);
    return fresh;
  }
  return current;
}

async function handleApi(request, response, pathname) {
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: 'Solicitud no permitida.' });
    return;
  }

  if (pathname === `${apiPrefix}/session` && request.method === 'GET') {
    sendJson(response, 200, { authenticated: hasValidSession(request) });
    return;
  }

  if (pathname === `${apiPrefix}/logout` && request.method === 'POST') {
    sendJson(response, 200, { ok: true }, {
      'Set-Cookie': `${sessionCookie}=; Path=${basePath || '/'}; HttpOnly; SameSite=Strict; Max-Age=0${isProduction ? '; Secure' : ''}`,
    });
    return;
  }

  if (pathname === `${apiPrefix}/login` && request.method === 'POST') {
    if (!process.env.ANALYST_USERNAME || !process.env.ANALYST_PASSWORD || !process.env.SESSION_SECRET) {
      sendJson(response, 503, { error: 'El acceso Analista todavía no está configurado.' });
      return;
    }
    const state = rateLimitState(request);
    if (state.failures >= 5) {
      sendJson(response, 429, { error: 'Demasiados intentos. Espera 15 minutos antes de volver a intentar.' });
      return;
    }
    try {
      const body = await readJson(request);
      const usernameOk = valuesMatch(body.username || '', process.env.ANALYST_USERNAME);
      const passwordOk = valuesMatch(body.password || '', process.env.ANALYST_PASSWORD);
      if (!usernameOk || !passwordOk) {
        state.failures += 1;
        sendJson(response, 401, { error: 'Usuario o contraseña incorrectos.' });
        return;
      }
      loginAttempts.delete(clientKey(request));
      const expiresAt = Date.now() + sessionLifetimeSeconds * 1000;
      sendJson(response, 200, { ok: true }, {
        'Set-Cookie': `${sessionCookie}=${signSession(expiresAt)}; Path=${basePath || '/'}; HttpOnly; SameSite=Strict; Max-Age=${sessionLifetimeSeconds}${isProduction ? '; Secure' : ''}`,
      });
    } catch {
      sendJson(response, 400, { error: 'Solicitud de acceso inválida.' });
    }
    return;
  }

  sendJson(response, 404, { error: 'Ruta no encontrada.' });
}

// --- Instantánea compartida -------------------------------------------------
// Una sola consulta a la base sirve a todas las pestañas abiertas. Antes cada
// pestaña consultaba la base completa cada 5 s, lo que saturaba el CPU en Render.
const refreshIntervalMs = Math.max(5_000, Number(process.env.DASHBOARD_REFRESH_MS) || 30_000);
const snapshotCache = { json: '', signature: '', fetchedAt: 0, inflight: null };
const streamClients = new Set();
let streamPoll;

function refreshSnapshot() {
  if (snapshotCache.inflight) return snapshotCache.inflight;
  snapshotCache.inflight = (async () => {
    try {
      const payload = await loadBelowTradeDashboardData();
      const signature = createHash('sha256').update(dashboardSignature(payload)).digest('base64');
      const changed = signature !== snapshotCache.signature;
      snapshotCache.json = JSON.stringify(payload);
      snapshotCache.signature = signature;
      snapshotCache.fetchedAt = Date.now();
      return { changed };
    } finally {
      snapshotCache.inflight = null;
    }
  })();
  return snapshotCache.inflight;
}

async function getSnapshotJson() {
  if (!snapshotCache.json || Date.now() - snapshotCache.fetchedAt >= refreshIntervalMs) {
    try {
      await refreshSnapshot();
    } catch (error) {
      if (!snapshotCache.json) throw error;
    }
  }
  return snapshotCache.json;
}

function broadcast(text) {
  for (const client of streamClients) client.write(text);
}

function startStreamPolling() {
  if (streamPoll) return;
  streamPoll = setInterval(async () => {
    if (!streamClients.size) return;
    try {
      const { changed } = await refreshSnapshot();
      if (changed) broadcast(`data: ${snapshotCache.json}\n\n`);
    } catch {
      broadcast(': fuente no disponible\n\n');
    }
  }, refreshIntervalMs);
}

function stopStreamPollingIfIdle() {
  if (streamClients.size || !streamPoll) return;
  clearInterval(streamPoll);
  streamPoll = undefined;
}

async function handleDashboardData(request, response) {
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: 'Solicitud no permitida.' });
    return;
  }
  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'Método no permitido.' });
    return;
  }
  try {
    const json = await getSnapshotJson();
    response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end(json);
  } catch {
    sendJson(response, 503, { error: 'No se pudo consultar Below Trade Panetones.' });
  }
}

function dashboardSignature(payload) {
  // Compare all business fields; generatedAt changes on every poll.
  return JSON.stringify({
    rows: payload.rows || [],
    productBrandCatalog: payload.productBrandCatalog || [],
    stockRows: payload.stockRows || [],
    marketTastingRows: payload.marketTastingRows || [],
  });
}

async function handleDashboardEvents(request, response) {
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: 'Solicitud no permitida.' });
    return;
  }
  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'Método no permitido.' });
    return;
  }

  response.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  streamClients.add(response);
  startStreamPolling();
  const heartbeat = setInterval(() => response.write(': keep-alive\n\n'), 15_000);
  request.on('close', () => {
    clearInterval(heartbeat);
    streamClients.delete(response);
    stopStreamPollingIfIdle();
  });
  try {
    response.write(`data: ${await getSnapshotJson()}\n\n`);
  } catch {
    response.write(': fuente no disponible\n\n');
  }
}

async function handleDashboardPhoto(request, response, pathname) {
  if (!isSameOrigin(request)) {
    sendJson(response, 403, { error: 'Solicitud no permitida.' });
    return;
  }
  if (request.method !== 'GET') {
    sendJson(response, 405, { error: 'Método no permitido.' });
    return;
  }
  const encodedSaleId = pathname.slice(dashboardPhotoPrefix.length);
  if (!encodedSaleId) {
    sendJson(response, 404, { error: 'Foto no encontrada.' });
    return;
  }
  try {
    const saleId = decodeURIComponent(encodedSaleId);
    const photoKind = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).searchParams.get('kind') === 'boleta' ? 'boleta' : 'canje';
    const source = await loadBelowTradePhoto(saleId, photoKind);
    if (!/^https:\/\//i.test(source)) {
      sendJson(response, 404, { error: 'Foto no encontrada.' });
      return;
    }
    let imageResponse;
    let image;
    let contentType = '';
    for (const candidate of photoCandidates(source)) {
      const candidateResponse = await fetch(candidate, { redirect: 'follow' });
      if (!candidateResponse.ok) continue;
      const candidateImage = Buffer.from(await candidateResponse.arrayBuffer());
      const candidateType = imageContentType(candidateResponse.headers.get('content-type') || '', candidateImage);
      if (!candidateType) continue;
      imageResponse = candidateResponse;
      image = candidateImage;
      contentType = candidateType;
      break;
    }
    if (!imageResponse || !image) {
      sendJson(response, 502, { error: 'La referencia no contiene una imagen de Drive disponible.' });
      return;
    }
    response.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': image.length,
      'Cache-Control': 'private, max-age=60',
    });
    response.end(image);
  } catch {
    sendJson(response, 502, { error: 'No se pudo cargar la foto del canje.' });
  }
}

function applySecurityHeaders(response) {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader(
    'Content-Security-Policy',
    "frame-ancestors 'self' https://replit.com https://*.replit.com https://*.replit.dev https://*.replit.app",
  );
  response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
}

function imageContentType(contentType, image) {
  if (/^image\//i.test(contentType)) return contentType.split(';')[0];
  if (image.length >= 3 && image[0] === 0xff && image[1] === 0xd8 && image[2] === 0xff) return 'image/jpeg';
  if (image.length >= 8 && image.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (image.length >= 6 && (image.subarray(0, 6).toString('ascii') === 'GIF87a' || image.subarray(0, 6).toString('ascii') === 'GIF89a')) return 'image/gif';
  if (image.length >= 12 && image.subarray(0, 4).toString('ascii') === 'RIFF' && image.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return '';
}

function photoCandidates(source) {
  try {
    const parsed = new URL(source);
    if (parsed.hostname === 'drive.google.com' || parsed.hostname.endsWith('.googleusercontent.com')) {
      const fileId = parsed.searchParams.get('id') || parsed.pathname.match(/\/d\/([^/]+)/)?.[1];
      if (fileId) {
        return [
          `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download`,
          `https://drive.google.com/uc?id=${encodeURIComponent(fileId)}&export=download`,
          source,
        ];
      }
    }
  } catch {
    return [source];
  }
  return [source];
}

const server = createServer();
let vite;

server.on('request', async (request, response) => {
  applySecurityHeaders(response);
  const pathname = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`).pathname.replace(/\/$/, '') || '/';

  if (pathname === dashboardDataPath) {
    await handleDashboardData(request, response);
    return;
  }

  if (pathname === dashboardEventsPath) {
    await handleDashboardEvents(request, response);
    return;
  }

  if (pathname.startsWith(dashboardPhotoPrefix)) {
    await handleDashboardPhoto(request, response, pathname);
    return;
  }

  if (pathname === apiPrefix || pathname.startsWith(`${apiPrefix}/`)) {
    await handleApi(request, response, pathname);
    return;
  }

  if (!isProduction) {
    vite.middlewares(request, response, () => {
      response.writeHead(404);
      response.end('No encontrado');
    });
    return;
  }

  const publicDir = path.join(appDir, 'dist', 'public');
  const relativePath = pathname.startsWith(basePath) ? pathname.slice(basePath.length) : pathname;
  const requestedFile = path.resolve(publicDir, `.${relativePath === '/' ? '/index.html' : relativePath}`);
  const safeFile = requestedFile.startsWith(publicDir) && existsSync(requestedFile) && statSync(requestedFile).isFile()
    ? requestedFile
    : path.join(publicDir, 'index.html');
  const extension = path.extname(safeFile);
  const contentTypes = {
    '.css': 'text/css; charset=utf-8',
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  };
  response.setHeader('Content-Type', contentTypes[extension] || 'application/octet-stream');
  response.setHeader(
    'Cache-Control',
    ['.html', '.webmanifest', '.js'].includes(extension)
      ? 'no-cache'
      : 'public, max-age=31536000, immutable',
  );
  createReadStream(safeFile).pipe(response);
});

if (!isProduction) {
  const { createServer: createViteServer } = await import('vite');
  vite = await createViteServer({
    configFile: path.join(appDir, 'vite.config.ts'),
    server: { middlewareMode: true, hmr: { server } },
    appType: 'spa',
  });
}

server.listen(port, '0.0.0.0', () => {
  console.log(`BELOW TRADE disponible en el puerto ${port}`);
});
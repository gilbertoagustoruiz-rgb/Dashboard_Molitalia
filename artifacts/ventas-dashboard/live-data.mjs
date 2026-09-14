import pg from 'pg';

const { Pool } = pg;
const DEGUSTATION_CONTACTS_PER_UNIT = 30;
const BELOW_TRADE_APP_URL = String(process.env.BELOW_TRADE_APP_URL || 'https://below-trade-panetones.replit.app').replace(/\/+$/, '');
let pool;

function numberValue(value, fallback = 0) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function firstNumber(data, keys, fallback = 0) {
  for (const key of keys) {
    const value = data?.[key];
    if (value !== undefined && value !== null && value !== '') return numberValue(value, fallback);
  }
  return fallback;
}

function firstText(data, keys, fallback = '') {
  for (const key of keys) {
    const value = data?.[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return fallback;
}

function dateOnly(value) {
  if (!value) return '';
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value).slice(0, 10) : parsed.toISOString().slice(0, 10);
}

function getPool() {
  if (!process.env.BELOW_TRADE_DATABASE_URL) {
    throw new Error('BELOW_TRADE_DATABASE_URL_NOT_CONFIGURED');
  }
  if (!pool) {
    const connectionUrl = new URL(process.env.BELOW_TRADE_DATABASE_URL);
    connectionUrl.searchParams.delete('sslmode');
    pool = new Pool({
      connectionString: connectionUrl.toString(),
      ssl: { rejectUnauthorized: true },
      max: 3,
      connectionTimeoutMillis: 7_000,
      idleTimeoutMillis: 30_000,
    });
  }
  return pool;
}

function saleCanjeValues(row) {
  const data = row.data && typeof row.data === 'object' ? row.data : {};
  const mode = String(row.mode || '').toUpperCase();
  const operations = firstNumber(data, ['numeroCanjes', 'canjes', 'redemptionCount', 'exchangeCount'], mode.includes('CANJE') ? 1 : 0);
  const units = firstNumber(data, ['canjesRealizados', 'redemptionUnits', 'exchangeUnits', 'unitsDelivered'], operations);
  return { operations, units };
}

function productName(row) {
  const data = row.data && typeof row.data === 'object' ? row.data : {};
  const direct = firstText(data, ['product', 'productName', 'productLabel', 'producto', 'sku']);
  if (direct) return direct;
  if (Array.isArray(data.products)) {
    const names = data.products
      .map((item) => typeof item === 'string' ? item : firstText(item, ['product', 'name', 'label', 'sku']))
      .filter(Boolean);
    if (names.length) return names.join(' | ');
  }
  return 'Venta registrada';
}

function blankSalesRow(overrides = {}) {
  return {
    codigoVenta: '',
    fecha: '',
    promotor: '',
    rolPromotor: '',
    cliente: '',
    mercado: '',
    region: '',
    departamento: '',
    provincia: '',
    distrito: '',
    tipo: '',
    producto: '',
    unidadesPorMarca: '',
    montoUnitario: 0,
    unidadesTotales: 0,
    peso: 0,
    ingresoTotal: 0,
    bonificacion: '',
    numeroCanjes: 0,
    comentario: '',
    stockDegustacionEntregado: 0,
    degustacionUtilizada: 0,
    stockDegustacionRestante: 0,
    canjesEntregados: 0,
    canjesRealizados: 0,
    stockCanjesRestante: 0,
    detalleStockCanjesRestante: '',
    estado: '',
    ...overrides,
  };
}

function activeRows(rows = []) {
  return rows.filter((row) => !['ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO'].includes(String(row?.status || '').toUpperCase()));
}

async function loadBelowTradeSnapshot() {
  const response = await fetch(`${BELOW_TRADE_APP_URL}/api/app-storage`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`BELOW_TRADE_API_${response.status}`);
  const payload = await response.json();
  if (!payload?.snapshot || typeof payload.snapshot !== 'object') throw new Error('BELOW_TRADE_API_INVALID_RESPONSE');
  return payload.snapshot;
}

async function loadBelowTradeDashboardDataFromApi() {
  const snapshot = await loadBelowTradeSnapshot();
  const markets = new Map((snapshot.markets || []).map((row) => [String(row.id), row]));
  const users = new Map((snapshot.users || []).map((row) => [String(row.id), row]));
  const clients = new Map((snapshot.clients || []).map((row) => [String(row.id), row]));
  const sales = activeRows(snapshot.sales);
  const closures = activeRows(snapshot.closures);
  const canjesUsedByMarket = new Map();

  const rows = sales.map((sale) => {
    const marketId = String(sale.marketId || '');
    const promoterId = String(sale.promoterId || '');
    const clientId = String(sale.clientId || '');
    const market = markets.get(marketId) || {};
    const promoter = users.get(promoterId) || {};
    const client = clients.get(clientId) || {};
    const mix = sale.mix && typeof sale.mix === 'object' ? sale.mix : {};
    const brandUnits = Object.entries(mix).filter(([, units]) => numberValue(units) > 0);
    const redemptionUnits = numberValue(sale.redemptionUnits, numberValue(sale.redemptionCount));
    canjesUsedByMarket.set(marketId, (canjesUsedByMarket.get(marketId) ?? 0) + redemptionUnits);
    const units = numberValue(sale.units);
    const amount = numberValue(sale.amountSoles);
    const saleId = encodeURIComponent(String(sale.id || ''));
    return blankSalesRow({
      codigoVenta: String(sale.id || ''),
      fecha: dateOnly(sale.date),
      promotor: promoter.name || promoterId || 'Sin dato',
      rolPromotor: sale.promoterRoleLabel || sale.promoterRole || promoter.roleLabel || promoter.role || '',
      cliente: client.name || clientId || 'Sin dato',
      mercado: market.name || marketId || 'Sin dato',
      region: market.region || sale.marketRegion || '',
      departamento: market.department || sale.marketDepartment || '',
      provincia: market.province || sale.marketProvince || '',
      distrito: market.district || sale.marketDistrict || '',
      tipo: String(sale.mode || 'VENTA'),
      producto: brandUnits.length ? brandUnits.map(([brand]) => brand).join(' | ') : 'Venta registrada',
      unidadesPorMarca: brandUnits.map(([brand, brandTotal]) => `${brand}: ${numberValue(brandTotal)}`).join(' · '),
      montoUnitario: units ? amount / units : 0,
      unidadesTotales: units,
      peso: numberValue(sale.weightKg),
      ingresoTotal: amount,
      bonificacion: String(sale.bonus || ''),
      numeroCanjes: numberValue(sale.redemptionCount),
      comentario: String(sale.comment || ''),
      canjesRealizados: redemptionUnits,
      estado: String(sale.status || ''),
      fotoBoleta: sale.receiptPhoto ? `/api/dashboard/photo/${saleId}?kind=boleta` : '',
      fotoCanje: sale.exchangePhoto ? `/api/dashboard/photo/${saleId}?kind=canje` : '',
    });
  });

  const tastingUsedByMarket = new Map();
  closures.forEach((closure) => {
    const marketId = String(closure.marketId || '');
    tastingUsedByMarket.set(marketId, (tastingUsedByMarket.get(marketId) ?? 0) + numberValue(closure.tastingUsed));
  });

  const stockRows = (snapshot.inventory || []).map((inventory) => {
    const marketId = String(inventory.marketId || '');
    const market = markets.get(marketId) || {};
    const redemptionStock = inventory.redemptionStock && typeof inventory.redemptionStock === 'object'
      ? inventory.redemptionStock
      : {};
    const canjeRemaining = Object.values(redemptionStock).reduce((total, value) => total + numberValue(value), 0);
    const canjeUsed = canjesUsedByMarket.get(marketId) ?? 0;
    const tastingRemaining = numberValue(inventory.tastingStock);
    const tastingUsedUnits = tastingUsedByMarket.get(marketId) ?? 0;
    return blankSalesRow({
      codigoVenta: `inventario-${marketId}`,
      fecha: dateOnly(inventory.updatedAt),
      mercado: market.name || marketId || 'Sin dato',
      region: market.region || '',
      departamento: market.department || '',
      provincia: market.province || '',
      distrito: market.district || '',
      tipo: 'INVENTARIO',
      stockDegustacionEntregado: tastingRemaining + tastingUsedUnits,
      degustacionUtilizada: tastingUsedUnits * DEGUSTATION_CONTACTS_PER_UNIT,
      stockDegustacionRestante: tastingRemaining,
      canjesEntregados: canjeRemaining + canjeUsed,
      canjesRealizados: canjeUsed,
      stockCanjesRestante: canjeRemaining,
      detalleStockCanjesRestante: Object.entries(redemptionStock)
        .map(([name, value]) => `${name}: ${numberValue(value)}`)
        .join(' · '),
      estado: 'SINCRONIZADO',
    });
  });

  return {
    rows,
    stockRows,
    source: 'Below Trade Panetones · API en vivo',
    generatedAt: new Date().toISOString(),
  };
}

async function loadBelowTradeDashboardDataFromDatabase() {
  const database = getPool();
  const [salesResult, inventoryResult, closuresResult] = await Promise.all([
    database.query(`
      SELECT
        s.*,
        m.name AS market_name,
        m.region,
        m.department,
        m.province,
        m.district,
        u.name AS promoter_name,
        u.role AS promoter_role,
        c.name AS client_name
      FROM public.sales s
      LEFT JOIN public.markets m ON m.id = COALESCE(NULLIF(s.data->>'marketId', ''), s.market_id)
      LEFT JOIN public.users u ON u.id = COALESCE(NULLIF(s.data->>'promoterId', ''), s.promoter_id)
      LEFT JOIN public.clients c ON c.id = COALESCE(NULLIF(s.data->>'clientId', ''), s.client_id)
      WHERE COALESCE(UPPER(COALESCE(NULLIF(s.data->>'status', ''), s.status)), '') NOT IN ('ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO')
      ORDER BY s.sale_date, s.id
    `),
    database.query(`
      SELECT
        i.market_id,
        i.tasting_stock,
        i.redemption_stock,
        i.updated_at,
        m.name AS market_name,
        m.region,
        m.department,
        m.province,
        m.district
      FROM public.inventory i
      LEFT JOIN public.markets m ON m.id = i.market_id
      ORDER BY m.name
    `),
    database.query(`
      SELECT market_id, SUM(COALESCE(tasting_used, 0)) AS tasting_used
      FROM public.session_closures
      WHERE COALESCE(UPPER(status), '') NOT IN ('ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO')
      GROUP BY market_id
    `),
  ]);

  const canjesUsedByMarket = new Map();
  const rows = salesResult.rows.map((row) => {
    const data = row.data && typeof row.data === 'object' ? row.data : {};
    const { operations, units: canjeUnits } = saleCanjeValues(row);
    const marketId = firstText(data, ['marketId']) || String(row.market_id || '');
    canjesUsedByMarket.set(marketId, (canjesUsedByMarket.get(marketId) ?? 0) + canjeUnits);
    const units = firstNumber(data, ['units', 'unidadesTotales'], numberValue(row.units));
    const amount = firstNumber(data, ['amountSoles', 'amount', 'ingresoTotal'], numberValue(row.amount_soles));
    const weight = firstNumber(data, ['weightKg', 'weight', 'peso'], numberValue(row.weight_kg));
    const saleDate = firstText(data, ['date', 'saleDate']) || row.sale_date;
    const promoterId = firstText(data, ['promoterId']) || String(row.promoter_id || '');
    const clientId = firstText(data, ['clientId']) || String(row.client_id || '');
    const receiptPhoto = firstText(data, ['receiptPhoto', 'fotoBoleta']) || row.receipt_photo;
    const exchangePhoto = firstText(data, ['exchangePhoto', 'fotoCanje']) || row.exchange_photo;
    const saleId = encodeURIComponent(String(row.id || ''));
    return blankSalesRow({
      codigoVenta: String(row.id || ''),
      fecha: dateOnly(saleDate),
      promotor: row.promoter_name || promoterId || 'Sin dato',
      rolPromotor: row.promoter_role || firstText(data, ['promoterRole', 'rolPromotor']),
      cliente: row.client_name || clientId || 'Sin dato',
      mercado: row.market_name || marketId || 'Sin dato',
      region: row.region || '',
      departamento: row.department || '',
      provincia: row.province || '',
      distrito: row.district || '',
      tipo: String(firstText(data, ['mode', 'type', 'tipo']) || row.mode || 'VENTA'),
      producto: productName(row),
      unidadesPorMarca: firstText(data, ['unitsPerBrand', 'unidadesPorMarca']),
      montoUnitario: units ? amount / units : 0,
      unidadesTotales: units,
      peso: weight,
      ingresoTotal: amount,
      bonificacion: firstText(data, ['bonus', 'bonificacion']),
      numeroCanjes: operations,
      comentario: firstText(data, ['comment', 'comentario']),
      canjesRealizados: canjeUnits,
      estado: String(firstText(data, ['status', 'estado']) || row.status || ''),
      fotoBoleta: receiptPhoto ? `/api/dashboard/photo/${saleId}?kind=boleta` : '',
      fotoCanje: exchangePhoto ? `/api/dashboard/photo/${saleId}?kind=canje` : '',
    });
  });

  const tastingUsedByMarket = new Map(
    closuresResult.rows.map((row) => [row.market_id, numberValue(row.tasting_used)]),
  );

  const stockRows = inventoryResult.rows.map((row) => {
    const redemptionStock = row.redemption_stock && typeof row.redemption_stock === 'object'
      ? row.redemption_stock
      : {};
    const canjeRemaining = Object.values(redemptionStock).reduce((total, value) => total + numberValue(value), 0);
    const canjeUsed = canjesUsedByMarket.get(row.market_id) ?? 0;
    const tastingRemaining = numberValue(row.tasting_stock);
    const tastingUsedUnits = tastingUsedByMarket.get(row.market_id) ?? 0;
    const stockDetail = Object.entries(redemptionStock)
      .map(([name, value]) => `${name}: ${numberValue(value)}`)
      .join(' · ');
    return blankSalesRow({
      codigoVenta: `inventario-${row.market_id}`,
      fecha: dateOnly(row.updated_at),
      mercado: row.market_name || String(row.market_id || 'Sin dato'),
      region: row.region || '',
      departamento: row.department || '',
      provincia: row.province || '',
      distrito: row.district || '',
      tipo: 'INVENTARIO',
      stockDegustacionEntregado: tastingRemaining + tastingUsedUnits,
      degustacionUtilizada: tastingUsedUnits * DEGUSTATION_CONTACTS_PER_UNIT,
      stockDegustacionRestante: tastingRemaining,
      canjesEntregados: canjeRemaining + canjeUsed,
      canjesRealizados: canjeUsed,
      stockCanjesRestante: canjeRemaining,
      detalleStockCanjesRestante: stockDetail,
      estado: 'SINCRONIZADO',
    });
  });

  return {
    rows,
    stockRows,
    source: 'Below Trade Panetones',
    generatedAt: new Date().toISOString(),
  };
}

export async function loadBelowTradeDashboardData() {
  try {
    return await loadBelowTradeDashboardDataFromDatabase();
  } catch {
    return loadBelowTradeDashboardDataFromApi();
  }
}

export async function loadBelowTradePhoto(saleId, kind = 'canje') {
  try {
    const snapshot = await loadBelowTradeSnapshot();
    const sale = (snapshot.sales || []).find((item) => String(item.id) === String(saleId));
    const source = kind === 'boleta' ? sale?.receiptPhoto : sale?.exchangePhoto;
    if (source) return new URL(source, `${BELOW_TRADE_APP_URL}/`).toString();
  } catch {
    // Continue with the database fallback.
  }
  const database = getPool();
  const result = await database.query(`
    SELECT exchange_photo, receipt_photo,
      data->>'exchangePhoto' AS data_exchange_photo,
      data->>'receiptPhoto' AS data_receipt_photo
    FROM public.sales
    WHERE id = $1
    LIMIT 1
  `, [String(saleId)]);
  const row = result.rows[0];
  return kind === 'boleta'
    ? row?.data_receipt_photo || row?.receipt_photo || ''
    : row?.data_exchange_photo || row?.exchange_photo || '';
}
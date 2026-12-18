import pg from 'pg';
import { buildMarketTastingRows, buildWarehouseStockRows, sourceRecord } from './warehouse-data.mjs';

const { Pool } = pg;
const EXCLUDED_PROMOTER_NAME = 'PROMOTOR PRUEBA';
const EXCLUDED_PROMOTER_DNI = '12345678';
const BELOW_TRADE_APP_URL = String(process.env.BELOW_TRADE_APP_URL || 'https://below-trade-panetones.replit.app').replace(/\/+$/, '');
const limaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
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

export function promoterActiveStatus(value) {
  if (typeof value === 'boolean') return value;
  const status = String(value ?? '').trim().toLocaleUpperCase('es');
  if (['ACTIVO', 'ACTIVE', 'TRUE', '1', 'HABILITADO'].includes(status)) return true;
  if (['INACTIVO', 'INACTIVE', 'FALSE', '0', 'DESHABILITADO'].includes(status)) return false;
  return undefined;
}

export function dateOnly(value) {
  if (!value) return '';
  const raw = value instanceof Date ? '' : String(value).trim();
  const hasExplicitTimeZone = /(?:Z|[+-]\d{2}:?\d{2}|UTC|GMT)$/i.test(raw);
  const calendarDate = raw.match(/^(\d{4}-\d{2}-\d{2})(?=$|T|\s)/);
  if (calendarDate && !hasExplicitTimeZone) return calendarDate[1];

  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 10);
  const parts = Object.fromEntries(limaDateFormatter.formatToParts(parsed).map(({ type, value: part }) => [type, part]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function promoterInactiveSince(status, updatedAt) {
  if (promoterActiveStatus(status) !== false || !updatedAt) return undefined;
  return dateOnly(updatedAt) || undefined;
}

export function promoterCreatedSince(createdAt) {
  return createdAt ? dateOnly(createdAt) || undefined : undefined;
}

function getPool() {
  if (!process.env.BELOW_TRADE_DATABASE_URL) {
    throw new Error('BELOW_TRADE_DATABASE_URL_NOT_CONFIGURED');
  }
  if (!pool) {
    const connectionUrl = new URL(process.env.BELOW_TRADE_DATABASE_URL);
    const sslMode = connectionUrl.searchParams.get('sslmode')?.toLowerCase();
    connectionUrl.searchParams.delete('sslmode');
    pool = new Pool({
      connectionString: connectionUrl.toString(),
      ssl: { rejectUnauthorized: sslMode !== 'require' },
      max: 3,
      connectionTimeoutMillis: 7_000,
      idleTimeoutMillis: 30_000,
    });
  }
  return pool;
}

function normalizeProductBrandCatalog(rows = []) {
  return rows.map((row) => {
    const data = row.data && typeof row.data === 'object' ? row.data : {};
    return {
      sku: String(row.sku ?? row.SKU ?? data.sku ?? ''),
      product: String(row.product ?? row.PRODUCT ?? data.product ?? ''),
      brand: String(row.brand ?? row.BRAND ?? data.brand ?? ''),
    };
  }).filter((row) => row.sku || row.product);
}

async function loadProductBrandCatalog(database = getPool()) {
  const result = await database.query(`
    SELECT sku, product, data->>'brand' AS brand
    FROM public.product_prices
    WHERE NULLIF(BTRIM(data->>'brand'), '') IS NOT NULL
    ORDER BY product, sku
  `);
  return normalizeProductBrandCatalog(result.rows);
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
  if (data.mix && typeof data.mix === 'object') {
    const brands = Object.entries(data.mix)
      .filter(([, units]) => numberValue(units) > 0)
      .map(([brand]) => brand);
    if (brands.length) return brands.join(' | ');
  }
  if (Array.isArray(data.products)) {
    const names = data.products
      .map((item) => typeof item === 'string' ? item : firstText(item, ['product', 'name', 'label', 'sku']))
      .filter(Boolean);
    if (names.length) return names.join(' | ');
  }
  return 'Venta registrada';
}

function normalizedText(value) {
  return String(value || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase();
}

function isExcludedPromoter({ id = '', name = '', profile = {}, metadata = [] } = {}) {
  const records = Array.isArray(metadata) ? metadata : [metadata];
  const names = [
    name,
    profile.name,
    ...records.flatMap((record) => [record?.promoterName, record?.promotor]),
  ];
  const excludedNameKey = EXCLUDED_PROMOTER_NAME.replace(/[^A-Z0-9]/g, '');
  if (names.some((value) => normalizedText(value).replace(/[^A-Z0-9]/g, '').includes(excludedNameKey))) return true;

  const profileDocuments = [
    profile.dni,
    profile.document,
    profile.documentNumber,
    profile.document_number,
    profile.numeroDocumento,
    profile.documento,
    profile.identityDocument,
    profile.identificationNumber,
    profile.nationalId,
  ];
  const metadataDocuments = records.flatMap((record) => [
    record?.promoterDni,
    record?.dniPromotor,
    record?.documentoPromotor,
    record?.promoterDocument,
    record?.promoterDocumentNumber,
  ]);
  return [id, ...profileDocuments, ...metadataDocuments]
    .some((value) => String(value ?? '').replace(/\D/g, '') === EXCLUDED_PROMOTER_DNI);
}

export function canjeProductUsage(components, label, operations, redemptionItems) {
  // redemptionItems contains totals already delivered, not quantities per operation.
  // An explicit zero is authoritative and must not fall back to the bonus label.
  if (redemptionItems && typeof redemptionItems === 'object' && !Array.isArray(redemptionItems)) {
    const usage = emptyCanjeUsage();
    Object.entries(redemptionItems).forEach(([name, value]) => {
      const key = canjeProductKey(name);
      if (key) usage[key] += Math.max(0, numberValue(value));
    });
    return usage;
  }
  const multiplier = Math.max(0, numberValue(operations));
  const usage = emptyCanjeUsage();
  if (!multiplier) return usage;
  if (components && typeof components === 'object' && Object.keys(components).length) {
    Object.entries(components).forEach(([name, value]) => {
      const key = canjeProductKey(name);
      if (key) usage[key] += numberValue(value) * multiplier;
    });
    return usage;
  }
  for (const match of normalizedText(label).matchAll(/(\d+(?:[.,]\d+)?)\s*(?:UN(?:IDAD(?:ES)?)?\s*)?(?:DE\s+)?(AVENA|SPAGUETTI|SPAGHETTI|BATEA|MANDIL(?:ES)?|BOTELLAS?\s+DE\s+LECHE|LECHE|TODINNITO|GORROS?|POLOS?|CHALECOS?)/g)) {
    const key = canjeProductKey(match[2]);
    if (key) usage[key] += numberValue(match[1].replace(',', '.')) * multiplier;
  }
  return usage;
}

// Canjes base (todas las zonas) + canjes de zona del app: Leche en Cusco;
// Todinnito, Gorro, Polo y Chaleco en Huaraz (mismas claves que MolitaliaAPK).
const BASE_CANJE_ITEMS = ['AVENA', 'SPAGHETTI', 'BATEA', 'MANDIL'];
const ZONE_CANJE_ITEMS = ['LECHE', 'TODINNITO_CANJE', 'GORRO', 'POLO', 'CHALECO'];

function emptyCanjeUsage() {
  return Object.fromEntries([...BASE_CANJE_ITEMS, ...ZONE_CANJE_ITEMS].map((key) => [key, 0]));
}

// Detalle legible: los 4 canjes base siempre; los de zona solo cuando se entregaron.
function canjeUsageDetail(usage) {
  return Object.entries(usage)
    .filter(([name, value]) => BASE_CANJE_ITEMS.includes(name) || value > 0)
    .map(([name, value]) => `${name}: ${value}`)
    .join(' · ');
}

function canjeProductKey(value) {
  const normalized = normalizedText(value);
  if (normalized.includes('AVENA')) return 'AVENA';
  if (normalized.includes('SPAG')) return 'SPAGHETTI';
  if (normalized.includes('BATEA')) return 'BATEA';
  if (normalized.includes('MANDIL')) return 'MANDIL';
  if (normalized.includes('LECHE')) return 'LECHE';
  if (normalized.includes('TODINNITO')) return 'TODINNITO_CANJE';
  if (normalized.includes('GORRO')) return 'GORRO';
  if (normalized.includes('CHALECO')) return 'CHALECO';
  if (/\bPOLOS?\b/.test(normalized)) return 'POLO';
  return '';
}

function blankSalesRow(overrides = {}) {
  return {
    codigoVenta: '',
    fecha: '',
    promotor: '',
    rolPromotor: '',
    cliente: '',
    categoriaCliente: '',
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
  return rows.filter((row) => !['ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO'].includes(String(row?.data?.status || row?.status || '').toUpperCase()));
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
  const snapshotCatalog = snapshot.productPrices || snapshot.product_prices;
  let productBrandCatalog = Array.isArray(snapshotCatalog)
    ? normalizeProductBrandCatalog(snapshotCatalog)
    : [];
  if (!productBrandCatalog.length) {
    try {
      productBrandCatalog = await loadProductBrandCatalog();
    } catch (error) {
      console.warn('No se pudo cargar el catálogo de marcas desde product_prices.', error instanceof Error ? error.message : '');
    }
  }
  const markets = new Map((snapshot.markets || []).map(sourceRecord).map((row) => [String(row.id), row]));
  if (!Array.isArray(snapshot.warehouses)) throw new Error('BELOW_TRADE_WAREHOUSES_INVALID');
  const warehouses = new Map(snapshot.warehouses.map(sourceRecord).map((row) => [String(row.id), row]));
  const users = new Map((snapshot.users || []).map((row) => [String(row.id), row]));
  const clients = new Map((snapshot.clients || []).map((row) => [String(row.id), row]));
  const clientCategories = new Map((snapshot.clientCategories || snapshot.client_categories || []).map((row) => [String(row.id), row]));
  const assignments = new Map((snapshot.assignments || []).map((row) => [
    String(row.promoterId || row.promoter_id || ''),
    row,
  ]));
  const sales = activeRows(snapshot.sales);
  const isExcludedSnapshotRecord = (record) => {
    const promoterId = String(record.promoterId || record.promoter_id || record.data?.promoterId || '');
    const profile = users.get(promoterId) || {};
    return isExcludedPromoter({
      id: promoterId,
      name: profile.name || record.promoterName || record.promotor || '',
      profile,
      metadata: [record, record.data],
    });
  };
  const visibleSales = sales.filter((sale) => !isExcludedSnapshotRecord(sale));

  const rows = visibleSales.map((sale) => {
    const promoterId = String(sale.promoterId || '');
    const promoterAssignment = assignments.get(promoterId) || {};
    const marketId = String(sale.marketId || promoterAssignment.marketIds?.[0] || '');
    const clientId = String(sale.clientId || '');
    const market = markets.get(marketId) || {};
    const warehouseId = String(sale.warehouseId || market.warehouseId || '');
    const warehouse = warehouses.get(warehouseId) || {};
    const promoter = users.get(promoterId) || {};
    const client = clients.get(clientId) || {};
    const categoryCode = firstText(client, ['category', 'categoryId', 'category_id'])
      || firstText(client.data, ['category', 'categoryId', 'category_id']);
    const category = clientCategories.get(categoryCode) || {};
    const mix = sale.mix && typeof sale.mix === 'object' ? sale.mix : {};
    const brandUnits = Object.entries(mix).filter(([, units]) => numberValue(units) > 0);
    const redemptionUnits = numberValue(sale.redemptionUnits, numberValue(sale.redemptionCount));
    const units = numberValue(sale.units);
    const amount = numberValue(sale.amountSoles);
    const saleId = encodeURIComponent(String(sale.id || ''));
    return blankSalesRow({
      codigoVenta: String(sale.id || ''),
      fecha: dateOnly(sale.date),
      promotor: promoter.name || promoterId || 'Sin dato',
      promotorActivo: promoterActiveStatus(promoter.status),
      promotorCreadoDesde: promoterCreatedSince(
        firstText(promoter, ['createdAt', 'created_at'])
          || firstText(promoter.data, ['createdAt', 'created_at']),
      ),
      promotorInactivoDesde: promoterInactiveSince(
        promoter.status,
        firstText(promoter, ['updatedAt', 'updated_at', 'record_updated_at'])
          || firstText(promoter.data, ['updatedAt', 'updated_at', 'record_updated_at']),
      ),
      rolPromotor: sale.promoterRoleLabel || sale.promoterRole || promoter.roleLabel || promoter.role || '',
      cliente: client.name || clientId || 'Sin dato',
      categoriaCliente: category.name || categoryCode || 'Sin categoría',
      mercado: market.name || marketId || 'Sin dato',
      almacenId: warehouseId,
      almacen: warehouse.name || 'Sin almacén',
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
      unidadesCanjeEntregadas: Object.values(canjeProductUsage(sale.redemptionComponents || sale.canjeComponents, sale.bonus, sale.redemptionCount, sale.redemptionItems)).reduce((total, value) => total + value, 0),
      detalleCanjesRealizados: canjeUsageDetail(canjeProductUsage(sale.redemptionComponents || sale.canjeComponents, sale.bonus, sale.redemptionCount, sale.redemptionItems)),
      programaCanje: String(sale.canjeProgram || ''),
      estado: String(sale.status || ''),
      fotoBoleta: sale.receiptPhoto ? `/api/dashboard/photo/${saleId}?kind=boleta` : '',
      fotoCanje: sale.exchangePhoto ? `/api/dashboard/photo/${saleId}?kind=canje` : '',
    });
  });

  const marketTastingRows = buildMarketTastingRows([...warehouses.values()], [...markets.values()], snapshot.warehouseMovements || snapshot.warehouse_movements || []);

  return {
    rows,
    productBrandCatalog,
    stockRows: buildWarehouseStockRows(snapshot.warehouses, snapshot.warehouseMovements || snapshot.warehouse_movements || [], [...markets.values()], new Map(), blankSalesRow),
    marketTastingRows,
    stockModel: 'warehouse',
    source: 'Below Trade Panetones · API en vivo',
    generatedAt: new Date().toISOString(),
  };
}

async function loadBelowTradeDashboardDataFromDatabase() {
  const database = getPool();
  const [salesResult, warehousesResult, warehouseMovementsResult, marketsResult, productBrandCatalog, promoterUsersResult] = await Promise.all([
    database.query(`
      SELECT
        s.*,
        m.id AS effective_market_id,
        w.id AS warehouse_id,
        COALESCE(NULLIF(w.data->>'name', ''), w.name) AS warehouse_name,
        m.name AS market_name,
        m.region,
        m.department,
        m.province,
        m.district,
        u.name AS promoter_name,
        u.role AS promoter_role,
        u.status AS promoter_status,
        u.created_at AS promoter_created_at,
        COALESCE(NULLIF(u.data->>'updatedAt', ''), NULLIF(u.record_updated_at, '')) AS promoter_updated_at,
        COALESCE(
          to_jsonb(u)->>'dni',
          to_jsonb(u)->>'document',
          to_jsonb(u)->>'documentNumber',
          to_jsonb(u)->>'document_number',
          to_jsonb(u)->>'numeroDocumento',
          to_jsonb(u)->>'documento'
        ) AS promoter_document,
        c.name AS client_name
        , COALESCE(cc.name, NULLIF(c.data->>'category', '')) AS client_category_name
      FROM public.sales s
      LEFT JOIN public.assignments a ON a.promoter_id = COALESCE(NULLIF(s.data->>'promoterId', ''), s.promoter_id)
      LEFT JOIN public.markets m ON m.id = COALESCE(NULLIF(s.data->>'marketId', ''), NULLIF(s.market_id, ''), a.market_ids[1])
      LEFT JOIN public.warehouses w ON w.id = COALESCE(NULLIF(s.data->>'warehouseId', ''), NULLIF(m.data->>'warehouseId', ''))
      LEFT JOIN public.users u ON u.id = COALESCE(NULLIF(s.data->>'promoterId', ''), s.promoter_id)
      LEFT JOIN public.clients c ON c.id = COALESCE(NULLIF(s.data->>'clientId', ''), s.client_id)
      LEFT JOIN public.client_categories cc ON cc.id = NULLIF(c.data->>'category', '')
      WHERE COALESCE(UPPER(COALESCE(NULLIF(s.data->>'status', ''), s.status)), '') NOT IN ('ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO')
        AND UPPER(COALESCE(u.name, '')) NOT LIKE '%${EXCLUDED_PROMOTER_NAME}%'
        AND REGEXP_REPLACE(COALESCE(
          to_jsonb(u)->>'dni',
          to_jsonb(u)->>'document',
          to_jsonb(u)->>'documentNumber',
          to_jsonb(u)->>'document_number',
          to_jsonb(u)->>'numeroDocumento',
          to_jsonb(u)->>'documento',
          NULLIF(s.data->>'promoterDni', ''),
          NULLIF(s.data->>'dniPromotor', ''),
          NULLIF(s.data->>'promoterDocumentNumber', ''),
          NULLIF(COALESCE(NULLIF(s.data->>'promoterId', ''), s.promoter_id), '')
        ), '[^0-9]', '', 'g') <> '${EXCLUDED_PROMOTER_DNI}'
      ORDER BY s.sale_date, s.id
    `),
    database.query('SELECT * FROM public.warehouses ORDER BY name, id'),
    database.query('SELECT * FROM public.warehouse_movements ORDER BY movement_date, id'),
    database.query('SELECT * FROM public.markets ORDER BY name, id'),
    loadProductBrandCatalog(database),
    // Todos los usuarios promotores creados en el app (tengan o no ventas),
    // con el primer mercado de su asignación.
    database.query(`
      SELECT DISTINCT ON (u.id)
        u.id,
        u.name,
        u.role,
        u.status,
        u.created_at,
        COALESCE(NULLIF(u.data->>'updatedAt', ''), NULLIF(u.record_updated_at, '')) AS updated_at,
        COALESCE(
          to_jsonb(u)->>'dni',
          to_jsonb(u)->>'document',
          to_jsonb(u)->>'documentNumber',
          to_jsonb(u)->>'document_number',
          to_jsonb(u)->>'numeroDocumento',
          to_jsonb(u)->>'documento'
        ) AS document,
        m.name AS market_name,
        m.region,
        m.department,
        m.province,
        m.district
      FROM public.users u
      LEFT JOIN public.assignments a ON a.promoter_id = u.id
      LEFT JOIN public.markets m ON m.id = a.market_ids[1]
      WHERE UPPER(COALESCE(u.role, '')) LIKE '%PROMOTOR%'
      ORDER BY u.id
    `).catch(() => ({ rows: [] })),
  ]);

  const promoterRoster = promoterUsersResult.rows
    .filter((user) => !isExcludedPromoter({
      id: String(user.id || ''),
      name: user.name,
      profile: { documentNumber: user.document },
      metadata: [],
    }))
    .map((user) => ({
      promotor: user.name || String(user.id || 'Sin dato'),
      rolPromotor: user.role || '',
      promotorActivo: promoterActiveStatus(user.status),
      promotorCreadoDesde: promoterCreatedSince(user.created_at),
      promotorInactivoDesde: promoterInactiveSince(user.status, user.updated_at),
      mercado: user.market_name || '',
      region: user.region || '',
      departamento: user.department || '',
      provincia: user.province || '',
      distrito: user.district || '',
    }));

  const rows = salesResult.rows.filter((row) => {
    const data = row.data && typeof row.data === 'object' ? row.data : {};
    const promoterId = firstText(data, ['promoterId']) || String(row.promoter_id || '');
    return !isExcludedPromoter({
      id: promoterId,
      name: row.promoter_name || firstText(data, ['promoterName', 'promotor']),
      profile: { documentNumber: row.promoter_document },
      metadata: [data],
    });
  }).map((row) => {
    const data = row.data && typeof row.data === 'object' ? row.data : {};
    const { operations, units: canjeUnits } = saleCanjeValues(row);
    const marketId = String(row.effective_market_id || firstText(data, ['marketId']) || row.market_id || '');
    const promoterId = firstText(data, ['promoterId']) || String(row.promoter_id || '');
    const units = firstNumber(data, ['units', 'unidadesTotales'], numberValue(row.units));
    const amount = firstNumber(data, ['amountSoles', 'amount', 'ingresoTotal'], numberValue(row.amount_soles));
    const weight = firstNumber(data, ['weightKg', 'weight', 'peso'], numberValue(row.weight_kg));
    const saleDate = firstText(data, ['date', 'saleDate']) || row.sale_date;
    const clientId = firstText(data, ['clientId']) || String(row.client_id || '');
    const receiptPhoto = firstText(data, ['receiptPhoto', 'fotoBoleta']) || row.receipt_photo;
    const exchangePhoto = firstText(data, ['exchangePhoto', 'fotoCanje']) || row.exchange_photo;
    const saleId = encodeURIComponent(String(row.id || ''));
    const mix = data.mix && typeof data.mix === 'object' ? data.mix : {};
    const unitsPerBrand = firstText(data, ['unitsPerBrand', 'unidadesPorMarca'])
      || Object.entries(mix)
        .filter(([, brandUnits]) => numberValue(brandUnits) > 0)
        .map(([brand, brandUnits]) => `${brand}: ${numberValue(brandUnits)}`)
        .join(' · ');
    return blankSalesRow({
      codigoVenta: String(row.id || ''),
      fecha: dateOnly(saleDate),
      promotor: row.promoter_name || promoterId || 'Sin dato',
      promotorActivo: promoterActiveStatus(row.promoter_status),
      promotorCreadoDesde: promoterCreatedSince(row.promoter_created_at),
      promotorInactivoDesde: promoterInactiveSince(row.promoter_status, row.promoter_updated_at),
      rolPromotor: row.promoter_role || firstText(data, ['promoterRole', 'rolPromotor']),
      cliente: row.client_name || clientId || 'Sin dato',
      categoriaCliente: row.client_category_name || 'Sin categoría',
      mercado: row.market_name || marketId || 'Sin dato',
      almacenId: String(row.warehouse_id || ''),
      almacen: row.warehouse_name || 'Sin almacén',
      region: row.region || '',
      departamento: row.department || '',
      provincia: row.province || '',
      distrito: row.district || '',
      tipo: String(firstText(data, ['mode', 'type', 'tipo']) || row.mode || 'VENTA'),
      producto: productName(row),
      unidadesPorMarca: unitsPerBrand,
      montoUnitario: units ? amount / units : 0,
      unidadesTotales: units,
      peso: weight,
      ingresoTotal: amount,
      bonificacion: firstText(data, ['bonus', 'bonificacion']),
      numeroCanjes: operations,
      comentario: firstText(data, ['comment', 'comentario']),
      canjesRealizados: canjeUnits,
      unidadesCanjeEntregadas: Object.values(canjeProductUsage(data.redemptionComponents || data.canjeComponents, firstText(data, ['bonus', 'bonificacion']), operations, data.redemptionItems)).reduce((total, value) => total + value, 0),
      detalleCanjesRealizados: canjeUsageDetail(canjeProductUsage(data.redemptionComponents || data.canjeComponents, firstText(data, ['bonus', 'bonificacion']), operations, data.redemptionItems)),
      programaCanje: firstText(data, ['canjeProgram']),
      estado: String(firstText(data, ['status', 'estado']) || row.status || ''),
      fotoBoleta: receiptPhoto ? `/api/dashboard/photo/${saleId}?kind=boleta` : '',
      fotoCanje: exchangePhoto ? `/api/dashboard/photo/${saleId}?kind=canje` : '',
    });
  });


  return {
    rows,
    productBrandCatalog,
    promoterRoster,
    stockRows: buildWarehouseStockRows(warehousesResult.rows, warehouseMovementsResult.rows, marketsResult.rows, new Map(), blankSalesRow),
    marketTastingRows: buildMarketTastingRows(warehousesResult.rows, marketsResult.rows, warehouseMovementsResult.rows),
    stockModel: 'warehouse',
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
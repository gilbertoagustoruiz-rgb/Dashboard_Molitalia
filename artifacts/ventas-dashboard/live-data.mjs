import pg from 'pg';

const { Pool } = pg;
const DEGUSTATION_CONTACTS_PER_UNIT = 80;
const BASE_TASTING_STOCK_PER_PROMOTER = 50;
const EXCLUDED_PROMOTER_NAME = 'PROMOTOR PRUEBA';
const EXCLUDED_PROMOTER_DNI = '12345678';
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
    const usage = { AVENA: 0, SPAGHETTI: 0, BATEA: 0, MANDIL: 0 };
    Object.entries(redemptionItems).forEach(([name, value]) => {
      const key = canjeProductKey(name);
      if (key) usage[key] += Math.max(0, numberValue(value));
    });
    return usage;
  }
  const multiplier = Math.max(0, numberValue(operations));
  const usage = { AVENA: 0, SPAGHETTI: 0, BATEA: 0, MANDIL: 0 };
  if (!multiplier) return usage;
  if (components && typeof components === 'object' && Object.keys(components).length) {
    Object.entries(components).forEach(([name, value]) => {
      const normalized = normalizedText(name);
      const key = normalized.includes('AVENA') ? 'AVENA'
        : normalized.includes('SPAG') ? 'SPAGHETTI'
          : normalized.includes('BATEA') ? 'BATEA'
            : normalized.includes('MANDIL') ? 'MANDIL'
              : '';
      if (key) usage[key] += numberValue(value) * multiplier;
    });
    return usage;
  }
  for (const match of normalizedText(label).matchAll(/(\d+(?:[.,]\d+)?)\s*(?:UN(?:IDAD(?:ES)?)?\s*)?(AVENA|SPAGUETTI|SPAGHETTI|BATEA|MANDIL(?:ES)?)/g)) {
    const key = match[2].startsWith('SPAG') ? 'SPAGHETTI'
      : match[2].startsWith('MANDIL') ? 'MANDIL'
        : match[2];
    usage[key] += numberValue(match[1].replace(',', '.')) * multiplier;
  }
  return usage;
}

function addCanjeProductUsage(usageByMarket, marketId, usage) {
  const current = usageByMarket.get(marketId) || { AVENA: 0, SPAGHETTI: 0, BATEA: 0, MANDIL: 0 };
  Object.keys(current).forEach((key) => {
    current[key] += numberValue(usage[key]);
  });
  usageByMarket.set(marketId, current);
}

function currentRedemptionStock(stock, usage) {
  return Object.fromEntries(Object.entries(stock).map(([name, value]) => {
    const normalized = normalizedText(name);
    const key = normalized.includes('AVENA') ? 'AVENA'
      : normalized.includes('SPAG') ? 'SPAGHETTI'
        : normalized.includes('BATEA') ? 'BATEA'
          : normalized.includes('MANDIL') ? 'MANDIL'
            : '';
    return [name, Math.max(0, numberValue(value) - numberValue(usage?.[key]))];
  }));
}

function canjeProductKey(value) {
  const normalized = normalizedText(value);
  if (normalized.includes('AVENA')) return 'AVENA';
  if (normalized.includes('SPAG')) return 'SPAGHETTI';
  if (normalized.includes('BATEA')) return 'BATEA';
  if (normalized.includes('MANDIL')) return 'MANDIL';
  return '';
}

function canjeAdjustmentProductQuantities(movement) {
  const data = movement?.data && typeof movement.data === 'object' ? movement.data : movement || {};
  const quantity = numberValue(movement?.quantity ?? data.quantity);
  const products = { AVENA: 0, SPAGHETTI: 0, BATEA: 0, MANDIL: 0 };
  const components = movement?.canjeComponents || data.canjeComponents || data.redemptionComponents;
  if (components && typeof components === 'object' && Object.keys(components).length) {
    Object.entries(components).forEach(([name, units]) => {
      const key = canjeProductKey(name);
      if (key) products[key] += numberValue(units) * quantity;
    });
    return products;
  }

  const item = firstText(data, ['itemId', 'item_id', 'product', 'productName', 'name'])
    || firstText(movement, ['itemId', 'item_id', 'product', 'productName', 'name']);
  const parsedComponents = canjeProductUsage(null, item, 1);
  if (Object.values(parsedComponents).some((units) => units > 0)) {
    Object.keys(products).forEach((key) => {
      products[key] = parsedComponents[key] * quantity;
    });
    return products;
  }

  const directProduct = canjeProductKey(item);
  if (directProduct) products[directProduct] = quantity;
  return products;
}

function personalCanjeStockRow({ promoterId, promoter, role, product, assigned, used, updatedAt, market = {} }) {
  const current = Math.max(0, numberValue(assigned) - numberValue(used));
  return blankSalesRow({
    codigoVenta: `asignacion-canje-${promoterId}-${product}`,
    fecha: dateOnly(updatedAt),
    promotor: promoter || promoterId || 'Sin dato',
    rolPromotor: role || '',
    mercado: market.name || 'Asignación personal',
    region: market.region || '',
    departamento: market.department || '',
    provincia: market.province || '',
    distrito: market.district || '',
    tipo: 'ASIGNACION_CANJE',
    producto: product,
    canjesEntregados: numberValue(assigned),
    canjesRealizados: numberValue(used),
    faltanteCanjes: Math.max(0, numberValue(used) - numberValue(assigned)),
    stockCanjesRestante: current,
    detalleStockCanjesRestante: `${product}: ${current}`,
    estado: 'SINCRONIZADO',
  });
}

function personalTastingStockRow({ promoterId, promoter, role, adjustments, used, contacts, updatedAt, market = {} }) {
  const assigned = Math.max(0, BASE_TASTING_STOCK_PER_PROMOTER + numberValue(adjustments));
  const stockUsed = Math.max(0, numberValue(used));
  return blankSalesRow({
    codigoVenta: `asignacion-degustacion-${promoterId}`,
    fecha: dateOnly(updatedAt),
    promotor: promoter || promoterId || 'Sin dato',
    rolPromotor: role || '',
    mercado: market.name || 'Asignación personal',
    region: market.region || '',
    departamento: market.department || '',
    provincia: market.province || '',
    distrito: market.district || '',
    tipo: 'ASIGNACION_DEGUSTACION',
    producto: 'Panetón (degustación)',
    stockDegustacionEntregado: assigned,
    stockDegustacionUtilizada: stockUsed,
    degustacionUtilizada: numberValue(contacts),
    stockDegustacionRestante: Math.max(0, assigned - stockUsed),
    estado: 'SINCRONIZADO',
  });
}

function marketCanjeStockRows({ marketId, assignedStock, usage, updatedAt, market = {} }) {
  return Object.entries(assignedStock).map(([product, quantity]) => {
    const used = numberValue(usage?.[canjeProductKey(product)]);
    const remaining = Math.max(0, numberValue(quantity) - used);
    return blankSalesRow({
      codigoVenta: `inventario-${marketId}-${product}`,
      fecha: dateOnly(updatedAt),
      mercado: market.name || String(marketId || 'Sin dato'),
      region: market.region || '', departamento: market.department || '',
      provincia: market.province || '', distrito: market.district || '',
      tipo: 'INVENTARIO_CANJE', producto: product,
      canjesEntregados: numberValue(quantity), canjesRealizados: used,
      stockCanjesRestante: remaining, faltanteCanjes: Math.max(0, used - numberValue(quantity)),
      detalleStockCanjesRestante: `${product}: ${remaining}`, estado: 'SINCRONIZADO',
    });
  });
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
  const markets = new Map((snapshot.markets || []).map((row) => [String(row.id), row]));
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
  const closures = activeRows(snapshot.closures).filter((closure) => !isExcludedSnapshotRecord(closure));
  const canjesUsedByMarket = new Map();
  const canjeProductUsedByMarket = new Map();
  const canjeProductUsedByPromoter = new Map();

  const rows = visibleSales.map((sale) => {
    const promoterId = String(sale.promoterId || '');
    const promoterAssignment = assignments.get(promoterId) || {};
    const marketId = String(promoterAssignment.marketIds?.[0] || sale.marketId || '');
    const clientId = String(sale.clientId || '');
    const market = markets.get(marketId) || {};
    const promoter = users.get(promoterId) || {};
    const client = clients.get(clientId) || {};
    const categoryCode = firstText(client, ['category', 'categoryId', 'category_id'])
      || firstText(client.data, ['category', 'categoryId', 'category_id']);
    const category = clientCategories.get(categoryCode) || {};
    const mix = sale.mix && typeof sale.mix === 'object' ? sale.mix : {};
    const brandUnits = Object.entries(mix).filter(([, units]) => numberValue(units) > 0);
    const redemptionUnits = numberValue(sale.redemptionUnits, numberValue(sale.redemptionCount));
    canjesUsedByMarket.set(marketId, (canjesUsedByMarket.get(marketId) ?? 0) + redemptionUnits);
    addCanjeProductUsage(
      canjeProductUsedByMarket,
      marketId,
      canjeProductUsage(sale.redemptionComponents || sale.canjeComponents, sale.bonus, sale.redemptionCount, sale.redemptionItems),
    );
    addCanjeProductUsage(
      canjeProductUsedByPromoter,
      promoterId,
      canjeProductUsage(sale.redemptionComponents || sale.canjeComponents, sale.bonus, sale.redemptionCount, sale.redemptionItems),
    );
    const units = numberValue(sale.units);
    const amount = numberValue(sale.amountSoles);
    const saleId = encodeURIComponent(String(sale.id || ''));
    return blankSalesRow({
      codigoVenta: String(sale.id || ''),
      fecha: dateOnly(sale.date),
      promotor: promoter.name || promoterId || 'Sin dato',
      rolPromotor: sale.promoterRoleLabel || sale.promoterRole || promoter.roleLabel || promoter.role || '',
      cliente: client.name || clientId || 'Sin dato',
      categoriaCliente: category.name || categoryCode || 'Sin categoría',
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
      unidadesCanjeEntregadas: Object.values(canjeProductUsage(sale.redemptionComponents || sale.canjeComponents, sale.bonus, sale.redemptionCount, sale.redemptionItems)).reduce((total, value) => total + value, 0),
      detalleCanjesRealizados: Object.entries(canjeProductUsage(sale.redemptionComponents || sale.canjeComponents, sale.bonus, sale.redemptionCount, sale.redemptionItems)).map(([name, value]) => `${name}: ${value}`).join(' · '),
      estado: String(sale.status || ''),
      fotoBoleta: sale.receiptPhoto ? `/api/dashboard/photo/${saleId}?kind=boleta` : '',
      fotoCanje: sale.exchangePhoto ? `/api/dashboard/photo/${saleId}?kind=canje` : '',
    });
  });

  const tastingActivityByMarket = new Map();
  const tastingActivityByPromoter = new Map();
  closures.forEach((closure) => {
    const data = closure.data && typeof closure.data === 'object' ? closure.data : {};
    const promoterId = String(closure.promoterId || closure.promoter_id || data.promoterId || '');
    const promoterAssignment = assignments.get(promoterId) || {};
    const marketId = String(promoterAssignment.marketIds?.[0] || closure.marketId || data.marketId || '');
    const current = tastingActivityByMarket.get(marketId) || { units: 0, contacts: 0 };
    const usedUnits = firstNumber(closure, ['tastingUsed'], firstNumber(data, ['tastingUsed']));
    const contacts = firstNumber(closure, ['leads', 'contacts'], firstNumber(data, ['leads', 'contacts']));
    current.units += usedUnits;
    current.contacts += usedUnits > 0 ? contacts : 0;
    tastingActivityByMarket.set(marketId, current);
    if (promoterId) {
      const promoterActivity = tastingActivityByPromoter.get(promoterId) || { units: 0, contacts: 0 };
      promoterActivity.units += usedUnits;
      promoterActivity.contacts += usedUnits > 0 ? contacts : 0;
      tastingActivityByPromoter.set(promoterId, promoterActivity);
    }
  });

  const personalAssignments = new Map();
  activeRows(snapshot.movements).forEach((movement) => {
    const data = movement.data && typeof movement.data === 'object' ? movement.data : movement;
    if (normalizedText(movement.kind || data.kind) !== 'AJUSTE_CANJES') return;
    const marketId = String(movement.marketId || data.marketId || '');
    const promoterId = String(movement.promoterId || data.promoterId || (marketId.startsWith('PERSONAL:') ? marketId.slice(9) : ''));
    if (isExcludedSnapshotRecord({ ...movement, promoterId })) return;
    if (!promoterId) return;
    const updatedAt = String(movement.date || movement.movementDate || data.date || '');
    Object.entries(canjeAdjustmentProductQuantities(movement)).forEach(([product, assigned]) => {
      if (!assigned) return;
      const key = `${promoterId}|${product}`;
      const current = personalAssignments.get(key) || { promoterId, product, assigned: 0, updatedAt: '' };
      current.assigned += assigned;
      if (updatedAt > current.updatedAt) current.updatedAt = updatedAt;
      personalAssignments.set(key, current);
    });
  });
  const tastingMovementsByPromoter = new Map();
  activeRows(snapshot.movements).forEach((movement) => {
    const data = movement.data && typeof movement.data === 'object' ? movement.data : movement;
    const kind = normalizedText(movement.kind || data.kind);
    if (kind !== 'AJUSTE_DEGUSTACION' && kind !== 'DEGUSTACION') return;
    const marketId = String(movement.marketId || data.marketId || '');
    const promoterId = String(movement.promoterId || data.promoterId || (marketId.startsWith('PERSONAL:') ? marketId.slice(9) : ''));
    if (!promoterId || isExcludedSnapshotRecord({ ...movement, promoterId })) return;
    const current = tastingMovementsByPromoter.get(promoterId) || { adjustments: 0, used: 0, updatedAt: '' };
    const quantity = numberValue(movement.quantity ?? data.quantity);
    if (kind === 'AJUSTE_DEGUSTACION') current.adjustments += quantity;
    if (kind === 'DEGUSTACION') current.used += quantity;
    const updatedAt = String(movement.date || movement.movementDate || data.date || '');
    if (updatedAt > current.updatedAt) current.updatedAt = updatedAt;
    tastingMovementsByPromoter.set(promoterId, current);
  });
  if (personalAssignments.size) {
    canjeProductUsedByPromoter.forEach((usage, promoterId) => {
      Object.entries(usage).forEach(([product, used]) => {
        const key = `${promoterId}|${product}`;
        if (used > 0 && !personalAssignments.has(key)) personalAssignments.set(key, { promoterId, product, assigned: 0, updatedAt: '' });
      });
    });
  }
  const personalStockRows = [...personalAssignments.values()].filter((assignment) => {
    const profile = users.get(assignment.promoterId) || {};
    return !isExcludedPromoter({ id: assignment.promoterId, name: profile.name, profile });
  }).map((assignment) => {
    const promoter = users.get(assignment.promoterId) || {};
    const promoterAssignment = assignments.get(assignment.promoterId) || {};
    const market = markets.get(String(promoterAssignment.marketIds?.[0] || '')) || {};
    return personalCanjeStockRow({
      ...assignment,
      promoter: promoter.name,
      role: promoter.roleLabel || promoter.role,
      used: canjeProductUsedByPromoter.get(assignment.promoterId)?.[assignment.product] || 0,
      market,
    });
  });

  const assignedPromoterProfiles = new Map();
  (snapshot.assignments || []).forEach((assignment) => {
    const promoterId = String(assignment.promoterId || assignment.promoter_id || '');
    if (!promoterId || assignedPromoterProfiles.has(promoterId)) return;
    const marketId = String(assignment.marketIds?.[0] || assignment.market_ids?.[0] || assignment.marketId || assignment.market_id || '');
    if (!marketId) return;
    const profile = users.get(promoterId) || {};
    if (isExcludedPromoter({ id: promoterId, name: profile.name, profile })) return;
    assignedPromoterProfiles.set(promoterId, assignment);
  });
  const personalTastingStockRows = [...assignedPromoterProfiles.entries()].map(([promoterId, promoterAssignment]) => {
    const promoter = users.get(promoterId) || {};
    const marketId = String(promoterAssignment.marketIds?.[0] || promoterAssignment.market_ids?.[0] || promoterAssignment.marketId || promoterAssignment.market_id || '');
    const market = markets.get(marketId) || {};
    const movement = tastingMovementsByPromoter.get(promoterId) || {};
    const activity = tastingActivityByPromoter.get(promoterId) || {};
    return personalTastingStockRow({
      promoterId,
      promoter: promoter.name,
      role: promoter.roleLabel || promoter.role,
      adjustments: movement.adjustments,
      used: movement.used,
      contacts: activity.contacts,
      updatedAt: movement.updatedAt,
      market,
    });
  });

  const tastingStockRows = (snapshot.inventory || []).map((inventory) => {
    const marketId = String(inventory.marketId || '');
    const market = markets.get(marketId) || {};
    const tastingRemaining = numberValue(inventory.tastingStock);
    const tastingActivity = tastingActivityByMarket.get(marketId) || { units: 0, contacts: 0 };
    return blankSalesRow({
      codigoVenta: `inventario-degustacion-${marketId}`,
      fecha: dateOnly(inventory.updatedAt),
      mercado: market.name || marketId || 'Sin dato',
      region: market.region || '',
      departamento: market.department || '',
      provincia: market.province || '',
      distrito: market.district || '',
      tipo: 'INVENTARIO_DEGUSTACION',
      stockDegustacionEntregado: tastingRemaining + tastingActivity.units,
      stockDegustacionUtilizada: tastingActivity.units,
      degustacionUtilizada: tastingActivity.contacts,
      stockDegustacionRestante: tastingRemaining,
      estado: 'SINCRONIZADO',
    });
  });

  const legacyCanjeStockRows = (snapshot.inventory || []).flatMap((inventory) => {
    const marketId = String(inventory.marketId || '');
    const market = markets.get(marketId) || {};
    const assignedRedemptionStock = inventory.redemptionStock && typeof inventory.redemptionStock === 'object'
      ? inventory.redemptionStock
      : {};
    return marketCanjeStockRows({ marketId, assignedStock: assignedRedemptionStock, usage: canjeProductUsedByMarket.get(marketId), updatedAt: inventory.updatedAt, market });
  });
  const stockRows = [
    ...(personalStockRows.length ? personalStockRows : legacyCanjeStockRows),
    ...(personalTastingStockRows.length ? personalTastingStockRows : tastingStockRows),
  ];

  return {
    rows,
    stockRows,
    source: 'Below Trade Panetones · API en vivo',
    generatedAt: new Date().toISOString(),
  };
}

async function loadBelowTradeDashboardDataFromDatabase() {
  const database = getPool();
  const [salesResult, inventoryResult, closuresResult, personalCanjeResult, promoterTastingResult] = await Promise.all([
    database.query(`
      SELECT
        s.*,
        m.id AS effective_market_id,
        m.name AS market_name,
        m.region,
        m.department,
        m.province,
        m.district,
        u.name AS promoter_name,
        u.role AS promoter_role,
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
      LEFT JOIN public.markets m ON m.id = COALESCE(a.market_ids[1], NULLIF(s.data->>'marketId', ''), s.market_id)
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
      SELECT
        COALESCE(NULLIF(sc.data->>'promoterId', ''), sc.promoter_id) AS promoter_id,
        COALESCE(a.market_ids[1], sc.market_id) AS market_id,
        SUM(COALESCE(NULLIF(sc.data->>'tastingUsed', '')::numeric, sc.tasting_used, 0)) AS tasting_used,
        SUM(CASE WHEN COALESCE(NULLIF(sc.data->>'tastingUsed', '')::numeric, sc.tasting_used, 0) > 0 THEN COALESCE(NULLIF(sc.data->>'leads', '')::numeric, sc.leads, 0) ELSE 0 END) AS contacts
      FROM public.session_closures sc
      LEFT JOIN public.assignments a ON a.promoter_id = COALESCE(NULLIF(sc.data->>'promoterId', ''), sc.promoter_id)
      LEFT JOIN public.users u ON u.id = COALESCE(NULLIF(sc.data->>'promoterId', ''), sc.promoter_id)
      WHERE COALESCE(UPPER(COALESCE(NULLIF(sc.data->>'status', ''), sc.status)), '') NOT IN ('ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO')
        AND UPPER(COALESCE(u.name, '')) NOT LIKE '%${EXCLUDED_PROMOTER_NAME}%'
        AND REGEXP_REPLACE(COALESCE(
          to_jsonb(u)->>'dni',
          to_jsonb(u)->>'document',
          to_jsonb(u)->>'documentNumber',
          to_jsonb(u)->>'document_number',
          to_jsonb(u)->>'numeroDocumento',
          to_jsonb(u)->>'documento',
          NULLIF(sc.data->>'promoterDni', ''),
          NULLIF(sc.data->>'dniPromotor', ''),
          NULLIF(sc.data->>'promoterDocumentNumber', ''),
          NULLIF(sc.promoter_id, '')
        ), '[^0-9]', '', 'g') <> '${EXCLUDED_PROMOTER_DNI}'
      GROUP BY
        COALESCE(NULLIF(sc.data->>'promoterId', ''), sc.promoter_id),
        COALESCE(a.market_ids[1], sc.market_id)
    `),
    database.query(`
      SELECT
        COALESCE(NULLIF(im.data->>'promoterId', ''), REGEXP_REPLACE(im.market_id, '^PERSONAL:', '')) AS promoter_id,
        COALESCE(NULLIF(im.data->>'itemId', ''), im.item_id) AS item_id,
        COALESCE(NULLIF(im.data->>'quantity', '')::numeric, im.quantity) AS quantity,
        im.data,
        COALESCE(NULLIF(im.data->>'date', '')::timestamptz, im.movement_date) AS updated_at,
        u.name AS promoter_name,
        u.role AS promoter_role,
        COALESCE(
          to_jsonb(u)->>'dni',
          to_jsonb(u)->>'document',
          to_jsonb(u)->>'documentNumber',
          to_jsonb(u)->>'document_number',
          to_jsonb(u)->>'numeroDocumento',
          to_jsonb(u)->>'documento'
        ) AS promoter_document,
        m.name AS market_name,
        m.region,
        m.department,
        m.province,
        m.district
      FROM public.inventory_movements im
      LEFT JOIN public.users u ON u.id = COALESCE(NULLIF(im.data->>'promoterId', ''), REGEXP_REPLACE(im.market_id, '^PERSONAL:', ''))
      LEFT JOIN LATERAL (
        SELECT assignment.market_ids[1] AS market_id
        FROM public.assignments assignment
        WHERE assignment.promoter_id = COALESCE(NULLIF(im.data->>'promoterId', ''), REGEXP_REPLACE(im.market_id, '^PERSONAL:', ''))
        ORDER BY assignment.market_ids[1]
        LIMIT 1
      ) a ON TRUE
      LEFT JOIN public.markets m ON m.id = a.market_id
      WHERE im.kind = 'AJUSTE_CANJES'
        AND (im.market_id LIKE 'PERSONAL:%' OR COALESCE(im.data->>'promoterId', '') <> '')
        AND COALESCE(UPPER(COALESCE(NULLIF(im.data->>'status', ''), im.status)), '') NOT IN ('ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO')
      ORDER BY u.name, im.movement_date
    `),
    database.query(`
      WITH assigned_promoters AS (
        SELECT DISTINCT ON (a.promoter_id)
          a.promoter_id,
          a.market_ids[1] AS market_id
        FROM public.assignments a
        WHERE a.market_ids[1] IS NOT NULL
        ORDER BY a.promoter_id, a.market_ids[1]
      ),
      tasting_movements AS (
        SELECT
          COALESCE(NULLIF(data->>'promoterId', ''), REGEXP_REPLACE(market_id, '^PERSONAL:', '')) AS promoter_id,
          SUM(CASE WHEN kind = 'AJUSTE_DEGUSTACION' THEN COALESCE(NULLIF(data->>'quantity', '')::numeric, quantity, 0) ELSE 0 END) AS adjustments,
          SUM(CASE WHEN kind = 'DEGUSTACION' THEN COALESCE(NULLIF(data->>'quantity', '')::numeric, quantity, 0) ELSE 0 END) AS used,
          MAX(COALESCE(NULLIF(data->>'date', '')::timestamptz, movement_date)) AS updated_at
        FROM public.inventory_movements
        WHERE kind IN ('AJUSTE_DEGUSTACION', 'DEGUSTACION')
          AND (market_id LIKE 'PERSONAL:%' OR COALESCE(data->>'promoterId', '') <> '')
          AND COALESCE(UPPER(COALESCE(NULLIF(data->>'status', ''), status)), '') NOT IN ('ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO')
        GROUP BY 1
      )
      SELECT
        ap.promoter_id,
        COALESCE(tm.adjustments, 0) AS adjustments,
        COALESCE(tm.used, 0) AS used,
        tm.updated_at,
        u.name AS promoter_name,
        u.role AS promoter_role,
        COALESCE(
          to_jsonb(u)->>'dni',
          to_jsonb(u)->>'document',
          to_jsonb(u)->>'documentNumber',
          to_jsonb(u)->>'document_number',
          to_jsonb(u)->>'numeroDocumento',
          to_jsonb(u)->>'documento'
        ) AS promoter_document,
        m.name AS market_name,
        m.region,
        m.department,
        m.province,
        m.district
      FROM assigned_promoters ap
      LEFT JOIN tasting_movements tm ON tm.promoter_id = ap.promoter_id
      LEFT JOIN public.users u ON u.id = ap.promoter_id
      LEFT JOIN public.markets m ON m.id = ap.market_id
      WHERE UPPER(COALESCE(u.name, '')) NOT LIKE '%${EXCLUDED_PROMOTER_NAME}%'
        AND REGEXP_REPLACE(COALESCE(
          to_jsonb(u)->>'dni',
          to_jsonb(u)->>'document',
          to_jsonb(u)->>'documentNumber',
          to_jsonb(u)->>'document_number',
          to_jsonb(u)->>'numeroDocumento',
          to_jsonb(u)->>'documento',
          NULLIF(ap.promoter_id, '')
        ), '[^0-9]', '', 'g') <> '${EXCLUDED_PROMOTER_DNI}'
      ORDER BY u.name
    `),
  ]);

  const canjesUsedByMarket = new Map();
  const canjeProductUsedByMarket = new Map();
  const canjeProductUsedByPromoter = new Map();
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
    canjesUsedByMarket.set(marketId, (canjesUsedByMarket.get(marketId) ?? 0) + canjeUnits);
    addCanjeProductUsage(
      canjeProductUsedByMarket,
      marketId,
      canjeProductUsage(
        data.redemptionComponents || data.canjeComponents,
        firstText(data, ['bonus', 'bonificacion']),
        operations,
         data.redemptionItems,
      ),
    );
    const promoterId = firstText(data, ['promoterId']) || String(row.promoter_id || '');
    addCanjeProductUsage(
      canjeProductUsedByPromoter,
      promoterId,
      canjeProductUsage(
        data.redemptionComponents || data.canjeComponents,
        firstText(data, ['bonus', 'bonificacion']),
        operations,
         data.redemptionItems,
      ),
    );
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
      rolPromotor: row.promoter_role || firstText(data, ['promoterRole', 'rolPromotor']),
      cliente: row.client_name || clientId || 'Sin dato',
      categoriaCliente: row.client_category_name || 'Sin categoría',
      mercado: row.market_name || marketId || 'Sin dato',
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
      detalleCanjesRealizados: Object.entries(canjeProductUsage(data.redemptionComponents || data.canjeComponents, firstText(data, ['bonus', 'bonificacion']), operations, data.redemptionItems)).map(([name, value]) => `${name}: ${value}`).join(' · '),
      estado: String(firstText(data, ['status', 'estado']) || row.status || ''),
      fotoBoleta: receiptPhoto ? `/api/dashboard/photo/${saleId}?kind=boleta` : '',
      fotoCanje: exchangePhoto ? `/api/dashboard/photo/${saleId}?kind=canje` : '',
    });
  });

  const tastingActivityByMarket = new Map();
  const tastingActivityByPromoter = new Map();
  closuresResult.rows.forEach((row) => {
    const activity = {
      units: numberValue(row.tasting_used),
      contacts: numberValue(row.contacts, numberValue(row.tasting_used) * DEGUSTATION_CONTACTS_PER_UNIT),
    };
    const marketActivity = tastingActivityByMarket.get(row.market_id) || { units: 0, contacts: 0 };
    marketActivity.units += activity.units;
    marketActivity.contacts += activity.contacts;
    tastingActivityByMarket.set(row.market_id, marketActivity);
    if (row.promoter_id) {
      const promoterActivity = tastingActivityByPromoter.get(row.promoter_id) || { units: 0, contacts: 0 };
      promoterActivity.units += activity.units;
      promoterActivity.contacts += activity.contacts;
      tastingActivityByPromoter.set(row.promoter_id, promoterActivity);
    }
  });

  const personalAssignments = new Map();
  personalCanjeResult.rows.forEach((row) => {
    const promoterId = String(row.promoter_id || '');
    if (!promoterId || isExcludedPromoter({
      id: promoterId,
      name: row.promoter_name || '',
      profile: { documentNumber: row.promoter_document },
    })) return;
    const movement = { ...row, itemId: row.item_id, quantity: row.quantity };
    const updatedAt = String(row.updated_at || '');
    Object.entries(canjeAdjustmentProductQuantities(movement)).forEach(([product, assigned]) => {
      if (!assigned) return;
      const key = `${promoterId}|${product}`;
      const current = personalAssignments.get(key) || {
        promoterId,
        product,
        assigned: 0,
        updatedAt: '',
        promoterName: row.promoter_name,
        promoterRole: row.promoter_role,
        promoterDocument: row.promoter_document,
        market: {
          name: row.market_name,
          region: row.region,
          department: row.department,
          province: row.province,
          district: row.district,
        },
      };
      current.assigned += assigned;
      if (updatedAt > current.updatedAt) current.updatedAt = updatedAt;
      personalAssignments.set(key, current);
    });
  });
  if (personalAssignments.size) {
    salesResult.rows.forEach((row) => {
      const promoterId = firstText(row.data, ['promoterId']) || String(row.promoter_id || '');
      Object.entries(canjeProductUsedByPromoter.get(promoterId) || {}).forEach(([product, used]) => {
        const key = `${promoterId}|${product}`;
        if (used > 0 && !personalAssignments.has(key)) personalAssignments.set(key, {
          promoterId, product, assigned: 0, updatedAt: '',
          promoterName: row.promoter_name, promoterRole: row.promoter_role,
          market: { name: row.market_name, region: row.region, department: row.department, province: row.province, district: row.district },
        });
      });
    });
  }
  const personalStockRows = [...personalAssignments.values()].map((assignment) => personalCanjeStockRow({
    promoterId: assignment.promoterId,
    promoter: assignment.promoterName,
    role: assignment.promoterRole,
    product: assignment.product,
    assigned: assignment.assigned,
    used: canjeProductUsedByPromoter.get(assignment.promoterId)?.[assignment.product] || 0,
    updatedAt: assignment.updatedAt,
    market: assignment.market,
  }));

  const personalTastingStockRows = promoterTastingResult.rows.filter((row) => !isExcludedPromoter({
    id: String(row.promoter_id || ''),
    name: row.promoter_name || '',
    profile: { documentNumber: row.promoter_document },
  })).map((row) => personalTastingStockRow({
    promoterId: String(row.promoter_id || ''),
    promoter: row.promoter_name,
    role: row.promoter_role,
    adjustments: row.adjustments,
    used: row.used,
    contacts: tastingActivityByPromoter.get(String(row.promoter_id || ''))?.contacts || 0,
    updatedAt: row.updated_at,
    market: {
      name: row.market_name,
      region: row.region,
      department: row.department,
      province: row.province,
      district: row.district,
    },
  }));

  const tastingStockRows = inventoryResult.rows.map((row) => {
    const tastingRemaining = numberValue(row.tasting_stock);
    const tastingActivity = tastingActivityByMarket.get(row.market_id) || { units: 0, contacts: 0 };
    return blankSalesRow({
      codigoVenta: `inventario-degustacion-${row.market_id}`,
      fecha: dateOnly(row.updated_at),
      mercado: row.market_name || String(row.market_id || 'Sin dato'),
      region: row.region || '',
      departamento: row.department || '',
      provincia: row.province || '',
      distrito: row.district || '',
      tipo: 'INVENTARIO_DEGUSTACION',
      stockDegustacionEntregado: tastingRemaining + tastingActivity.units,
      stockDegustacionUtilizada: tastingActivity.units,
      degustacionUtilizada: tastingActivity.contacts,
      stockDegustacionRestante: tastingRemaining,
      estado: 'SINCRONIZADO',
    });
  });

  const legacyCanjeStockRows = inventoryResult.rows.flatMap((row) => {
    const assignedRedemptionStock = row.redemption_stock && typeof row.redemption_stock === 'object'
      ? row.redemption_stock
      : {};
    return marketCanjeStockRows({
      marketId: row.market_id, assignedStock: assignedRedemptionStock,
      usage: canjeProductUsedByMarket.get(row.market_id), updatedAt: row.updated_at,
      market: { name: row.market_name, region: row.region, department: row.department, province: row.province, district: row.district },
    });
  });
  const stockRows = [
    ...(personalStockRows.length ? personalStockRows : legacyCanjeStockRows),
    ...(personalTastingStockRows.length ? personalTastingStockRows : tastingStockRows),
  ];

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
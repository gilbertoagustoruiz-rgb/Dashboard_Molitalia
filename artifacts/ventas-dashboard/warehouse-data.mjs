import { tastingContacts } from './tasting-rules.mjs';

const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
export const sourceRecord = (row = {}) => ({ ...row, ...(row.data || {}) });
const activeMovements = (rows) => rows.map(sourceRecord).filter((row) => !['ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO'].includes(String(row.status || '').toUpperCase()));
const CANJE_KINDS = ['CANJE', 'SALIDA_CANJE', 'REGULARIZACION_CANJE'];
const TASTING_KINDS = ['DEGUSTACION', 'SALIDA_DEGUSTACION', 'REGULARIZACION_DEGUSTACION', 'AJUSTE_DEGUSTACION'];
const USAGE_KINDS = new Set([...CANJE_KINDS, ...TASTING_KINDS]);
const movementField = (movement, camelCase, snakeCase) => String(movement[camelCase] || movement[snakeCase] || '').trim();
function netActiveMovements(rows) {
  const movements = activeMovements(rows);
  const movementsById = new Map(movements
    .map((movement) => [String(movement.id || '').trim(), movement])
    .filter(([id]) => id));
  const restoredById = new Map();

  movements.forEach((restoration) => {
    if (String(restoration.kind || '').toUpperCase() !== 'RESTAURACION') return;
    const restoredId = String(restoration.restoresMovementId || restoration.restores_movement_id || '').trim();
    const original = movementsById.get(restoredId);
    if (!original || !USAGE_KINDS.has(String(original.kind || '').toUpperCase())) return;
    const sameWarehouse = movementField(original, 'warehouseId', 'warehouse_id') === movementField(restoration, 'warehouseId', 'warehouse_id');
    const sameItem = movementField(original, 'itemId', 'item_id') === movementField(restoration, 'itemId', 'item_id');
    if (!sameWarehouse || !sameItem) return;
    restoredById.set(restoredId, (restoredById.get(restoredId) || 0) + Math.abs(number(restoration.quantity)));
  });

  return movements.flatMap((movement) => {
    const kind = String(movement.kind || '').toUpperCase();
    if (kind === 'RESTAURACION') return [];
    if (!USAGE_KINDS.has(kind)) return [movement];
    const restored = restoredById.get(String(movement.id || '').trim()) || 0;
    if (!restored) return [movement];
    const remaining = Math.max(0, Math.abs(number(movement.quantity)) - restored);
    return remaining > 0 ? [{ ...movement, quantity: remaining }] : [];
  });
}
const reportInitialStock = (warehouse, moves, product) => {
  const stock = warehouse.stock || {};
  if (!Object.hasOwn(stock, product)) return null;
  return number(stock[product]) + moves.reduce((sum, move) =>
    sum + (TASTING_KINDS.includes(String(move.kind || '').toUpperCase()) ? Math.abs(number(move.quantity)) : 0), 0);
};

// Warehouse stock is already the resulting balance. Never subtract sales again
// or add the old personal inventories to these balances.
export function buildWarehouseStockRows(warehouseRows, movementRows, marketRows, contactsByMarket = new Map(), createRow = (row) => row) {
  const markets = marketRows.map(sourceRecord);
  const movements = netActiveMovements(movementRows);
  return warehouseRows.flatMap((record) => {
    const warehouse = sourceRecord(record);
    const id = String(warehouse.id);
    const linkedMarkets = markets.filter((market) => String(market.warehouseId || market.warehouse_id || '') === id);
    const activity = movements.filter((movement) => String(movement.warehouseId || movement.warehouse_id || '') === id);
    const stock = warehouse.stock && typeof warehouse.stock === 'object' ? warehouse.stock : {};
    return Object.entries(stock).map(([product, balance]) => {
      const itemMoves = activity.filter((movement) => String(movement.itemId || movement.item_id || '') === product);
      const consumption = (kinds) => itemMoves.reduce((total, movement) => {
        const kind = String(movement.kind || '').toUpperCase();
        return total + (kinds.includes(kind) ? Math.abs(number(movement.quantity)) : 0);
      }, 0);
      const canjeUsed = consumption(['CANJE', 'SALIDA_CANJE', 'REGULARIZACION_CANJE']);
      const tastingUsed = consumption(TASTING_KINDS);
      const tasting = /^PANETON_/.test(product);
      return createRow({
        codigoVenta: `almacen-${id}-${product}`, fecha: String(warehouse.updatedAt || warehouse.updated_at || '').slice(0, 10),
        almacenId: id, almacen: warehouse.name || id, mercadosAlmacen: linkedMarkets.map((market) => market.name),
        mercado: '', promotor: '', cliente: '', categoriaCliente: 'Sin categoría',
        region: warehouse.region || '', departamento: warehouse.department || '',
        provincia: warehouse.province || '', distrito: warehouse.district || '',
        tipo: tasting ? 'ALMACEN_DEGUSTACION' : 'ALMACEN_CANJE', producto: product,
        saldoAlmacen: number(balance),
        consumoCanjeAlmacen: canjeUsed, consumoDegustacionAlmacen: tastingUsed,
        // Contacts are calculated from physical usage, not session closure leads.
        canjesRealizados: canjeUsed, stockCanjesRestante: tasting ? 0 : number(balance),
        stockDegustacionUtilizada: tasting ? tastingUsed : 0,
        stockDegustacionRestante: tasting ? number(balance) : 0,
        degustacionUtilizada: tasting ? tastingContacts(tastingUsed, product) : 0,
        estado: warehouse.status || 'SINCRONIZADO',
      });
    });
  });
}

export function buildMarketTastingRows(warehouseRows, marketRows, movementRows = []) {
  const warehouses = new Map(warehouseRows.map(sourceRecord).map((warehouse) => [String(warehouse.id || ''), warehouse]));
  const markets = new Map(marketRows.map(sourceRecord).map((market) => [String(market.id || ''), market]));
  const movements = netActiveMovements(movementRows);
  const groups = new Map();
  for (const move of movements) {
    const productId = String(move.itemId || move.item_id || '');
    if (!['PANETON_900G', 'PANETON_85G'].includes(productId) || !TASTING_KINDS.includes(String(move.kind || '').toUpperCase())) continue;
    const units = Math.abs(number(move.quantity));
    if (!units) continue;
    // Only the movement's explicit market is authoritative; no current assignment fallback.
    const marketId = String(move.marketId || move.market_id || '');
    const warehouseId = String(move.warehouseId || move.warehouse_id || '');
    const market = markets.get(marketId) || {};
    const warehouse = warehouses.get(warehouseId) || {};
    const key = [warehouseId, marketId, productId].join('\u001f');
    const row = groups.get(key) || {
      marketId: marketId || '__sin_mercado__',
      region: market.region || warehouse.region || 'Sin dato',
      city: market.province || market.district || market.city || warehouse.province || 'Sin dato',
      market: market.name || (marketId ? 'Mercado no registrado' : 'Sin mercado registrado'),
      warehouseId,
      warehouse: warehouse.name || warehouseId || 'Sin almacén asociado',
      productId,
      product: productId === 'PANETON_900G' ? 'Panetón 900 g' : 'Panetón 85 g',
      initialStockWarehouse: reportInitialStock(warehouse, movements.filter((item) =>
        String(item.warehouseId || item.warehouse_id || '') === warehouseId
        && String(item.itemId || item.item_id || '') === productId), productId),
      contactsExpected: 0,
      panetonesUsed: 0,
    };
    row.panetonesUsed += units;
    row.contactsExpected = tastingContacts(row.panetonesUsed, productId);
    groups.set(key, row);
  }
  return [...groups.values()].sort((left, right) =>
    left.region.localeCompare(right.region, 'es')
      || left.city.localeCompare(right.city, 'es')
      || left.warehouse.localeCompare(right.warehouse, 'es')
      || left.productId.localeCompare(right.productId, 'es')
      || left.market.localeCompare(right.market, 'es'));
}
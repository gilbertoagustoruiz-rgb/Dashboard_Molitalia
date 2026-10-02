const number = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
export const sourceRecord = (row = {}) => ({ ...row, ...(row.data || {}) });

// Warehouse stock is already the resulting balance. Never subtract sales again
// or add the old personal inventories to these balances.
export function buildWarehouseStockRows(warehouseRows, movementRows, marketRows, contactsByMarket = new Map(), createRow = (row) => row) {
  const markets = marketRows.map(sourceRecord);
  const movements = movementRows.map(sourceRecord).filter((row) => !['ANULADA', 'ANULADO', 'CANCELADA', 'CANCELADO'].includes(String(row.status || '').toUpperCase()));
  return warehouseRows.flatMap((record) => {
    const warehouse = sourceRecord(record);
    const id = String(warehouse.id);
    const linkedMarkets = markets.filter((market) => String(market.warehouseId || market.warehouse_id || '') === id);
    const contacts = linkedMarkets.reduce((total, market) => total + number(contactsByMarket.get(String(market.id))?.contacts), 0);
    const activity = movements.filter((movement) => String(movement.warehouseId || movement.warehouse_id || '') === id);
    const stock = warehouse.stock && typeof warehouse.stock === 'object' ? warehouse.stock : {};
    return Object.entries(stock).map(([product, balance]) => {
      const itemMoves = activity.filter((movement) => String(movement.itemId || movement.item_id || '') === product);
      const consumption = (kinds) => itemMoves.reduce((total, movement) => {
        const kind = String(movement.kind || '').toUpperCase();
        return total + (kinds.includes(kind) ? Math.abs(number(movement.quantity)) : 0);
      }, 0);
      const canjeUsed = consumption(['CANJE', 'SALIDA_CANJE', 'REGULARIZACION_CANJE']);
      const tastingUsed = consumption(['DEGUSTACION', 'SALIDA_DEGUSTACION', 'REGULARIZACION_DEGUSTACION']);
      const tasting = /^PANETON_/.test(product);
      return createRow({
        codigoVenta: `almacen-${id}-${product}`, fecha: String(warehouse.updatedAt || warehouse.updated_at || '').slice(0, 10),
        almacenId: id, almacen: warehouse.name || id, mercadosAlmacen: linkedMarkets.map((market) => market.name),
        mercado: '', promotor: '', cliente: '', categoriaCliente: 'Sin categoría',
        region: warehouse.region || '', departamento: warehouse.department || '',
        provincia: warehouse.province || '', distrito: warehouse.district || '',
        tipo: tasting ? 'ALMACEN_DEGUSTACION' : 'ALMACEN_CANJE', producto: product,
        saldoAlmacen: number(balance), consumoCanjeAlmacen: canjeUsed, consumoDegustacionAlmacen: tastingUsed,
        // Compatibility with existing expected-contact views; there is no assigned
        // promoter stock in this model. Only 900g panetones have the 80-contact rule.
        canjesRealizados: canjeUsed, stockCanjesRestante: tasting ? 0 : number(balance),
        stockDegustacionUtilizada: product === 'PANETON_900G' ? tastingUsed : 0,
        stockDegustacionRestante: tasting ? number(balance) : 0,
        degustacionUtilizada: product === 'PANETON_900G' ? contacts : 0,
        estado: warehouse.status || 'SINCRONIZADO',
      });
    });
  });
}
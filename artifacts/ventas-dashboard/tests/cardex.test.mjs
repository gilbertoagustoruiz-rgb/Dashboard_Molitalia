import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { canjeProductUsage } from '../live-data.mjs';
import { deriveDashboard, tastingStockUsed, parseWorkbook, emptyFilters, filterRows, filterWarehouseStockRows } from '../src/lib/sales.ts';
import { buildMarketTastingRows, buildWarehouseStockRows } from '../warehouse-data.mjs';

const sale = (overrides = {}) => ({
  codigoVenta: 'test', fecha: '2026-10-02', promotor: 'Test', rolPromotor: '',
  cliente: '', categoriaCliente: '', mercado: 'Test', region: 'Test', departamento: '',
  provincia: 'Test', distrito: '', tipo: 'ASIGNACION_DEGUSTACION', producto: 'Panetón',
  unidadesPorMarca: '', montoUnitario: 0, unidadesTotales: 0, peso: 0, ingresoTotal: 0,
  bonificacion: '', numeroCanjes: 0, comentario: '', stockDegustacionEntregado: 50,
  degustacionUtilizada: 240, stockDegustacionRestante: 47, canjesEntregados: 0,
  canjesRealizados: 0, stockCanjesRestante: 0, detalleStockCanjesRestante: '', estado: '',
  ...overrides,
});

test('explicit redemption totals are not multiplied by the operation count', () => {
  assert.equal(canjeProductUsage(null, '1 UN AVENA', 2, { AVENA: 2 }).AVENA, 2);
});
test('explicit zero deliveries do not fall back to the bonus label', () => {
  assert.deepEqual(canjeProductUsage(null, '24 UN AVENA + 10 UN SPAGUETTI', 1, { AVENA: 0, SPAGHETTI: 0 }),
    { AVENA: 0, SPAGHETTI: 0, BATEA: 0, MANDIL: 0 });
});
test('older sales still use mechanics and operation counts', () => {
  assert.deepEqual(canjeProductUsage(null, '3 UN AVENA + 1 UN SPAGUETTI', 2),
    { AVENA: 6, SPAGHETTI: 2, BATEA: 0, MANDIL: 0 });
});
test('physical tasting movement units take priority over registered contacts', () => {
  assert.equal(tastingStockUsed(sale({ stockDegustacionUtilizada: 10 })), 10);
  assert.equal(tastingStockUsed(sale({ stockDegustacionUtilizada: 0 })), 0);
  assert.equal(tastingStockUsed(sale()), 3);
});
test('stock summaries and territorial outflows never add contacts as physical units', () => {
  const d = deriveDashboard([], [sale({ stockDegustacionUtilizada: 3 })]);
  assert.equal(d.stock[0].utilizado, 3);
  assert.equal(d.regionalStock[0].salidasTotales, 3);
  assert.equal(d.degustacionKardex[0].degustacionUtilizada, 240);
  assert.equal(d.degustacionKardex[0].degustacionStockUtilizada, 3);
  assert.equal(d.metrics.registros, 0);
});
function workbookBuffer(record) {
  const w = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(w, XLSX.utils.json_to_sheet([record]), 'Datos');
  return XLSX.write(w, { type: 'array', bookType: 'xlsx' });
}
test('older Excel without the optional physical-consumption column still loads', () => {
  const [row] = parseWorkbook(workbookBuffer(sale()));
  assert.equal(row.stockDegustacionUtilizada, undefined);
});
test('Excel physical-consumption column is parsed as a number', () => {
  const [row] = parseWorkbook(workbookBuffer(sale({ stockDegustacionUtilizada: '12' })));
  assert.equal(row.stockDegustacionUtilizada, 12);
});
test('historical Excel without client category is kept unattributed', () => {
  const record = sale();
  delete record.categoriaCliente;
  const [row] = parseWorkbook(workbookBuffer(record));
  assert.equal(row.categoriaCliente, 'Sin categoría');
});
test('warehouse balances are authoritative: corrections and sales are not deducted again', () => {
  const rows = buildWarehouseStockRows([
    { id: 'W1', name: 'Trujillo', stock: { AVENA: 500 }, data: { stock: { AVENA: 109, PANETON_900G: 10, PANETON_85G: 18 } } },
  ], [
    { warehouse_id: 'W1', kind: 'REGULARIZACION_CANJE', item_id: 'AVENA', quantity: -111 },
    { warehouse_id: 'W1', kind: 'REGULARIZACION_DEGUSTACION', item_id: 'PANETON_900G', quantity: -8 },
    { warehouse_id: 'W1', kind: 'CORRECCION_IMPORTACION', data: { stock: { AVENA: 220 } } },
  ], [
    { id: 'M1', name: 'La Hermelinda', data: { warehouseId: 'W1' } },
    { id: 'M2', name: 'Palermo', data: { warehouseId: 'W1' } },
  ], new Map([['M1', { contacts: 160 }], ['M2', { contacts: 80 }]]));
  assert.equal(rows.length, 3);
  assert.equal(rows[0].saldoAlmacen, 109);
  assert.equal(rows[0].consumoCanjeAlmacen, 111);
  assert.deepEqual(rows[0].mercadosAlmacen, ['La Hermelinda', 'Palermo']);
  assert.equal(rows[1].saldoAlmacen, 10);
  assert.equal(rows[1].stockDegustacionUtilizada, 8);
  assert.equal(rows[1].degustacionUtilizada, 240);
  assert.equal(rows[2].stockDegustacionUtilizada, 0);
  assert.equal(rows[2].degustacionUtilizada, 0);
  assert.equal(rows[0].stockDegustacionEntregado, undefined);
});
test('warehouses without sales remain visible, and zero balance is not replaced', () => {
  const rows = buildWarehouseStockRows([{ id: 'W2', name: 'Huaraz', stock: { AVENA: 0 } }], [], []);
  assert.equal(rows[0].saldoAlmacen, 0);
  assert.equal(rows[0].almacen, 'Huaraz');
});
test('market tasting details show closure contacts and usage without allocating warehouse balances', () => {
  const rows = buildMarketTastingRows([
    { id: 'W1', name: 'Trujillo', stock: { PANETON_900G: 100 } },
  ], [
    { id: 'M1', name: 'La Hermelinda', region: 'Norte', province: 'Trujillo', data: { warehouseId: 'W1' } },
    { id: 'M2', name: 'Palermo', region: 'Norte', province: 'Trujillo', warehouseId: 'W1' },
  ], new Map([
    ['M1', { units: 2, contacts: 80 }],
    ['MISSING', { units: 1, contacts: 0 }],
  ]));
  const hermelinda = rows.find((row) => row.marketId === 'M1');
  const palermo = rows.find((row) => row.marketId === 'M2');
  const missingMarket = rows.find((row) => row.marketId === 'MISSING');
  assert.equal(hermelinda.warehouse, 'Trujillo');
  assert.equal(hermelinda.contactsRegistered, 80);
  assert.equal(hermelinda.panetonesUsed, 2);
  assert.equal(palermo.contactsRegistered, 0);
  assert.equal(palermo.panetonesUsed, 0);
  assert.equal(missingMarket.market, 'Mercado no registrado');
  assert.ok(rows.every((row) => !('stockAssigned' in row)));
});
test('warehouse filter combines with the market stored in each sale', () => {
  const rows = [sale({ almacen: 'TRUJILLO', mercado: 'LA HERMELINDA' }), sale({ almacen: 'TRUJILLO', mercado: 'PALERMO' }), sale({ almacen: 'FIORI', mercado: 'FIORI' })];
  assert.equal(filterRows(rows, { ...emptyFilters, almacen: 'TRUJILLO' }).length, 2);
  assert.equal(filterRows(rows, { ...emptyFilters, almacen: 'TRUJILLO', mercado: 'LA HERMELINDA' }).length, 1);
});
test('market and promoter scope warehouses without allocating their balances to sales', () => {
  const stocks = [sale({ almacenId: 'W1', almacen: 'TRUJILLO', mercadosAlmacen: ['LA HERMELINDA', 'PALERMO'], saldoAlmacen: 109 }), sale({ almacenId: 'W2', almacen: 'FIORI', mercadosAlmacen: ['FIORI'], saldoAlmacen: 950 })];
  const sales = [sale({ almacenId: 'W1', promotor: 'A' }), sale({ almacenId: 'W2', promotor: 'B' })];
  assert.equal(filterWarehouseStockRows(stocks, sales, { ...emptyFilters, mercado: 'LA HERMELINDA' })[0].saldoAlmacen, 109);
  assert.equal(filterWarehouseStockRows(stocks, sales, { ...emptyFilters, promotor: 'A', from: '2099-01-01' })[0].saldoAlmacen, 109);
});
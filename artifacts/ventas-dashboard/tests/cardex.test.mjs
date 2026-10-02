import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { canjeProductUsage } from '../live-data.mjs';
import { deriveDashboard, tastingStockUsed, parseWorkbook } from '../src/lib/sales.ts';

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
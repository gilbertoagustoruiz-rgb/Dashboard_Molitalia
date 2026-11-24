import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import { canjeProductUsage, dateOnly, promoterActiveStatus, promoterCreatedSince, promoterInactiveSince } from '../live-data.mjs';
import { applyProductBrandCatalog, currentLimaDate, deriveBrandManagement, deriveCascadingFilterOptions, deriveDashboard, deriveMechanicSalesByLocation, deriveMechanicsByCity, filterMarketTastingRows, setCascadingFilter, tastingStockUsed, tastingContactsForRow, parseWorkbook, emptyFilters, filterRows, filterWarehouseStockRows, getMechanicName } from '../src/lib/sales.ts';
import { buildMarketTastingRows, buildWarehouseStockRows } from '../warehouse-data.mjs';
import { categoryName } from '../src/lib/category-breakdown.ts';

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

test('customer category Confeti is displayed as Confite', () => {
  assert.equal(categoryName(sale({ categoriaCliente: 'Confeti' })), 'CONFITE');
});

test('live timestamps resolve to the America/Lima calendar date', () => {
  assert.equal(dateOnly('2026-10-05T03:14:00.000Z'), '2026-10-04');
  assert.equal(dateOnly('2026-10-04T03:14:00.000Z'), '2026-10-03');
  assert.equal(dateOnly(new Date('2026-10-05T03:14:00.000Z')), '2026-10-04');
  assert.equal(dateOnly('2026-10-04'), '2026-10-04');
  assert.equal(dateOnly('2026-10-04T23:14:00'), '2026-10-04');
});

test('promoter status recognizes active and inactive source values without guessing unknowns', () => {
  assert.equal(promoterActiveStatus('ACTIVO'), true);
  assert.equal(promoterActiveStatus('INACTIVO'), false);
  assert.equal(promoterActiveStatus(false), false);
  assert.equal(promoterActiveStatus(''), undefined);
  assert.equal(promoterActiveStatus('PENDIENTE'), undefined);
  assert.equal(promoterInactiveSince('INACTIVO', '2026-10-06T17:53:07.144Z'), '2026-10-06');
  assert.equal(promoterInactiveSince('ACTIVO', '2026-10-06T17:53:07.144Z'), undefined);
  assert.equal(promoterCreatedSince('2026-09-09T05:50:28.646Z'), '2026-09-09');
  assert.equal(promoterCreatedSince(''), undefined);
});
test('daily promoter data includes every day of every month with sales', () => {
  const dashboard = deriveDashboard([
    sale({ fecha: '2026-09-09', promotor: 'Promotora 1', provincia: 'Piura', canjesRealizados: 2, ingresoTotal: 50, unidadesTotales: 3 }),
    sale({ fecha: '2026-10-09', promotor: 'Promotora 1', provincia: 'Piura', canjesRealizados: 4, ingresoTotal: 80, unidadesTotales: 5 }),
  ]);
  const dailyRow = dashboard.promotoria.daily.find((item) => item.promotor === 'Promotora 1');
  const today = currentLimaDate();

  assert.equal(dashboard.promotoria.dateRange.from, '2026-09-01');
  assert.equal(dashboard.promotoria.dateRange.to, today);
  assert.equal(dashboard.promotoria.dailyDates.at(-1)?.date, today);
  assert.ok(dashboard.promotoria.dailyDates.every((date) => date.date <= today));
  assert.equal(dailyRow?.canjesPorFecha['2026-09-09'], 2);
  assert.equal(dailyRow?.canjesPorFecha['2026-10-09'], 4);
  assert.equal(dailyRow?.totalCanjes, 6);
});

test('daily promoter summary starts on the first promoter creation date', () => {
  const dashboard = deriveDashboard([
    sale({ fecha: '2026-10-09', promotor: 'Promotora 1', promotorCreadoDesde: '2026-09-12', provincia: 'Piura' }),
  ]);
  assert.equal(dashboard.promotoria.dateRange.from, '2026-09-12');
  assert.equal(dashboard.promotoria.dailyDates[0]?.date, '2026-09-12');
});

test('global operation start remains fixed when promoter rows are filtered', () => {
  const filteredPromoter = sale({ fecha: '2026-10-09', promotor: 'Promotora 2', promotorCreadoDesde: '2026-10-01' });
  const dashboard = deriveDashboard([filteredPromoter], [filteredPromoter], '2026-09-12');
  assert.equal(dashboard.promotoria.dateRange.from, '2026-09-12');
});

test('daily promoter summary keeps different markets separate for the same person', () => {
  const dashboard = deriveDashboard([
    sale({ codigoVenta: 'market-1', promotor: 'Promotora 1', provincia: 'Piura', mercado: 'Mercado A', fecha: '2026-10-09', numeroCanjes: 1 }),
    sale({ codigoVenta: 'market-2', promotor: 'Promotora 1', provincia: 'Piura', mercado: 'Mercado B', fecha: '2026-10-09', numeroCanjes: 2 }),
  ]);
  const rows = dashboard.promotoria.daily.filter((item) => item.promotor === 'Promotora 1');
  assert.deepEqual(rows.map((item) => item.mercado), ['Mercado A', 'Mercado B']);
  assert.equal(rows[0]?.registrosPorFecha['2026-10-09'], 1);
});

const productBrandCatalog = [
  { sku: 'SKU-AVENA', product: 'AVENA CLÁSICA', brand: 'TODINNO' },
  { sku: 'SKU-SPAGUETTI', product: 'SPAGUETTI', brand: 'PASQUALINO' },
  { sku: 'SKU-BATEA', product: 'BATEA', brand: 'COSTA' },
];

test('brand management maps product mix to official brands and allocates revenue by units', () => {
  const rows = applyProductBrandCatalog([sale({
    codigoVenta: 'mixed-brand-sale',
    producto: 'AVENA CLÁSICA | SPAGUETTI',
    unidadesPorMarca: 'AVENA CLÁSICA: 6 · SPAGUETTI: 4',
    unidadesTotales: 10,
    ingresoTotal: 100,
    mercado: 'La Hermelinda',
  })], productBrandCatalog);
  const result = deriveBrandManagement(rows);

  assert.deepEqual(result.brands.map(({ name, unidades, ingresoAsignado }) => ({ name, unidades, ingresoAsignado })), [
    { name: 'TODINNO', unidades: 6, ingresoAsignado: 60 },
    { name: 'PASQUALINO', unidades: 4, ingresoAsignado: 40 },
  ]);
  assert.equal(result.totals.registros, 1);
  assert.equal(result.totals.marketCount, 1);
  assert.equal(result.totals.unidades, 10);
  assert.equal(result.totals.ingresoAsignado, 100);
  assert.equal(result.markets.length, 2);
});

test('brand filter only shows the selected brand from a mixed sale', () => {
  const rows = applyProductBrandCatalog([sale({
    codigoVenta: 'mixed-pasqualino-costa-sale',
    producto: 'SPAGUETTI | BATEA',
    unidadesPorMarca: 'SPAGUETTI: 6 · BATEA: 4',
    unidadesTotales: 10,
    ingresoTotal: 100,
    mercado: 'Palermo',
  })], productBrandCatalog);
  const filteredRows = filterRows(rows, { ...emptyFilters, marca: 'PASQUALINO' });
  const result = deriveBrandManagement(filteredRows, 'PASQUALINO');

  assert.deepEqual(result.brands.map(({ name, unidades, ingresoAsignado }) => ({ name, unidades, ingresoAsignado })), [
    { name: 'PASQUALINO', unidades: 6, ingresoAsignado: 60 },
  ]);
  assert.deepEqual(result.markets.map(({ marca, mercado, unidades }) => ({ marca, mercado, unidades })), [
    { marca: 'PASQUALINO', mercado: 'Palermo', unidades: 6 },
  ]);
  assert.equal(result.totals.unidades, 6);
});

test('product labels are not treated as brands when the catalog has no match', () => {
  const rows = applyProductBrandCatalog([sale({
    codigoVenta: 'unknown-product-brand',
    producto: 'AVENA CLÁSICA',
    unidadesPorMarca: 'AVENA CLÁSICA: 5',
    unidadesTotales: 5,
    ingresoTotal: 75,
  })], []);
  const result = deriveBrandManagement(rows);

  assert.deepEqual(result.brands, []);
  assert.equal(result.unattributed.unidades, 5);
  assert.equal(result.unattributed.ingreso, 75);
});

test('product bundles with catalog naming variations still resolve to their catalog brand', () => {
  const rows = applyProductBrandCatalog([sale({
    producto: 'TODINNO BOLSA 900 + TODINNITO B 85',
    unidadesPorMarca: 'TODINNO BOLSA 900 + TODINNITO B 85: 3',
    unidadesTotales: 3,
  })], [
    { sku: '801203', product: 'PANETON TODINNO 900 GR BOLSA + TODINNITO', brand: 'TODINNO' },
    { sku: '801201', product: 'TODINNITO 85GR', brand: 'TODINNO' },
    { sku: '800891', product: 'PANETÓN TODINNO + TODINNITO', brand: 'TODINNO' },
  ]);

  assert.deepEqual(rows[0].brandUnits, { TODINNO: 3 });
});

test('brand chart and filter use catalog brands while product labels remain separate', () => {
  const rows = applyProductBrandCatalog([sale({
    producto: 'AVENA CLÁSICA | SPAGUETTI',
    unidadesPorMarca: 'AVENA CLÁSICA: 6 · SPAGUETTI: 4',
    unidadesTotales: 10,
    ingresoTotal: 100,
  })], productBrandCatalog);

  assert.deepEqual(deriveDashboard(rows).brands.map(({ name }) => name), ['TODINNO', 'PASQUALINO']);
  assert.equal(filterRows(rows, { ...emptyFilters, marca: 'TODINNO' }).length, 1);
  assert.equal(filterRows(rows, { ...emptyFilters, marca: 'AVENA CLÁSICA' }).length, 0);
});

test('presentation chart prefers explicit packaging and applies the requested brand defaults only when named', () => {
  const rows = [
    sale({
      codigoVenta: 'presentation-box',
      producto: 'TODINNO CAJA 900',
      unidadesPorMarca: 'TODINNO CAJA 900: 5',
      unidadesTotales: 5,
    }),
    sale({
      codigoVenta: 'presentation-bag',
      producto: 'TODINNO BOLSA 900',
      unidadesPorMarca: 'TODINNO BOLSA 900: 7',
      unidadesTotales: 7,
    }),
    sale({
      codigoVenta: 'presentation-tin',
      producto: 'TODINNO LATA 900',
      unidadesPorMarca: 'TODINNO LATA 900: 3',
      unidadesTotales: 3,
    }),
    sale({
      codigoVenta: 'presentation-row-label',
      producto: 'PANETON BOLSA 900',
      unidadesPorMarca: 'TODINNO: 2',
      unidadesTotales: 2,
    }),
    sale({
      codigoVenta: 'presentation-brand-todinno',
      producto: 'TODINNO',
      unidadesPorMarca: 'TODINNO: 2',
      unidadesTotales: 2,
    }),
    sale({
      codigoVenta: 'presentation-brand-costa',
      producto: 'COSTA',
      unidadesPorMarca: 'COSTA: 6',
      unidadesTotales: 6,
    }),
    sale({
      codigoVenta: 'presentation-brand-pasqualino',
      producto: 'PASQUALINO',
      unidadesPorMarca: 'PASQUALINO: 3',
      unidadesTotales: 3,
    }),
    sale({
      codigoVenta: 'presentation-todinno-combo',
      producto: 'PANETON TODINNO + TODINNITO',
      unidadesPorMarca: 'PANETON TODINNO + TODINNITO: 6',
      unidadesTotales: 6,
    }),
    sale({
      codigoVenta: 'presentation-product-from-catalog',
      producto: 'AVENA CLASICA',
      unidadesPorMarca: 'AVENA CLASICA: 9',
      unidadesTotales: 9,
      brandUnits: { TODINNO: 9 },
    }),
    sale({
      codigoVenta: 'presentation-ambiguous-package',
      producto: 'TODINNO CAJA + BOLSA',
      unidadesPorMarca: 'TODINNO CAJA + BOLSA: 4',
      unidadesTotales: 4,
    }),
    sale({
      codigoVenta: 'presentation-ambiguous-brand',
      producto: 'TODINNO + COSTA',
      unidadesPorMarca: 'TODINNO + COSTA: 8',
      unidadesTotales: 8,
    }),
  ];

  assert.deepEqual(deriveDashboard(rows).presentations, [
    { name: 'CAJA', unidades: 13, registros: 3 },
    { name: 'BOLSA', unidades: 18, registros: 4 },
    { name: 'LATA', unidades: 3, registros: 1 },
  ]);
});

test('brand management does not treat generic sale labels as brands', () => {
  const result = deriveBrandManagement([sale({
    codigoVenta: 'unattributed-sale',
    producto: 'Venta registrada',
    unidadesPorMarca: '',
    unidadesTotales: 8,
    ingresoTotal: 200,
  })]);

  assert.deepEqual(result.brands, []);
  assert.equal(result.unattributed.unidades, 8);
  assert.equal(result.unattributed.ingreso, 200);
  assert.equal(result.unattributed.registros, 1);
});

test('brand management keeps generic units and revenue unattributed in a mixed record', () => {
  const rows = applyProductBrandCatalog([sale({
    codigoVenta: 'partially-attributed-sale',
    producto: 'AVENA CLÁSICA | Producto sin catálogo',
    unidadesPorMarca: 'AVENA CLÁSICA: 6 · Producto sin catálogo: 4',
    unidadesTotales: 10,
    ingresoTotal: 100,
  })], productBrandCatalog);
  const result = deriveBrandManagement(rows);

  assert.deepEqual(result.brands.map(({ name, unidades, ingresoAsignado }) => ({ name, unidades, ingresoAsignado })), [
    { name: 'TODINNO', unidades: 6, ingresoAsignado: 60 },
  ]);
  assert.equal(result.totals.registros, 1);
  assert.equal(result.unattributed.unidades, 4);
  assert.equal(result.unattributed.ingreso, 40);
  assert.equal(result.unattributed.registros, 1);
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
test('all promotion scales and their apron or basin variants are identified separately', () => {
  const cases = [
    ['2 UN AVENA CLÁSICA', 'ESCALA 1 — 2 UN AVENA CLÁSICA'],
    ['1 UN AVENA CLÁSICA', 'ESCALA 2 — 1 UN AVENA CLÁSICA'],
    ['3 UN AVENA CLÁSICA + 1 UN SPAGUETTI', 'ESCALA 3 — 3 UN AVENA CLÁSICA + 1 UN SPAGUETTI'],
    ['12 UN AVENA CLÁSICA + 3 UN SPAGUETTI', 'ESCALA 4 — 12 UN AVENA CLÁSICA + 3 UN SPAGUETTI'],
    ['24 UN AVENA CLÁSICA + 10 UN SPAGUETTI', 'ESCALA 5 — 24 UN AVENA CLÁSICA + 10 UN SPAGUETTI'],
    ['24 UN AVENA CLÁSICA + 10 UN SPAGUETTI + 1 MANDIL', 'ESCALA 5 + MANDIL — 24 UN AVENA CLÁSICA + 10 UN SPAGUETTI + 1 MANDIL'],
    ['24 UN AVENA CLÁSICA + 10 UN SPAGUETTI + 1 BATEA', 'ESCALA 5 + BATEA — 24 UN AVENA CLÁSICA + 10 UN SPAGUETTI + 1 BATEA'],
    ['144 UN AVENA CLÁSICA + 100 UN SPAGUETTI', 'ESCALA 6 — 144 UN AVENA CLÁSICA + 100 UN SPAGUETTI'],
    ['144 UN AVENA CLÁSICA + 100 UN SPAGUETTI + 4 MANDILES', 'ESCALA 6 + MANDIL — 144 UN AVENA CLÁSICA + 100 UN SPAGUETTI + 4 MANDILES'],
    ['144 UN AVENA CLÁSICA + 100 UN SPAGUETTI + 4 BATEAS', 'ESCALA 6 + BATEA — 144 UN AVENA CLÁSICA + 100 UN SPAGUETTI + 4 BATEAS'],
  ];

  cases.forEach(([bonificacion, expected]) => {
    assert.equal(getMechanicName(sale({ bonificacion })), expected);
  });
  assert.equal(getMechanicName(sale({ bonificacion: '144 UN AVENA + 100 UN SPAGUETTI + 4 MANDILES + 4 BATEAS' })), '');
});

test('scale 6 multiples remain separate from scale 6 apron variants', () => {
  const rows = [
    sale({
      codigoVenta: 'base-mechanic',
      provincia: 'Lima',
      bonificacion: '144 UN AVENA CLÁSICA + 100 UN SPAGUETTI',
      numeroCanjes: 2,
      unidadesTotales: 244,
      brandUnits: { TODINNO: 144, PASQUALINO: 100 },
    }),
    sale({
      codigoVenta: 'multiplied-mechanic',
      provincia: 'Lima',
      bonificacion: '288 UN AVENA CLÁSICA + 200 UN SPAGUETTI',
      numeroCanjes: 3,
      unidadesTotales: 488,
      brandUnits: { TODINNO: 288, PASQUALINO: 200 },
    }),
    sale({
      codigoVenta: 'larger-mechanic-with-bonus',
      provincia: 'Lima',
      bonificacion: '288 UN AVENA CLÁSICA + 200 UN SPAGUETTI + 8 MANDILES',
      numeroCanjes: 1,
      unidadesTotales: 496,
      brandUnits: { TODINNO: 288, PASQUALINO: 200, COSTA: 8 },
    }),
  ];
  const [city] = deriveMechanicsByCity(rows);

  assert.equal(city.mechanics.length, 2);
  assert.equal(city.mechanics[0].name, 'ESCALA 6 — 144 UN AVENA CLÁSICA + 100 UN SPAGUETTI');
  assert.equal(city.mechanics[0].canjes, 5);
  assert.equal(city.mechanics[0].brandUnits.TODINNO, 432);
  assert.equal(city.mechanics[0].brandUnits.PASQUALINO, 300);
  assert.equal(city.mechanics[1].name, 'ESCALA 6 + MANDIL — 144 UN AVENA CLÁSICA + 100 UN SPAGUETTI + 4 MANDILES');
  assert.equal(city.mechanics[1].canjes, 1);
  assert.equal(city.mechanics[1].brandUnits.TODINNO, 288);
  assert.equal(city.mechanics[1].brandUnits.PASQUALINO, 200);
  assert.equal(city.mechanics[1].brandUnits.COSTA, 8);
});

test('executive mechanic sales aggregate by scale, city, and market', () => {
  const rows = [
    sale({ bonificacion: '2 UN AVENA CLÁSICA', provincia: 'Lima', categoriaCliente: 'ABARROTES', mercado: 'Mercado Norte', numeroCanjes: 2, ingresoTotal: 100, unidadesTotales: 4, peso: 3.6 }),
    sale({ bonificacion: '2 UN AVENA CLÁSICA', provincia: 'Lima', categoriaCliente: 'ABARROTES', mercado: 'Mercado Norte', numeroCanjes: 1, ingresoTotal: 50, unidadesTotales: 2, peso: 1.8 }),
    sale({ bonificacion: '24 UN AVENA + 10 UN SPAGUETTI + 1 MANDIL', provincia: 'Piura', mercado: 'Mercado Sur', numeroCanjes: 1, ingresoTotal: 200, unidadesTotales: 8, peso: 7.2 }),
    sale({ bonificacion: '', provincia: 'Piura', mercado: 'Mercado Sur', numeroCanjes: 20, ingresoTotal: 900, unidadesTotales: 30, peso: 27 }),
  ];

  assert.deepEqual(deriveMechanicSalesByLocation(rows), [
    { escala: 'ESCALA 1', ciudad: 'LIMA ABARROTES', mercado: 'Mercado Norte', canjes: 3, venta: 150, unidades: 6, kilos: 5.4 },
    { escala: 'ESCALA 5 + MANDIL', ciudad: 'Piura', mercado: 'Mercado Sur', canjes: 1, venta: 200, unidades: 8, kilos: 7.2 },
  ]);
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
test('Excel ISO timestamps with a timezone resolve to the America/Lima calendar date', () => {
  const [row] = parseWorkbook(workbookBuffer(sale({ fecha: '2026-10-05T03:14:00.000Z' })));
  assert.equal(row.fecha, '2026-10-04');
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
  assert.equal(rows[1].degustacionUtilizada, 640);
  assert.equal(rows[2].stockDegustacionUtilizada, 0);
  assert.equal(rows[2].degustacionUtilizada, 0);
  assert.equal(rows[0].stockDegustacionEntregado, undefined);
});
test('restoring edited tasting movements removes their usage from warehouse and market totals', () => {
  const warehouses = [{ id: 'W-PIU', name: 'Piura', region: 'Norte', province: 'Piura', stock: { PANETON_85G: 18 } }];
  const markets = [{ id: 'M-PIU', name: 'Piura', region: 'Norte', province: 'Piura', warehouseId: 'W-PIU' }];
  const movements = [
    { id: 'USE-4', warehouse_id: 'W-PIU', market_id: 'M-PIU', item_id: 'PANETON_85G', kind: 'DEGUSTACION', quantity: -4 },
    { id: 'USE-1', warehouse_id: 'W-PIU', market_id: 'M-PIU', item_id: 'PANETON_85G', kind: 'DEGUSTACION', quantity: -1 },
    { id: 'RESTORE-4', warehouse_id: 'W-PIU', item_id: 'PANETON_85G', kind: 'RESTAURACION', quantity: 4, data: { restoresMovementId: 'USE-4' } },
    { id: 'RESTORE-1', warehouse_id: 'W-PIU', item_id: 'PANETON_85G', kind: 'RESTAURACION', quantity: 1, data: { restoresMovementId: 'USE-1' } },
  ];
  const stockRows = buildWarehouseStockRows(warehouses, movements, markets);
  const tastingRows = buildMarketTastingRows(warehouses, markets, movements);

  assert.equal(stockRows[0].saldoAlmacen, 18);
  assert.equal(stockRows[0].consumoDegustacionAlmacen, 0);
  assert.equal(stockRows[0].stockDegustacionUtilizada, 0);
  assert.deepEqual(tastingRows, []);
});
test('partial movement restorations subtract only the restored quantity', () => {
  const warehouses = [{ id: 'W-PIU', name: 'Piura', stock: { PANETON_85G: 18 } }];
  const markets = [{ id: 'M-PIU', name: 'Piura', warehouseId: 'W-PIU' }];
  const movements = [
    { id: 'USE-5', warehouse_id: 'W-PIU', market_id: 'M-PIU', item_id: 'PANETON_85G', kind: 'AJUSTE_DEGUSTACION', quantity: -5 },
    { id: 'RESTORE-2', warehouse_id: 'W-PIU', item_id: 'PANETON_85G', kind: 'RESTAURACION', quantity: 2, data: { restoresMovementId: 'USE-5' } },
  ];
  const stockRows = buildWarehouseStockRows(warehouses, movements, markets);
  const tastingRows = buildMarketTastingRows(warehouses, markets, movements);

  assert.equal(stockRows[0].consumoDegustacionAlmacen, 3);
  assert.equal(tastingRows[0].panetonesUsed, 3);
  assert.equal(tastingRows[0].initialStockWarehouse, 21);
});
test('AJUSTE_DEGUSTACION is included in stock and market tasting presentation', () => {
  const warehouses = [{ id: 'W1', name: 'Trujillo', province: 'Trujillo', stock: { PANETON_900G: 10, PANETON_85G: 5 } }];
  const markets = [{ id: 'M1', name: 'La Hermelinda', region: 'Norte', province: 'Trujillo', warehouseId: 'W1' }];
  const movements = [
    { id: 'ADJ-900-145', warehouseId: 'W1', marketId: 'M1', itemId: 'PANETON_900G', kind: 'AJUSTE_DEGUSTACION', quantity: -145 },
    { id: 'ADJ-900-1', warehouseId: 'W1', marketId: 'M1', itemId: 'PANETON_900G', kind: 'AJUSTE_DEGUSTACION', quantity: -1 },
    { id: 'ADJ-85-1', warehouseId: 'W1', marketId: 'M1', itemId: 'PANETON_85G', kind: 'AJUSTE_DEGUSTACION', quantity: -1 },
  ];
  const stockRows = buildWarehouseStockRows(warehouses, movements, markets);
  const marketRows = buildMarketTastingRows(warehouses, markets, movements);
  const stock900 = stockRows.find((row) => row.producto === 'PANETON_900G');
  const stock85 = stockRows.find((row) => row.producto === 'PANETON_85G');
  const market900 = marketRows.find((row) => row.productId === 'PANETON_900G');
  const market85 = marketRows.find((row) => row.productId === 'PANETON_85G');

  assert.equal(stock900.stockDegustacionUtilizada, 146);
  assert.equal(stock900.degustacionUtilizada, 11680);
  assert.equal(stock85.stockDegustacionUtilizada, 1);
  assert.equal(stock85.degustacionUtilizada, 10);
  assert.equal(market900.panetonesUsed, 146);
  assert.equal(market900.contactsExpected, 11680);
  assert.equal(market900.initialStockWarehouse, 156);
  assert.equal(market85.panetonesUsed, 1);
  assert.equal(market85.contactsExpected, 10);
  assert.equal(market85.initialStockWarehouse, 6);
});
test('warehouses without sales remain visible, and zero balance is not replaced', () => {
  const rows = buildWarehouseStockRows([{ id: 'W2', name: 'Huaraz', stock: { AVENA: 0 } }], [], []);
  assert.equal(rows[0].saldoAlmacen, 0);
  assert.equal(rows[0].almacen, 'Huaraz');
});
test('market tasting details use warehouse movement markets, not closure leads or current assignments', () => {
  const rows = buildMarketTastingRows([
    { id: 'W1', name: 'Trujillo', stock: { PANETON_900G: 100 } },
  ], [
    { id: 'M1', name: 'La Hermelinda', region: 'Norte', province: 'Trujillo', data: { warehouseId: 'W1' } },
    { id: 'M2', name: 'Palermo', region: 'Norte', province: 'Trujillo', warehouseId: 'W1' },
  ], [
    { warehouse_id: 'W1', item_id: 'PANETON_900G', kind: 'REGULARIZACION_DEGUSTACION', quantity: -2, data: { marketId: 'M1' } },
    { warehouse_id: 'W1', item_id: 'PANETON_900G', kind: 'DEGUSTACION', quantity: -1, data: { marketId: 'MISSING' } },
    { warehouse_id: 'W1', item_id: 'PANETON_900G', kind: 'DEGUSTACION', quantity: -50, status: 'ANULADA', data: { marketId: 'M1' } },
  ]);
  const hermelinda = rows.find((row) => row.marketId === 'M1');
  const palermo = rows.find((row) => row.marketId === 'M2');
  const missingMarket = rows.find((row) => row.marketId === 'MISSING');
  assert.equal(hermelinda.warehouse, 'Trujillo');
  assert.equal(hermelinda.contactsExpected, 160);
  assert.equal(hermelinda.panetonesUsed, 2);
  assert.equal(hermelinda.initialStockWarehouse, 103);
  assert.equal(palermo, undefined); // Only markets with usage are included.
  assert.equal(missingMarket.market, 'Mercado no registrado');
  assert.ok(rows.every((row) => !('stockAssigned' in row)));
});
test('all tasting aggregates use 900g x 80 and 85g x 10 from physical warehouse usage', () => {
  const warehouses = [{ id: 'W1', name: 'Trujillo', stock: { PANETON_900G: 30, PANETON_85G: 18 } }];
  const markets = [{ id: 'M1', name: 'Palermo', warehouseId: 'W1' }];
  const moves = [
    { warehouseId: 'W1', marketId: 'M1', itemId: 'PANETON_900G', kind: 'DEGUSTACION', quantity: -70 },
    { warehouseId: 'W1', marketId: 'M1', itemId: 'PANETON_85G', kind: 'SALIDA_DEGUSTACION', quantity: -2 },
  ];
  const stock = buildWarehouseStockRows(warehouses, moves, markets, new Map(), (row) => sale(row));
  const detail = buildMarketTastingRows(warehouses, markets, moves);
  const dashboard = deriveDashboard([], stock);
  assert.equal(stock.reduce((sum, row) => sum + tastingContactsForRow(row), 0), 5620);
  assert.equal(stock.find((row) => row.producto === 'PANETON_85G').stockDegustacionUtilizada, 2);
  assert.equal(detail.reduce((sum, row) => sum + row.contactsExpected, 0), 5620);
  assert.equal(dashboard.degustacionKardex[0].degustacionUtilizada, 5620);
  assert.equal(dashboard.degustacionKardex[0].degustacionStockUtilizada, 72);
  assert.equal(dashboard.stock[0].utilizado, 72);
  assert.equal(dashboard.kardex.find((row) => row.name === 'PANETON_85G').degustacionUtilizada, 20);
});
test('unlinked movements remain unattributed and shared initial stock is not a market allocation', () => {
  const rows = buildMarketTastingRows([{ id: 'W1', stock: { PANETON_900G: 90 } }], [
    { id: 'M1', name: 'First market', warehouseId: 'W1' },
    { id: 'M2', name: 'Second market', warehouseId: 'W1' },
  ], [
    { warehouseId: 'W1', marketId: 'M1', itemId: 'PANETON_900G', kind: 'DEGUSTACION', quantity: -2 },
    { warehouseId: 'W1', marketId: 'M2', itemId: 'PANETON_900G', kind: 'DEGUSTACION', quantity: -3 },
    { warehouseId: 'W1', itemId: 'PANETON_900G', kind: 'DEGUSTACION', quantity: -5 },
  ]);
  assert.equal(rows.length, 3);
  assert.equal(rows.find((row) => row.marketId === '__sin_mercado__').panetonesUsed, 5);
  assert.ok(rows.every((row) => row.initialStockWarehouse === 100));
  assert.equal(rows.reduce((sum, row) => sum + row.panetonesUsed, 0), 10);
});
test('warehouse filter combines with the market stored in each sale', () => {
  const rows = [sale({ almacen: 'TRUJILLO', mercado: 'LA HERMELINDA' }), sale({ almacen: 'TRUJILLO', mercado: 'PALERMO' }), sale({ almacen: 'FIORI', mercado: 'FIORI' })];
  assert.equal(filterRows(rows, { ...emptyFilters, almacen: 'TRUJILLO' }).length, 2);
  assert.equal(filterRows(rows, { ...emptyFilters, almacen: 'TRUJILLO', mercado: 'LA HERMELINDA' }).length, 1);
});
test('warehouse filter falls back to warehouse ID when its name is missing', () => {
  const sales = [sale({ almacen: '', almacenId: 'W1' }), sale({ almacen: 'TRUJILLO', almacenId: 'W2' })];
  const stocks = [sale({ almacen: '', almacenId: 'W1' }), sale({ almacen: 'TRUJILLO', almacenId: 'W2' })];
  const filter = { ...emptyFilters, almacen: 'W1' };
  assert.equal(filterRows(sales, filter).length, 1);
  assert.equal(filterWarehouseStockRows(stocks, sales, filter).length, 1);
});
test('market and promoter scope warehouses without allocating their balances to sales', () => {
  const stocks = [sale({ almacenId: 'W1', almacen: 'TRUJILLO', mercadosAlmacen: ['LA HERMELINDA', 'PALERMO'], saldoAlmacen: 109 }), sale({ almacenId: 'W2', almacen: 'FIORI', mercadosAlmacen: ['FIORI'], saldoAlmacen: 950 })];
  const sales = [sale({ almacenId: 'W1', promotor: 'A' }), sale({ almacenId: 'W2', promotor: 'B' })];
  assert.equal(filterWarehouseStockRows(stocks, sales, { ...emptyFilters, mercado: 'LA HERMELINDA' })[0].saldoAlmacen, 109);
  assert.equal(filterWarehouseStockRows(stocks, sales, { ...emptyFilters, promotor: 'A', from: '2099-01-01' })[0].saldoAlmacen, 109);
});
test('filter options cascade from region through location and commercial dimensions', () => {
  const rows = [
    sale({ region: 'CENTRO', departamento: 'JUNÍN', provincia: 'HUANCAYO', almacen: 'HUANCAYO', mercado: 'HUANCAYO', promotor: 'Promotora Centro', tipo: 'CANJE', producto: 'Avena', brandUnits: { TODINNO: 5 } }),
    sale({ region: 'LIMA', departamento: 'LIMA', provincia: 'LIMA', almacen: 'LIMA', mercado: 'PRODUCTORES', promotor: 'Promotora Lima', tipo: 'VENTA', producto: 'Spaghetti', brandUnits: { PASQUALINO: 2 } }),
  ];
  const options = deriveCascadingFilterOptions(rows, { ...emptyFilters, region: 'CENTRO' });

  assert.deepEqual(options.region, ['CENTRO', 'LIMA']);
  assert.deepEqual(options.departamento, ['JUNÍN']);
  assert.deepEqual(options.provincia, ['HUANCAYO']);
  assert.deepEqual(options.almacen, ['HUANCAYO']);
  assert.deepEqual(options.mercado, ['HUANCAYO']);
  assert.deepEqual(options.promotor, ['Promotora Centro']);
  assert.deepEqual(options.tipo, ['CANJE']);
  assert.deepEqual(options.marca, ['TODINNO']);
  assert.deepEqual(options.producto, ['Avena']);
});
test('department options include warehouse locations with no sales, and filter case-insensitively', () => {
  const sales = [
    sale({ region: 'NORTE', departamento: 'Piura', provincia: 'Piura', almacen: 'PIURA' }),
    sale({ region: 'NORTE', departamento: 'Trujillo', provincia: 'Trujillo', almacen: 'TRUJILLO' }),
  ];
  const warehouseStock = [
    sale({ region: 'Norte', departamento: 'Jaén', provincia: 'Jaén', almacen: 'JAEN', tipo: 'ALMACEN_CANJE', producto: 'AVENA', saldoAlmacen: 14 }),
    sale({ region: 'Norte', departamento: 'Tumbes', provincia: 'Tumbes', almacen: 'AGUAS VERDES', tipo: 'ALMACEN_CANJE', producto: 'AVENA', saldoAlmacen: 9 }),
  ];
  const options = deriveCascadingFilterOptions([...sales, ...warehouseStock], { ...emptyFilters, region: 'NORTE' });
  const filtered = filterWarehouseStockRows(warehouseStock, [], { ...emptyFilters, region: 'NORTE', departamento: 'TUMBES' });

  assert.deepEqual(options.departamento, ['Jaén', 'Piura', 'Trujillo', 'Tumbes']);
  assert.deepEqual(filtered.map(({ almacen }) => almacen), ['AGUAS VERDES']);
});
test('changing a parent filter clears downstream selections but preserves date range', () => {
  const filters = { ...emptyFilters, from: '2026-10-01', region: 'CENTRO', departamento: 'JUNÍN', provincia: 'HUANCAYO', almacen: 'HUANCAYO', mercado: 'HUANCAYO', promotor: 'Promotora Centro', tipo: 'CANJE', marca: 'TODINNO', producto: 'Avena' };
  const next = setCascadingFilter(filters, 'region', 'LIMA');

  assert.equal(next.from, '2026-10-01');
  assert.equal(next.region, 'LIMA');
  assert.equal(next.departamento, '');
  assert.equal(next.provincia, '');
  assert.equal(next.almacen, '');
  assert.equal(next.mercado, '');
  assert.equal(next.promotor, '');
  assert.equal(next.tipo, '');
  assert.equal(next.marca, '');
  assert.equal(next.producto, '');
});
test('global location and product filters also scope warehouse balances', () => {
  const stocks = [
    sale({ almacen: 'HUANCAYO', region: 'CENTRO', departamento: 'JUNÍN', provincia: 'HUANCAYO', producto: 'AVENA', brandUnits: { TODINNO: 4 } }),
    sale({ almacen: 'LIMA', region: 'LIMA', departamento: 'LIMA', provincia: 'LIMA', producto: 'SPAGHETTI', brandUnits: { PASQUALINO: 2 } }),
  ];
  const result = filterWarehouseStockRows(stocks, [], { ...emptyFilters, region: 'CENTRO', provincia: 'HUANCAYO', producto: 'AVENA', marca: 'TODINNO' });

  assert.deepEqual(result.map(({ almacen }) => almacen), ['HUANCAYO']);
});
test('location and presentation filters also scope warehouse tasting details', () => {
  const movements = [
    { marketId: 'M1', region: 'CENTRO', city: 'HUANCAYO', market: 'HUANCAYO', warehouseId: 'W1', warehouse: 'HUANCAYO', productId: 'PANETON_900G', product: 'Panetón 900 g', initialStockWarehouse: 80, contactsExpected: 80, panetonesUsed: 1 },
    { marketId: 'M2', region: 'LIMA', city: 'LIMA', market: 'PRODUCTORES', warehouseId: 'W2', warehouse: 'LIMA', productId: 'PANETON_85G', product: 'Panetón 85 g', initialStockWarehouse: 20, contactsExpected: 10, panetonesUsed: 1 },
  ];
  const result = filterMarketTastingRows(movements, { ...emptyFilters, region: 'CENTRO', provincia: 'HUANCAYO', mercado: 'HUANCAYO', almacen: 'HUANCAYO', producto: 'PANETON_900G' });

  assert.deepEqual(result.map(({ marketId }) => marketId), ['M1']);
});
test('sales type scopes warehouse inventory and associated tasting details', () => {
  const stocks = [
    sale({ almacenId: 'W1', almacen: 'HUANCAYO' }),
    sale({ almacenId: 'W2', almacen: 'LIMA' }),
  ];
  const sales = [
    sale({ almacenId: 'W1', almacen: 'HUANCAYO', tipo: 'CANJE' }),
    sale({ almacenId: 'W2', almacen: 'LIMA', tipo: 'VENTA' }),
  ];
  const filteredStock = filterWarehouseStockRows(stocks, sales, { ...emptyFilters, tipo: 'CANJE' });
  const tastingRows = [
    { marketId: 'M1', region: 'CENTRO', city: 'HUANCAYO', market: 'HUANCAYO', warehouseId: 'W1', warehouse: 'HUANCAYO', productId: 'PANETON_900G', product: 'Panetón 900 g', initialStockWarehouse: 80, contactsExpected: 80, panetonesUsed: 1 },
    { marketId: 'M2', region: 'LIMA', city: 'LIMA', market: 'PRODUCTORES', warehouseId: 'W2', warehouse: 'LIMA', productId: 'PANETON_85G', product: 'Panetón 85 g', initialStockWarehouse: 20, contactsExpected: 10, panetonesUsed: 1 },
  ];
  const allowedWarehouses = new Set(filteredStock.flatMap(({ almacenId, almacen }) => [almacenId, almacen]));
  const filteredTasting = filterMarketTastingRows(tastingRows, { ...emptyFilters, tipo: 'CANJE' }, allowedWarehouses);

  assert.deepEqual(filteredStock.map(({ almacen }) => almacen), ['HUANCAYO']);
  assert.deepEqual(filteredTasting.map(({ marketId }) => marketId), ['M1']);
});
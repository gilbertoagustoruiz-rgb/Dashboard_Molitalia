import * as XLSX from 'xlsx';
import { contactsPerPaneton, tastingContacts } from '../../tasting-rules.mjs';
export { TASTING_CONTACTS_FORMULA, contactsPerPaneton } from '../../tasting-rules.mjs';

export const CONTACTS_PER_PANETON = 80;

export type SalesRow = {
  codigoVenta: string;
  fecha: string;
  promotor: string;
  promotorActivo?: boolean;
  promotorCreadoDesde?: string;
  promotorInactivoDesde?: string;
  rolPromotor: string;
  cliente: string;
  categoriaCliente: string;
  mercado: string;
  almacen?: string;
  almacenId?: string;
  saldoAlmacen?: number;
  consumoCanjeAlmacen?: number;
  consumoDegustacionAlmacen?: number;
  mercadosAlmacen?: string[];
  region: string;
  departamento: string;
  provincia: string;
  distrito: string;
  tipo: string;
  producto: string;
  unidadesPorMarca: string;
  montoUnitario: number;
  unidadesTotales: number;
  peso: number;
  ingresoTotal: number;
  bonificacion: string;
  numeroCanjes: number;
  comentario: string;
  stockDegustacionEntregado: number;
  stockDegustacionUtilizada?: number;
  degustacionUtilizada: number;
  stockDegustacionRestante: number;
  canjesEntregados: number;
  canjesRealizados: number;
  unidadesCanjeEntregadas?: number;
  detalleCanjesRealizados?: string;
  /** Mecánica guardada por el app (canjeProgram), p. ej. LECHE_CUSCO o CANJE_HUARAZ. */
  programaCanje?: string;
  /** Kardex filtrado por mercado, promotor, fechas o producto: el consumo sale de las ventas filtradas. */
  alcanceParcial?: boolean;
  faltanteCanjes?: number;
  stockCanjesRestante: number;
  detalleStockCanjesRestante: string;
  estado: string;
  fotoBoleta?: string;
  fotoCanje?: string;
  brandUnits?: Record<string, number>;
};

export type ProductBrandCatalogEntry = {
  sku: string;
  product: string;
  brand: string;
};

export type MarketTastingRow = {
  marketId: string;
  region: string;
  city: string;
  market: string;
  warehouseId: string;
  warehouse: string;
  productId: string;
  product: string;
  initialStockWarehouse: number | null;
  contactsExpected: number;
  panetonesUsed: number;
};

function normalizeLocationLabel(value: string) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLocaleUpperCase('es');
}

function matchesLocationLabel(actual: string, selected: string) {
  const normalizedActual = normalizeLocationLabel(actual);
  const normalizedSelected = normalizeLocationLabel(selected);
  return !selected
    || normalizedActual === normalizedSelected
    || (normalizedActual === 'LIMA' && normalizedSelected.startsWith('LIMA '));
}

function categoryAwareLimaLabel(location: string, categoryLabel: string) {
  const place = String(location ?? '').trim();
  if (normalizeLocationLabel(place) !== 'LIMA') return place;
  const category = normalizeLocationLabel(categoryLabel);
  if (category === 'CONFETI' || category === 'CONFITE') return 'LIMA CONFITE';
  if (category === 'ABARROTE' || category === 'ABARROTES') return 'LIMA ABARROTES';
  return place;
}

/** LIMA ABARROTES / LIMA CONFITE: categoría de cliente que el almacén no tiene (se resuelve por sus ventas). */
export function isLimaCategoryLabel(label: string) {
  return normalizeLocationLabel(label).startsWith('LIMA ');
}

export function hasLimaCategoryFilter(filters: Pick<FilterState, 'region' | 'provincia'>) {
  return isLimaCategoryLabel(filters.region) || isLimaCategoryLabel(filters.provincia);
}

export function regionDisplayName(row: Pick<SalesRow, 'region' | 'categoriaCliente'>) {
  return categoryAwareLimaLabel(row.region, row.categoriaCliente);
}

export function cityDisplayName(row: Pick<SalesRow, 'provincia' | 'categoriaCliente'>) {
  return categoryAwareLimaLabel(row.provincia, row.categoriaCliente);
}

export function warehouseDisplayName(row: Pick<SalesRow, 'almacen' | 'almacenId'>) {
  return row.almacen?.trim() || row.almacenId?.trim() || 'Sin almacén';
}

export function currentLimaDate() {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date()).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export type FilterState = {
  almacen: string;
  from: string;
  to: string;
  region: string;
  departamento: string;
  provincia: string;
  mercado: string;
  promotor: string;
  tipo: string;
  mecanica: string;
  marca: string;
  producto: string;
};

export const emptyFilters: FilterState = {
  almacen: '',
  from: '',
  to: '',
  region: '',
  departamento: '',
  provincia: '',
  mercado: '',
  promotor: '',
  tipo: '',
  mecanica: '',
  marca: '',
  producto: '',
};

export type CommercialSummary = {
  name: string;
  ingreso: number;
  unidades: number;
  registros: number;
};

export type PresentationSummary = {
  name: 'CAJA' | 'BOLSA' | 'LATA';
  unidades: number;
  registros: number;
};

export type MarketDetailSummary = CommercialSummary & {
  region: string;
  ciudad: string;
  clientes: number;
  canjes: number;
  kilos: number;
  weeklyTrend: { week: string; units: number }[];
};

export type BrandManagementBrand = {
  name: string;
  ingresoAsignado: number;
  unidades: number;
  registros: number;
  mercados: number;
  participacionUnidades: number;
};

export type BrandManagementMarket = {
  marca: string;
  mercado: string;
  ingresoAsignado: number;
  unidades: number;
  registros: number;
};

export type BrandManagementData = {
  brands: BrandManagementBrand[];
  markets: BrandManagementMarket[];
  totals: {
    brandCount: number;
    marketCount: number;
    ingresoAsignado: number;
    unidades: number;
    registros: number;
  };
  unattributed: {
    ingreso: number;
    unidades: number;
    registros: number;
  };
};

export type MechanicsSummary = CommercialSummary & {
  canjes: number;
  canjesRealizados: number;
  brandUnits: Record<string, number>;
  brandCanjes: Record<string, number>;
};

const MECHANIC_CATALOG = [
  { name: 'ESCALA 1 — 2 UN AVENA CLÁSICA', scale: 1, variant: 'base', avena: 2, spaguetti: 0, mandil: 0, batea: 0 },
  { name: 'ESCALA 2 — 1 UN AVENA CLÁSICA', scale: 2, variant: 'base', avena: 1, spaguetti: 0, mandil: 0, batea: 0 },
  { name: 'ESCALA 3 — 3 UN AVENA CLÁSICA + 1 UN SPAGUETTI', scale: 3, variant: 'base', avena: 3, spaguetti: 1, mandil: 0, batea: 0 },
  { name: 'ESCALA 4 — 12 UN AVENA CLÁSICA + 3 UN SPAGUETTI', scale: 4, variant: 'base', avena: 12, spaguetti: 3, mandil: 0, batea: 0 },
  { name: 'ESCALA 5 — 24 UN AVENA CLÁSICA + 10 UN SPAGUETTI', scale: 5, variant: 'base', avena: 24, spaguetti: 10, mandil: 0, batea: 0 },
  { name: 'ESCALA 5 + MANDIL — 24 UN AVENA CLÁSICA + 10 UN SPAGUETTI + 1 MANDIL', scale: 5, variant: 'mandil', avena: 24, spaguetti: 10, mandil: 1, batea: 0 },
  { name: 'ESCALA 5 + BATEA — 24 UN AVENA CLÁSICA + 10 UN SPAGUETTI + 1 BATEA', scale: 5, variant: 'batea', avena: 24, spaguetti: 10, mandil: 0, batea: 1 },
  { name: 'ESCALA 6 — 144 UN AVENA CLÁSICA + 100 UN SPAGUETTI', scale: 6, variant: 'base', avena: 144, spaguetti: 100, mandil: 0, batea: 0 },
  { name: 'ESCALA 6 + MANDIL — 144 UN AVENA CLÁSICA + 100 UN SPAGUETTI + 4 MANDILES', scale: 6, variant: 'mandil', avena: 144, spaguetti: 100, mandil: 4, batea: 0 },
  { name: 'ESCALA 6 + BATEA — 144 UN AVENA CLÁSICA + 100 UN SPAGUETTI + 4 BATEAS', scale: 6, variant: 'batea', avena: 144, spaguetti: 100, mandil: 0, batea: 4 },
  // Mecánicas de zona del app (dic-2026): se reconocen por la mecánica guardada, no por cantidades.
  { name: 'CANJE LECHE (CUSCO) — BOTELLAS DE LECHE', scale: 7, variant: 'zona', avena: 0, spaguetti: 0, mandil: 0, batea: 0, program: 'LECHE_CUSCO' },
  { name: 'CANJE HUARAZ — TODINNITO, GORRO, POLO Y CHALECO', scale: 8, variant: 'zona', avena: 0, spaguetti: 0, mandil: 0, batea: 0, program: 'CANJE_HUARAZ' },
] as const;

export type KardexRow = {
  name: string;
  canjes: number;
  canjesEntregados: number;
  canjesRealizados: number;
  canjesRestantes: number;
  degustacionEntregada: number;
  degustacionStockUtilizada?: number;
  degustacionUtilizada: number;
  degustacionRestante: number;
};

export type TrendMarketPoint = {
  name: string;
  clientes: number;
  canjes: number;
};

export type TrendChartPoint = {
  key: string;
  label: string;
  clientes: number;
  canjes: number;
  markets: TrendMarketPoint[];
};

export type TrendTableRow = {
  codigoVenta: string;
  fecha: string;
  mes: string;
  region: string;
  semana: string;
  ciudad: string;
  mercado: string;
  promotor: string;
  cliente: string;
  comentario: string;
  detalleVenta: SalesRow;
  fotos: TrendPhoto[];
};

export type TrendPhoto = {
  url: string;
  label: 'Boleta' | 'Canje';
};

export type RegionalStockSummary = {
  region: string;
  ciudad: string;
  stockInicial: number;
  salidasTotales: number;
  stockFinal: number;
};

export type PromoterMonthlyRow = {
  promotor: string;
  mes: string;
  venta: number;
  ventaConCanje: number;
  ventaSinCanje: number;
  unidades: number;
  unidadesConCanje: number;
  unidadesSinCanje: number;
  kilos: number;
};

export type PromoterWeeklyRow = {
  promotor: string;
  weeks: { key: string; label: string; canjes: number }[];
};

export type PromoterDailyRow = {
  promotor: string;
  ciudad: string;
  mercado: string;
  categoria: string;
  registrosPorFecha: Record<string, number>;
  canjesPorFecha: Record<string, number>;
  totalCanjes: number;
  solesPorFecha: Record<string, number>;
  totalSoles: number;
  unidadesPorFecha: Record<string, number>;
  totalUnidades: number;
};

export type PromotoriaData = {
  monthly: PromoterMonthlyRow[];
  weekly: PromoterWeeklyRow[];
  daily: PromoterDailyRow[];
  dailyDates: { date: string; day: string; weekday: string }[];
  topPromoters: { promotor: string; canjes: number }[];
  dateRange: { from: string; to: string };
};

export type DashboardData = {
  rows: SalesRow[];
  stockRows: SalesRow[];
  metrics: {
    registros: number;
    ingreso: number;
    ingresoConCanje: number;
    ingresoSinCanje: number;
    unidades: number;
    unidadesConCanje: number;
    unidadesSinCanje: number;
    peso: number;
    canjes: number;
    ticket: number;
    stockEntregado: number;
    stockUtilizado: number;
    utilizacion: number;
    stockCanjes: number;
  };
  timeline: { date: string; label: string; ingreso: number; unidades: number; registros: number }[];
  brands: CommercialSummary[];
  presentations: PresentationSummary[];
  regions: CommercialSummary[];
  markets: CommercialSummary[];
  marketDetails: MarketDetailSummary[];
  cities: CommercialSummary[];
  departments: { name: string; ingreso: number; registros: number }[];
  promoters: { name: string; ingreso: number; unidades: number; registros: number }[];
  products: CommercialSummary[];
  types: MechanicsSummary[];
  stock: { name: string; entregado: number; utilizado: number; restante: number }[];
  kardex: KardexRow[];
  degustacionKardex: KardexRow[];
  regionalStock: RegionalStockSummary[];
  promotoria: PromotoriaData;
  trends: {
    daily: TrendChartPoint[];
    weekly: TrendChartPoint[];
    monthly: TrendChartPoint[];
    table: TrendTableRow[];
    markets: string[];
  };
};

const headers: Array<keyof SalesRow> = [
  'codigoVenta', 'fecha', 'promotor', 'rolPromotor', 'cliente', 'categoriaCliente', 'mercado', 'region',
  'departamento', 'provincia', 'distrito', 'tipo', 'producto', 'unidadesPorMarca',
  'montoUnitario', 'unidadesTotales', 'peso', 'ingresoTotal', 'bonificacion',
  'numeroCanjes', 'comentario', 'stockDegustacionEntregado', 'stockDegustacionUtilizada', 'degustacionUtilizada',
  'stockDegustacionRestante', 'canjesEntregados', 'canjesRealizados',
  'stockCanjesRestante', 'detalleStockCanjesRestante', 'estado',
  'unidadesCanjeEntregadas', 'detalleCanjesRealizados', 'faltanteCanjes', 'fotoBoleta', 'fotoCanje',
  'almacen', 'almacenId', 'saldoAlmacen', 'consumoCanjeAlmacen', 'consumoDegustacionAlmacen',
];

const headerAliases: Record<keyof SalesRow, string[]> = {
  almacen: ['almacén', 'almacen'],
  almacenId: ['codigo almacen', 'código almacén'],
  saldoAlmacen: ['saldo actual de almacen'],
  consumoCanjeAlmacen: ['consumo de canje registrado en almacen'],
  consumoDegustacionAlmacen: ['consumo de degustacion registrado en almacen'],
  mercadosAlmacen: [],
  promotorActivo: [],
  promotorCreadoDesde: [],
  promotorInactivoDesde: [],
  codigoVenta: ['codigo venta', 'código venta', 'codigoventa'],
  fecha: ['fecha'],
  promotor: ['promotor'],
  rolPromotor: ['rol promotor', 'rolpromotor'],
  cliente: ['cliente'],
  categoriaCliente: ['categoria cliente', 'categoría cliente', 'categoria', 'categoría'],
  mercado: ['mercado'],
  region: ['region', 'región'],
  departamento: ['departamento'],
  provincia: ['provincia'],
  distrito: ['distrito'],
  tipo: ['tipo'],
  producto: ['marca producto', 'marca / producto', 'marca producto', 'producto', 'marcaproducto'],
  unidadesPorMarca: ['unidades por marca', 'unidadespormarca'],
  montoUnitario: ['monto unitario por marca (s/)', 'monto unitario por marca', 'montounitariopormarca s/'],
  unidadesTotales: ['unidades totales', 'unidadestotales'],
  peso: ['peso (kg)', 'peso kg', 'peso'],
  ingresoTotal: ['ingreso total (s/)', 'ingreso total', 'ingresototal s/'],
  bonificacion: ['bonificación', 'bonificacion'],
  numeroCanjes: ['número de canjes', 'numero de canjes', 'número canjes', 'numerodecanjes'],
  comentario: ['comentario'],
  stockDegustacionEntregado: ['stock degustación entregado', 'stock degustacion entregado'],
  stockDegustacionUtilizada: ['unidades degustación descontadas del stock', 'unidades degustacion descontadas del stock'],
  degustacionUtilizada: ['degustación utilizada', 'degustacion utilizada', 'contacto', 'contactos', 'contactabilidad', 'leads', 'leads (contactabilidad)', 'contactos realizados', 'contactos de degustación', 'contactos de degustacion'],
  stockDegustacionRestante: ['stock degustación restante', 'stock degustacion restante'],
  canjesEntregados: ['canjes entregados'],
  canjesRealizados: ['canjes realizados'],
  stockCanjesRestante: ['stock canjes restante'],
  detalleStockCanjesRestante: ['detalle stock canjes restante'],
  estado: ['estado'],
  fotoBoleta: ['foto boleta', 'foto de boleta', 'boleta'],
  fotoCanje: ['foto canje', 'foto del canje', 'foto canje realizado'],
  unidadesCanjeEntregadas: ['unidades de productos entregadas en canje'],
  detalleCanjesRealizados: ['detalle de productos entregados en canje'],
  faltanteCanjes: ['faltante de stock de canjes'],
  brandUnits: [],
  programaCanje: [],
  alcanceParcial: [],
};

function cleanKey(value: unknown) {
  return String(value ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\da-z]/g, '');
}

function asNumber(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  let normalized = String(value ?? '').replace(/\s/g, '').replace(/S\/?/gi, '').replace(/[^\d,.-]/g, '');
  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized.lastIndexOf(',') > normalized.lastIndexOf('.')
      ? normalized.replace(/\./g, '').replace(',', '.')
      : normalized.replace(/,/g, '');
  } else if (normalized.includes(',')) {
    const decimals = normalized.split(',').pop() ?? '';
    normalized = decimals.length <= 2 ? normalized.replace(',', '.') : normalized.replace(/,/g, '');
  }
  const number = Number(normalized);
  return Number.isFinite(number) ? number : 0;
}

const limaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function formatDateInLima(date: Date) {
  const parts = Object.fromEntries(limaDateFormatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function asDate(value: unknown) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === 'number') {
    const parsed = XLSX.SSF.parse_date_code(value);
    if (parsed) return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
  }
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  const localized = raw
    .replace(/\s+/g, ' ')
    .replace(/a\.\s*m\./gi, 'AM')
    .replace(/p\.\s*m\./gi, 'PM');
  const match = localized.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})(?:,\s*(\d{1,2}):(\d{2})\s*(AM|PM))?$/i);
  if (match) {
    const [, dayText, monthText, yearText, hourText, minuteText, meridiem] = match;
    const year = Number(yearText.length === 2 ? `20${yearText}` : yearText);
    let hour = hourText ? Number(hourText) : 0;
    if (meridiem?.toUpperCase() === 'PM' && hour < 12) hour += 12;
    if (meridiem?.toUpperCase() === 'AM' && hour === 12) hour = 0;
    const date = new Date(Date.UTC(year, Number(monthText) - 1, Number(dayText), hour, Number(minuteText ?? 0)));
    return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
  }
  const calendarDate = localized.match(/^(\d{4}-\d{2}-\d{2})(?=$|T|\s)/);
  const hasExplicitTimeZone = /(?:Z|[+-]\d{2}:?\d{2}|UTC|GMT)$/i.test(localized);
  if (calendarDate && !hasExplicitTimeZone) return calendarDate[1];
  const date = new Date(localized);
  if (Number.isNaN(date.getTime())) return '';
  return hasExplicitTimeZone ? formatDateInLima(date) : date.toISOString().slice(0, 10);
}

export function parseWorkbook(data: ArrayBuffer): SalesRow[] {
  const workbook = XLSX.read(data, { type: 'array', cellDates: true });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!firstSheet) throw new Error('El archivo no contiene una primera hoja utilizable.');
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(firstSheet, { header: 1, defval: '' });
  if (!matrix.length || !matrix[0]?.length) throw new Error('La hoja está vacía. Carga una base con encabezados y unidades vendidas.');
  const sourceHeaders = matrix[0].map(cleanKey);
  const indexes = headers.map((header) => {
    const aliases = [cleanKey(header), ...(headerAliases[header] ?? []).map(cleanKey)];
    return aliases.reduce((found, alias) => found >= 0 ? found : sourceHeaders.indexOf(alias), -1);
  });
  const tastingHeaderIndex = headers.indexOf('degustacionUtilizada');
  const sourceTastingHeader = sourceHeaders[indexes[tastingHeaderIndex]] ?? '';
  const sourceAlreadyContainsLeads = /^(leads?|contactos?|contactabilidad)/.test(sourceTastingHeader);
  const optionalHeaders = new Set<keyof SalesRow>(['categoriaCliente', 'stockDegustacionUtilizada', 'unidadesCanjeEntregadas', 'detalleCanjesRealizados', 'faltanteCanjes', 'fotoBoleta', 'fotoCanje', 'almacen', 'almacenId', 'saldoAlmacen', 'consumoCanjeAlmacen', 'consumoDegustacionAlmacen']);
  const missing = headers.filter((header, index) => !optionalHeaders.has(header) && indexes[index] < 0);
  if (missing.length > 0) throw new Error(`Columnas incompatibles. Faltan: ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ' y algunas más' : ''}.`);
  const numeric = new Set<keyof SalesRow>([
    'montoUnitario', 'unidadesTotales', 'peso', 'ingresoTotal', 'numeroCanjes',
    'stockDegustacionEntregado', 'stockDegustacionUtilizada', 'degustacionUtilizada', 'stockDegustacionRestante', 'canjesEntregados',
    'canjesRealizados', 'stockCanjesRestante',
    'unidadesCanjeEntregadas', 'faltanteCanjes',
    'saldoAlmacen', 'consumoCanjeAlmacen', 'consumoDegustacionAlmacen',
  ]);
  return matrix.slice(1).map((line) => {
    const record = { categoriaCliente: 'Sin categoría' } as SalesRow;
    headers.forEach((header, index) => {
      if (optionalHeaders.has(header) && indexes[index] < 0) return;
      const value = line[indexes[index]];
      record[header] = (header === 'fecha' ? asDate(value) : numeric.has(header) ? asNumber(value) : String(value ?? '').trim()) as never;
    });
    if (!sourceAlreadyContainsLeads) record.degustacionUtilizada *= contactsPerPaneton(record.producto);
    return record;
  }).filter((row) => Object.values(row).some((value) => value !== '' && value !== 0));
}

function normalizePromoterName(value: unknown) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function isExcludedPromoterRow(row: Pick<SalesRow, 'promotor'>) {
  return normalizePromoterName(row.promotor).includes('promotorprueba');
}

export function deriveStockSnapshots(rows: SalesRow[]) {
  const snapshots = new Map<string, SalesRow>();
  rows.forEach((row) => {
    const key = `${regionDisplayName(row)}|${row.departamento}|${cityDisplayName(row)}|${row.distrito}|${row.mercado}`;
    const current = snapshots.get(key);
    if (!current || row.fecha >= current.fecha) snapshots.set(key, row);
  });
  return [...snapshots.values()];
}

function groupBy(rows: SalesRow[], key: keyof SalesRow, getName?: (row: SalesRow) => string) {
  const groups = new Map<string, SalesRow[]>();
  rows.forEach((row) => {
    const name = String((getName ? getName(row) : row[key]) || 'Sin dato');
    groups.set(name, [...(groups.get(name) ?? []), row]);
  });
  return groups;
}

function sum(rows: SalesRow[], key: keyof SalesRow) {
  return rows.reduce((total, row) => total + Number(row[key] || 0), 0);
}

export function tastingStockUsed(row: SalesRow) {
  if (row.tipo === 'ALMACEN_DEGUSTACION' && typeof row.consumoDegustacionAlmacen === 'number') return row.consumoDegustacionAlmacen;
  if (typeof row.stockDegustacionUtilizada === 'number') return row.stockDegustacionUtilizada;
  if (row.stockDegustacionEntregado || row.stockDegustacionRestante) {
    return Math.max(0, row.stockDegustacionEntregado - row.stockDegustacionRestante);
  }
  return row.degustacionUtilizada / contactsPerPaneton(row.producto);
}

export function tastingContactsForRow(row: SalesRow) {
  return tastingContacts(tastingStockUsed(row), row.producto);
}

export function weekStart(value: string) {
  const date = new Date(`${value}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return '';
  const daysSinceMonday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - daysSinceMonday);
  return date.toISOString().slice(0, 10);
}

function monthKey(value: string) {
  return value.slice(0, 7);
}

function periodLabel(key: string, granularity: 'daily' | 'weekly' | 'monthly') {
  if (granularity === 'monthly') return new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'America/Lima' }).format(new Date(`${key}-01T12:00:00Z`));
  if (granularity === 'weekly') {
    const start = new Date(`${key}T12:00:00Z`);
    const end = new Date(start);
    end.setUTCDate(end.getUTCDate() + 6);
    const formatter = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', timeZone: 'America/Lima' });
    return `${formatter.format(start)} – ${formatter.format(end)}`;
  }
  return new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', timeZone: 'America/Lima' }).format(new Date(`${key}T12:00:00Z`));
}

function addDays(value: string, days: number) {
  const date = new Date(`${value}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function normalizeMechanicText(value: string) {
  return value.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
}

function mechanicQuantity(value: string, product: 'AVENA' | 'SPAGUETTI' | 'MANDIL' | 'BATEA') {
  const variants = product === 'SPAGUETTI' ? 'SPAG(?:H|U)?ETTIS?' : product === 'MANDIL' ? 'MANDIL(?:ES)?' : product === 'BATEA' ? 'BATEAS?' : 'AVENAS?';
  const match = value.match(new RegExp(`(\\d+)\\s*(?:UN(?:IDAD(?:ES)?)?\\s*)?${variants}`));
  return match ? Number(match[1]) : 0;
}

export function getMechanicName(row: SalesRow) {
  const program = String(row.programaCanje || '').toUpperCase();
  const zoneMechanic = program ? MECHANIC_CATALOG.find((item) => 'program' in item && item.program === program) : undefined;
  if (zoneMechanic) return zoneMechanic.name;
  const source = normalizeMechanicText(row.bonificacion);
  if (!source || source.includes('SIN CANJE')) return '';
  const avena = mechanicQuantity(source, 'AVENA');
  const spaguetti = mechanicQuantity(source, 'SPAGUETTI');
  const mandil = mechanicQuantity(source, 'MANDIL');
  const batea = mechanicQuantity(source, 'BATEA');
  if (mandil > 0 && batea > 0) return '';

  const variant = mandil > 0 ? 'mandil' : batea > 0 ? 'batea' : 'base';
  const scale = avena >= 144 && spaguetti >= 100
    ? 6
    : avena >= 24 && spaguetti >= 10
      ? 5
      : 0;
  if (scale) {
    return MECHANIC_CATALOG.find((item) => item.scale === scale && item.variant === variant)?.name ?? '';
  }
  return MECHANIC_CATALOG.find((item) => item.scale < 5
    && item.avena === avena
    && item.spaguetti === spaguetti
    && item.mandil === mandil
    && item.batea === batea)?.name ?? '';
}

function parseProductUnits(row: SalesRow) {
  const unitParts = row.unidadesPorMarca.split(/[|·;]/).map((part) => {
    const [label, value] = part.split(':');
    return { label: label?.trim() || '', value: asNumber(value ?? part) };
  }).filter((part) => part.label || part.value);
  const labeledUnits = unitParts.filter((part) => part.label);
  if (labeledUnits.length) return labeledUnits.map(({ label, value }) => ({ name: label, units: value }));

  const product = row.producto.trim();
  const rawProducts = product.includes('|')
    ? product.split('|')
    : [product.split('·')[0] || product];
  const products = rawProducts.map((name) => name.trim()).filter(Boolean);
  const fallbackUnits = products.length === 1 ? asNumber(row.unidadesPorMarca) || row.unidadesTotales : 0;
  return products.map((name, index) => ({
    name,
    units: unitParts[index]?.value ?? (index === 0 ? fallbackUnits : 0),
  }));
}

const PRESENTATION_NAMES: PresentationSummary['name'][] = ['CAJA', 'BOLSA', 'LATA'];
const BRAND_DEFAULT_PRESENTATION: Record<'TODINNO' | 'COSTA' | 'PASQUALINO', PresentationSummary['name']> = {
  TODINNO: 'CAJA',
  COSTA: 'BOLSA',
  PASQUALINO: 'BOLSA',
};

function presentationMatches(value: string): PresentationSummary['name'][] {
  const words: string[] = (String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .match(/[A-Z]+/g) ?? []);
  return PRESENTATION_NAMES.filter((name) => words.includes(name) || words.includes(`${name}S`));
}

function identifyPresentation(value: string): PresentationSummary['name'] | '' {
  const matches = presentationMatches(value);
  return matches.length === 1 ? matches[0] : '';
}

function identifyBrandDefaultPresentation(value: string): PresentationSummary['name'] | '' {
  if (presentationMatches(value).length > 0) return '';
  const words: string[] = (String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .match(/[A-Z]+/g) ?? []);
  const matches = (Object.keys(BRAND_DEFAULT_PRESENTATION) as (keyof typeof BRAND_DEFAULT_PRESENTATION)[])
    .filter((brand) => words.includes(brand));
  return matches.length === 1 ? BRAND_DEFAULT_PRESENTATION[matches[0]] : '';
}

export function derivePresentationSummary(rows: SalesRow[]): PresentationSummary[] {
  const totals: Record<PresentationSummary['name'], { unidades: number; sales: Set<string> }> = {
    CAJA: { unidades: 0, sales: new Set() },
    BOLSA: { unidades: 0, sales: new Set() },
    LATA: { unidades: 0, sales: new Set() },
  };

  rows.forEach((row, index) => {
    const saleKey = row.codigoVenta || `${row.fecha}|${row.promotor}|${index}`;
    const productEntries = parseProductUnits(row);
    const rowPresentation = productEntries.length === 1 ? identifyPresentation(row.producto) : '';
    productEntries.forEach(({ name, units }) => {
      if (units <= 0) return;
      const explicitMatches = presentationMatches(name);
      if (explicitMatches.length > 1) return;
      const presentation = explicitMatches[0] || rowPresentation || identifyBrandDefaultPresentation(name);
      if (!presentation) return;
      totals[presentation].unidades += units;
      totals[presentation].sales.add(saleKey);
    });
  });

  return PRESENTATION_NAMES.map((name) => ({
    name,
    unidades: totals[name].unidades,
    registros: totals[name].sales.size,
  }));
}

function normalizeCatalogKey(value: string) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function canonicalBrand(value: string) {
  const key = normalizeCatalogKey(value);
  if (key === 'TODINNO') return 'TODINNO';
  if (key === 'PASQUALINO') return 'PASQUALINO';
  if (key === 'COSTA') return 'COSTA';
  return '';
}

function catalogTokens(value: string) {
  return (String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .match(/[A-Z]+|\d+/g) ?? [])
    .filter((token) => !['PANETON', 'B', 'G', 'GR', 'GRS', 'KG', 'GRAMO', 'GRAMOS'].includes(token));
}

export function applyProductBrandCatalog(rows: SalesRow[], catalog: ProductBrandCatalogEntry[]) {
  const catalogBrands = new Map<string, Set<string>>();
  const catalogProducts: { tokens: Set<string>; brand: string }[] = [];
  const addCatalogValue = (value: string, brand: string) => {
    const key = normalizeCatalogKey(value);
    if (!key || !brand) return;
    const existing = catalogBrands.get(key) ?? new Set<string>();
    existing.add(brand);
    catalogBrands.set(key, existing);
  };

  catalog.forEach((entry) => {
    const brand = canonicalBrand(entry.brand);
    if (!brand) return;
    addCatalogValue(entry.sku, brand);
    addCatalogValue(entry.product, brand);
    const tokens = catalogTokens(entry.product);
    if (tokens.length) catalogProducts.push({ tokens: new Set(tokens), brand });
  });

  const fuzzyBrand = (product: string) => {
    const tokens = new Set(catalogTokens(product));
    if (!tokens.size) return '';
    const scores = catalogProducts.map((entry) => ({
      brand: entry.brand,
      score: [...tokens].filter((token) => entry.tokens.has(token)).length / tokens.size,
    }));
    const bestScore = Math.max(0, ...scores.map((item) => item.score));
    const minimumScore = tokens.size === 1 ? 1 : 0.75;
    if (bestScore < minimumScore) return '';
    const brands = new Set(scores.filter((item) => item.score === bestScore).map((item) => item.brand));
    return brands.size === 1 ? [...brands][0] : '';
  };

  const resolveBrand = (product: string): string => {
    const directBrand = canonicalBrand(product);
    if (directBrand) return directBrand;
    const exactBrands = catalogBrands.get(normalizeCatalogKey(product));
    if (exactBrands?.size === 1) return [...exactBrands][0];
    const approximateBrand = fuzzyBrand(product);
    if (approximateBrand) return approximateBrand;
    if (product.includes('+')) {
      const componentBrands = product.split('+').map((part) => resolveBrand(part.trim()));
      if (componentBrands.length && componentBrands.every((brand) => brand && brand === componentBrands[0])) {
        return componentBrands[0];
      }
    }
    return '';
  };

  return rows.map((row) => {
    const brandUnits: Record<string, number> = {};
    parseProductUnits(row).forEach(({ name, units }) => {
      const brand = resolveBrand(name);
      if (brand && units > 0) brandUnits[brand] = (brandUnits[brand] ?? 0) + units;
    });
    return { ...row, brandUnits };
  });
}

function parseBrandUnits(row: SalesRow) {
  return Object.entries(row.brandUnits ?? {})
    .filter(([, units]) => Number.isFinite(units) && units > 0)
    .map(([name, units]) => ({ name, units }));
}

export function rowHasBrand(row: SalesRow, brand: string) {
  return parseBrandUnits(row).some((item) => item.name === brand);
}

function isIdentifiedBrand(name: string) {
  const key = normalizePromoterName(name);
  return key !== '' && !['ventaregistrada', 'sindato', 'sinmarca', 'sinproducto', 'unknown', 'na'].includes(key);
}

export function deriveBrandManagement(rows: SalesRow[], selectedBrand = ''): BrandManagementData {
  const brandTotals = new Map<string, {
    ingresoAsignado: number;
    unidades: number;
    registros: number;
    mercados: Set<string>;
  }>();
  const marketTotals = new Map<string, {
    marca: string;
    mercado: string;
    ingresoAsignado: number;
    unidades: number;
    registros: number;
  }>();
  const marketNames = new Set<string>();
  const brandedSaleIds = new Set<string>();
  const unattributed = { ingreso: 0, unidades: 0, registros: 0 };

  rows.forEach((row, index) => {
    const unitsByBrand = new Map<string, number>();
    parseBrandUnits(row).forEach(({ name, units }) => {
      const normalizedName = name.trim();
      const positiveUnits = Math.max(0, units);
      if (normalizedName && positiveUnits > 0) {
        unitsByBrand.set(normalizedName, (unitsByBrand.get(normalizedName) ?? 0) + positiveUnits);
      }
    });
    const mixUnits = [...unitsByBrand.values()].reduce((total, units) => total + units, 0);
    const identifiedBrands = [...unitsByBrand.entries()].filter(([name]) => isIdentifiedBrand(name) && (!selectedBrand || name === selectedBrand));
    const identifiedUnits = identifiedBrands.reduce((total, [, units]) => total + units, 0);
    const fullProductMixUnits = parseProductUnits(row).reduce((total, item) => total + Math.max(0, item.units), 0);
    const allocationUnits = Math.max(mixUnits, fullProductMixUnits);
    const rowKey = row.codigoVenta || `${row.fecha}|${row.promotor}|${index}`;

    if (!identifiedBrands.length || allocationUnits <= 0) {
      unattributed.ingreso += row.ingresoTotal;
      unattributed.unidades += Math.max(0, row.unidadesTotales);
      unattributed.registros += 1;
      return;
    }

    brandedSaleIds.add(rowKey);
    const market = row.mercado.trim() || 'Sin mercado';
    const hasMarket = market !== 'Sin mercado';
    const allocatedRevenue = identifiedBrands.reduce((total, [, units]) => total + row.ingresoTotal * (units / allocationUnits), 0);
    unattributed.ingreso += row.ingresoTotal - allocatedRevenue;
    unattributed.unidades += Math.max(0, row.unidadesTotales - identifiedUnits);
    if (identifiedUnits < allocationUnits) unattributed.registros += 1;

    identifiedBrands.forEach(([brand, units]) => {
      const revenue = row.ingresoTotal * (units / allocationUnits);
      const brandSummary = brandTotals.get(brand) ?? {
        ingresoAsignado: 0,
        unidades: 0,
        registros: 0,
        mercados: new Set<string>(),
      };
      brandSummary.ingresoAsignado += revenue;
      brandSummary.unidades += units;
      brandSummary.registros += 1;
      if (hasMarket) {
        brandSummary.mercados.add(market);
        marketNames.add(market);
      }
      brandTotals.set(brand, brandSummary);

      const marketKey = JSON.stringify([brand, market]);
      const marketSummary = marketTotals.get(marketKey) ?? {
        marca: brand,
        mercado: market,
        ingresoAsignado: 0,
        unidades: 0,
        registros: 0,
      };
      marketSummary.ingresoAsignado += revenue;
      marketSummary.unidades += units;
      marketSummary.registros += 1;
      marketTotals.set(marketKey, marketSummary);
    });
  });

  const totalUnits = [...brandTotals.values()].reduce((total, brand) => total + brand.unidades, 0);
  const brands = [...brandTotals.entries()].map(([name, summary]) => ({
    name,
    ingresoAsignado: summary.ingresoAsignado,
    unidades: summary.unidades,
    registros: summary.registros,
    mercados: summary.mercados.size,
    participacionUnidades: totalUnits ? (summary.unidades / totalUnits) * 100 : 0,
  })).sort((left, right) => right.unidades - left.unidades || left.name.localeCompare(right.name, 'es'));
  const markets = [...marketTotals.values()]
    .sort((left, right) => right.ingresoAsignado - left.ingresoAsignado || left.mercado.localeCompare(right.mercado, 'es'));

  return {
    brands,
    markets,
    totals: {
      brandCount: brands.length,
      marketCount: marketNames.size,
      ingresoAsignado: brands.reduce((total, brand) => total + brand.ingresoAsignado, 0),
      unidades: totalUnits,
      registros: brandedSaleIds.size,
    },
    unattributed,
  };
}

function summarizeMechanics(rows: SalesRow[]): MechanicsSummary[] {
  const mechanicGroups = new Map<string, SalesRow[]>();
  MECHANIC_CATALOG.forEach(({ name }) => mechanicGroups.set(name, []));
  rows.forEach((row) => {
    const mechanic = getMechanicName(row);
    if (mechanic) mechanicGroups.get(mechanic)?.push(row);
  });
  return [...mechanicGroups.entries()].map(([name, items]) => {
    const brandUnits: Record<string, number> = {};
    const brandCanjes: Record<string, number> = {};
    items.forEach((row) => {
      const allocations = parseBrandUnits(row);
      allocations.forEach(({ name: brand, units }) => {
        brandUnits[brand] = (brandUnits[brand] ?? 0) + units;
      });
      if (allocations.length === 1 && allocations[0]?.name) {
        const brand = allocations[0].name;
        brandCanjes[brand] = (brandCanjes[brand] ?? 0) + row.numeroCanjes;
      }
    });
    return {
      name,
      ingreso: sum(items, 'ingresoTotal'),
      unidades: sum(items, 'unidadesTotales'),
      registros: items.length,
      canjes: sum(items, 'numeroCanjes'),
      canjesRealizados: sum(items, 'canjesRealizados'),
      brandUnits,
      brandCanjes,
    };
  });
}

export function deriveMechanicsByCity(rows: SalesRow[]) {
  const rowsByCity = new Map<string, SalesRow[]>();
  rows.forEach((row) => {
    const city = cityDisplayName(row) || 'Sin dato';
    rowsByCity.set(city, [...(rowsByCity.get(city) ?? []), row]);
  });
  return [...rowsByCity.entries()]
    .sort(([left], [right]) => left.localeCompare(right, 'es'))
    .map(([city, cityRows]) => ({
      city,
      mechanics: summarizeMechanics(cityRows).filter((item) =>
        item.canjes !== 0
        || item.canjesRealizados !== 0
        || item.unidades !== 0
        || Object.values(item.brandUnits).some((value) => value !== 0),
      ),
    }))
    .filter((group) => group.mechanics.length > 0);
}

export type MechanicSalesByLocation = {
  escala: string;
  ciudad: string;
  mercado: string;
  canjes: number;
  venta: number;
  unidades: number;
  kilos: number;
};

export function deriveMechanicSalesByLocation(rows: SalesRow[]): MechanicSalesByLocation[] {
  const grouped = new Map<string, MechanicSalesByLocation>();
  rows.forEach((row) => {
    const mechanicName = getMechanicName(row);
    if (!mechanicName) return;
    const escala = mechanicName.split(' — ')[0] || mechanicName;
    const ciudad = cityDisplayName(row).trim() || 'Sin dato';
    const mercado = row.mercado.trim() || 'Sin dato';
    const key = JSON.stringify([escala, ciudad, mercado]);
    const current = grouped.get(key) ?? { escala, ciudad, mercado, canjes: 0, venta: 0, unidades: 0, kilos: 0 };
    current.canjes += row.numeroCanjes;
    current.venta += row.ingresoTotal;
    current.unidades += row.unidadesTotales;
    current.kilos += row.peso;
    grouped.set(key, current);
  });

  const scaleOrder = new Map(MECHANIC_CATALOG.map((item, index) => [item.name.split(' — ')[0], index]));
  return [...grouped.values()].sort((left, right) =>
    (scaleOrder.get(left.escala) ?? Number.MAX_SAFE_INTEGER) - (scaleOrder.get(right.escala) ?? Number.MAX_SAFE_INTEGER)
    || left.ciudad.localeCompare(right.ciudad, 'es')
    || left.mercado.localeCompare(right.mercado, 'es'));
}

export function deriveDashboard(rows: SalesRow[], stockRows: SalesRow[] = rows, operationStartDate = ''): DashboardData {
  const sorted = [...rows].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const rowsConCanje = rows.filter((row) => row.numeroCanjes > 0);
  const rowsSinCanje = rows.filter((row) => row.numeroCanjes <= 0);
  const timelineMap = new Map<string, SalesRow[]>();
  sorted.forEach((row) => timelineMap.set(row.fecha || 'Sin fecha', [...(timelineMap.get(row.fecha || 'Sin fecha') ?? []), row]));
  const timeline = [...timelineMap.entries()].map(([date, items]) => ({
    date,
    label: date === 'Sin fecha' ? date : new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short' }).format(new Date(`${date}T12:00:00`)),
    ingreso: sum(items, 'ingresoTotal'),
    unidades: sum(items, 'unidadesTotales'),
    registros: items.length,
  }));
  const aggregate = (key: keyof SalesRow) => [...groupBy(rows, key, key === 'region' ? regionDisplayName : key === 'provincia' ? cityDisplayName : undefined).entries()].map(([name, items]) => ({
    name, ingreso: sum(items, 'ingresoTotal'), unidades: sum(items, 'unidadesTotales'), registros: items.length,
  })).sort((a, b) => b.ingreso - a.ingreso);
  const brandMap = new Map<string, CommercialSummary>();
  rows.forEach((row) => {
    const allocations = parseBrandUnits(row);
    const allocatedUnits = allocations.reduce((total, item) => total + item.units, 0);
    const mixUnits = parseProductUnits(row).reduce((total, item) => total + Math.max(0, item.units), 0);
    const allocationUnits = Math.max(allocatedUnits, mixUnits);
    allocations.forEach(({ name, units }) => {
      const current = brandMap.get(name) ?? { name, ingreso: 0, unidades: 0, registros: 0 };
      current.unidades += units;
      current.ingreso += allocationUnits ? row.ingresoTotal * (units / allocationUnits) : 0;
      current.registros += 1;
      brandMap.set(name, current);
    });
  });
  const brands = [...brandMap.values()].sort((a, b) => b.unidades - a.unidades);
  const presentations = derivePresentationSummary(rows);
  const marketDetails = [...groupBy(rows, 'mercado').entries()].map(([name, items]) => {
    const weeklyUnits = new Map<string, number>();
    items.forEach((item) => {
      const week = weekStart(item.fecha);
      if (week) weeklyUnits.set(week, (weeklyUnits.get(week) ?? 0) + item.unidadesTotales);
    });
    return {
      name,
      region: [...new Set(items.map(regionDisplayName).filter(Boolean))].join(', ') || 'Sin dato',
      ciudad: [...new Set(items.map(cityDisplayName).filter(Boolean))].join(', ') || 'Sin dato',
      clientes: new Set(items.map((item) => item.cliente).filter(Boolean)).size,
      ingreso: sum(items, 'ingresoTotal'),
      unidades: sum(items, 'unidadesTotales'),
      registros: items.length,
      canjes: sum(items, 'numeroCanjes'),
      kilos: sum(items, 'peso'),
      weeklyTrend: [...weeklyUnits.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([week, units]) => ({ week, units })),
    };
  }).sort((a, b) => b.ingreso - a.ingreso);
  const mechanics = summarizeMechanics(rows);
  const kardex = [...groupBy(stockRows, 'producto').entries()].map(([name, items]) => {
    return {
      name,
      canjes: sum(items, 'numeroCanjes'),
      canjesEntregados: sum(items, 'canjesEntregados'),
      canjesRealizados: sum(items, 'canjesRealizados'),
      canjesRestantes: sum(items, 'stockCanjesRestante'),
      degustacionEntregada: sum(items, 'stockDegustacionEntregado'),
      degustacionStockUtilizada: items.reduce((total, row) => total + tastingStockUsed(row), 0),
      degustacionUtilizada: items.reduce((total, row) => total + tastingContactsForRow(row), 0),
      degustacionRestante: sum(items, 'stockDegustacionRestante'),
    };
  }).sort((a, b) => b.canjesRealizados + b.degustacionUtilizada - (a.canjesRealizados + a.degustacionUtilizada));
  const assignedTastingRows = stockRows.filter((row) => row.tipo === 'ASIGNACION_DEGUSTACION');
  const marketTastingRows = stockRows.filter((row) => row.tipo === 'INVENTARIO_DEGUSTACION');
  const tastingStockRows = assignedTastingRows.length
      ? assignedTastingRows
    : marketTastingRows.length ? marketTastingRows : stockRows;
  const degustacionKardex: KardexRow[] = [{
    name: 'Panetón Todino',
    canjes: 0,
    canjesEntregados: 0,
    canjesRealizados: 0,
    canjesRestantes: 0,
    degustacionEntregada: sum(tastingStockRows, 'stockDegustacionEntregado'),
    degustacionStockUtilizada: tastingStockRows.reduce((total, row) => total + tastingStockUsed(row), 0),
    degustacionUtilizada: tastingStockRows.reduce((total, row) => total + tastingContactsForRow(row), 0),
    degustacionRestante: sum(tastingStockRows, 'stockDegustacionRestante'),
  }];
  const stock = [
    { name: 'Degustación', entregado: sum(tastingStockRows, 'stockDegustacionEntregado'), utilizado: tastingStockRows.reduce((total, row) => total + tastingStockUsed(row), 0), restante: sum(tastingStockRows, 'stockDegustacionRestante') },
    { name: 'Canjes', entregado: sum(stockRows, 'canjesEntregados'), utilizado: sum(stockRows, 'canjesRealizados'), restante: sum(stockRows, 'stockCanjesRestante') },
  ];
  const stockEntregado = stock.reduce((n, item) => n + item.entregado, 0);
  const stockUtilizado = stock.reduce((n, item) => n + item.utilizado, 0);
  const regionalStockMap = new Map<string, RegionalStockSummary>();
  stockRows.forEach((row) => {
    const region = regionDisplayName(row) || 'Sin dato';
    const ciudad = cityDisplayName(row) || 'Sin dato';
    const key = `${region}|${ciudad}`;
    const current = regionalStockMap.get(key) ?? { region, ciudad, stockInicial: 0, salidasTotales: 0, stockFinal: 0 };
    current.stockInicial += row.canjesEntregados + row.stockDegustacionEntregado;
    current.salidasTotales += row.canjesRealizados + tastingStockUsed(row);
    current.stockFinal += row.stockCanjesRestante + row.stockDegustacionRestante;
    regionalStockMap.set(key, current);
  });
  const regionalStock = [...regionalStockMap.values()].sort((left, right) => right.stockInicial - left.stockInicial);
  const buildTrend = (granularity: 'daily' | 'weekly' | 'monthly'): TrendChartPoint[] => {
    const periodMap = new Map<string, SalesRow[]>();
    rows.forEach((row) => {
      const key = granularity === 'daily' ? row.fecha : granularity === 'weekly' ? weekStart(row.fecha) : monthKey(row.fecha);
      if (key) periodMap.set(key, [...(periodMap.get(key) ?? []), row]);
    });
    return [...periodMap.entries()].sort(([left], [right]) => left.localeCompare(right)).map(([key, periodRows]) => {
      const marketMap = new Map<string, SalesRow[]>();
      periodRows.forEach((row) => marketMap.set(row.mercado || 'Sin dato', [...(marketMap.get(row.mercado || 'Sin dato') ?? []), row]));
      const markets = [...marketMap.entries()].map(([name, marketRows]) => ({
        name,
        clientes: new Set(marketRows.map((row) => row.cliente).filter(Boolean)).size,
        canjes: sum(marketRows, 'canjesRealizados'),
      })).sort((left, right) => right.canjes - left.canjes);
      return {
        key,
        label: periodLabel(key, granularity),
        clientes: new Set(periodRows.map((row) => row.cliente).filter(Boolean)).size,
        canjes: sum(periodRows, 'canjesRealizados'),
        markets,
      };
    });
  };
  const trendsTable = rows
    .filter((row) => row.canjesRealizados > 0 || row.numeroCanjes > 0)
    .map((row) => {
      const week = weekStart(row.fecha);
      const region = regionDisplayName(row) || 'Sin dato';
      const ciudad = cityDisplayName(row) || 'Sin dato';
      const mercado = row.mercado || 'Sin dato';
      const fotos = [
        row.fotoBoleta?.trim() ? { url: row.fotoBoleta.trim(), label: 'Boleta' as const } : null,
        row.fotoCanje?.trim() ? { url: row.fotoCanje.trim(), label: 'Canje' as const } : null,
      ].filter((photo): photo is TrendPhoto => Boolean(photo));
      return {
        codigoVenta: row.codigoVenta,
        fecha: row.fecha,
        mes: periodLabel(monthKey(week), 'monthly'),
        region,
        semana: periodLabel(week, 'weekly'),
        ciudad,
        mercado,
        promotor: row.promotor || 'Sin dato',
        cliente: row.cliente || 'Sin dato',
        comentario: row.comentario || '',
        detalleVenta: row,
        fotos,
        week,
      };
    })
    .sort((left, right) => right.week.localeCompare(left.week) || right.fecha.localeCompare(left.fecha) || left.codigoVenta.localeCompare(right.codigoVenta))
    .map(({ week: _week, ...row }) => row);
  const trends = {
    daily: buildTrend('daily'),
    weekly: buildTrend('weekly'),
    monthly: buildTrend('monthly'),
    table: trendsTable,
    markets: [...new Set(rows.map((row) => row.mercado).filter(Boolean))].sort(),
  };
  const promoterNames = [...new Set(rows.map((row) => row.promotor || 'Sin dato'))].sort();
  const monthlyPromoterMap = new Map<string, SalesRow[]>();
  rows.forEach((row) => {
    const key = `${row.promotor || 'Sin dato'}|${monthKey(row.fecha)}`;
    monthlyPromoterMap.set(key, [...(monthlyPromoterMap.get(key) ?? []), row]);
  });
  const promoterMonthly = [...monthlyPromoterMap.entries()].map(([key, items]) => {
    const separator = key.lastIndexOf('|');
    const promotor = key.slice(0, separator);
    const month = key.slice(separator + 1);
    const itemsConCanje = items.filter((row) => row.numeroCanjes > 0);
    const itemsSinCanje = items.filter((row) => row.numeroCanjes <= 0);
    return {
      promotor,
      mes: periodLabel(month, 'monthly'),
      venta: sum(items, 'ingresoTotal'),
      ventaConCanje: sum(itemsConCanje, 'ingresoTotal'),
      ventaSinCanje: sum(itemsSinCanje, 'ingresoTotal'),
      unidades: sum(items, 'unidadesTotales'),
      unidadesConCanje: sum(itemsConCanje, 'unidadesTotales'),
      unidadesSinCanje: sum(itemsSinCanje, 'unidadesTotales'),
      kilos: sum(items, 'peso'),
      month,
    };
  }).sort((left, right) => right.month.localeCompare(left.month) || left.promotor.localeCompare(right.promotor)).map(({ month: _month, ...row }) => row);
  const latestDate = [...new Set(rows.map((row) => row.fecha).filter(Boolean))].sort().at(-1) ?? '';
  const latestWeek = latestDate ? weekStart(latestDate) : '';
  const recentWeekKeys = latestWeek ? [addDays(latestWeek, -14), addDays(latestWeek, -7), latestWeek] : [];
  const promoterWeeklyMap = new Map<string, number>();
  rows.forEach((row) => {
    const week = weekStart(row.fecha);
    if (!week || !recentWeekKeys.includes(week)) return;
    const key = `${row.promotor || 'Sin dato'}|${week}`;
    promoterWeeklyMap.set(key, (promoterWeeklyMap.get(key) ?? 0) + row.canjesRealizados);
  });
  const promoterWeekly = promoterNames.map((promotor) => ({
    promotor,
    weeks: recentWeekKeys.map((week) => ({ key: week, label: periodLabel(week, 'weekly'), canjes: promoterWeeklyMap.get(`${promotor}|${week}`) ?? 0 })),
  }));
  const saleDates = [...new Set(rows.map((row) => row.fecha).filter(Boolean))].sort();
  const firstSaleDate = saleDates[0] ?? '';
  const earliestPromoterStart = rows.map((row) => row.promotorCreadoDesde).filter((date): date is string => Boolean(date)).sort()[0] ?? '';
  const dailyStart = operationStartDate || earliestPromoterStart || (firstSaleDate ? `${firstSaleDate.slice(0, 7)}-01` : '');
  const dailyEnd = currentLimaDate();
  const dailyPromoterMap = new Map<string, PromoterDailyRow>();
  rows.forEach((row) => {
    if (!row.fecha || (dailyStart && row.fecha < dailyStart) || (dailyEnd && row.fecha > dailyEnd)) return;
    const promotor = row.promotor || 'Sin dato';
    const ciudad = cityDisplayName(row) || 'Sin dato';
    const categoria = row.rolPromotor || 'Sin dato';
    const mercado = row.mercado || 'Sin dato';
    const key = `${ciudad}|${categoria}|${mercado}|${promotor}`;
    const current = dailyPromoterMap.get(key) ?? { promotor, ciudad, mercado, categoria, registrosPorFecha: {}, canjesPorFecha: {}, totalCanjes: 0, solesPorFecha: {}, totalSoles: 0, unidadesPorFecha: {}, totalUnidades: 0 };
    current.registrosPorFecha[row.fecha] = (current.registrosPorFecha[row.fecha] ?? 0) + 1;
    current.canjesPorFecha[row.fecha] = (current.canjesPorFecha[row.fecha] ?? 0) + row.canjesRealizados;
    current.totalCanjes += row.canjesRealizados;
    current.solesPorFecha[row.fecha] = (current.solesPorFecha[row.fecha] ?? 0) + row.ingresoTotal;
    current.totalSoles += row.ingresoTotal;
    current.unidadesPorFecha[row.fecha] = (current.unidadesPorFecha[row.fecha] ?? 0) + row.unidadesTotales;
    current.totalUnidades += row.unidadesTotales;
    dailyPromoterMap.set(key, current);
  });
  const dailyDateCount = dailyStart && dailyEnd
    ? Math.round((Date.parse(`${dailyEnd}T12:00:00Z`) - Date.parse(`${dailyStart}T12:00:00Z`)) / 86_400_000) + 1
    : 0;
  const calendarDates = Array.from({ length: dailyDateCount }, (_, index) => addDays(dailyStart, index));
  const dailyDates = calendarDates.map((date) => ({
    date,
    day: date.slice(8),
    weekday: new Intl.DateTimeFormat('es-PE', { weekday: 'short', timeZone: 'America/Lima' }).format(new Date(`${date}T12:00:00Z`)).replace('.', ''),
  }));
  const promoterDaily = [...dailyPromoterMap.values()].sort((left, right) => left.ciudad.localeCompare(right.ciudad) || left.categoria.localeCompare(right.categoria) || left.mercado.localeCompare(right.mercado) || left.promotor.localeCompare(right.promotor));
  const topPromoters = promoterNames.map((promotor) => ({
    promotor,
    canjes: sum(rows.filter((row) => (row.promotor || 'Sin dato') === promotor), 'canjesRealizados'),
  })).sort((left, right) => right.canjes - left.canjes).slice(0, 10);
  const promotoria = { monthly: promoterMonthly, weekly: promoterWeekly, daily: promoterDaily, dailyDates, topPromoters, dateRange: { from: dailyStart, to: dailyEnd } };
  return {
    rows,
    stockRows,
    metrics: {
      registros: rows.length,
      ingreso: sum(rows, 'ingresoTotal'),
      ingresoConCanje: sum(rowsConCanje, 'ingresoTotal'),
      ingresoSinCanje: sum(rowsSinCanje, 'ingresoTotal'),
      unidades: sum(rows, 'unidadesTotales'),
      unidadesConCanje: sum(rowsConCanje, 'unidadesTotales'),
      unidadesSinCanje: sum(rowsSinCanje, 'unidadesTotales'),
      peso: sum(rows, 'peso'),
      canjes: sum(rows, 'numeroCanjes'),
      ticket: rows.length ? sum(rows, 'ingresoTotal') / rows.length : 0,
      stockEntregado,
      stockUtilizado,
      utilizacion: stockEntregado ? (stockUtilizado / stockEntregado) * 100 : 0,
      stockCanjes: sum(stockRows, 'stockCanjesRestante'),
    },
    timeline,
    brands,
    presentations,
    regions: aggregate('region'),
    markets: aggregate('mercado'),
    marketDetails,
    cities: aggregate('provincia'),
    departments: aggregate('departamento'),
    promoters: aggregate('promotor'),
    products: aggregate('producto'),
    types: mechanics,
    stock,
    kardex,
    degustacionKardex,
    regionalStock,
    promotoria,
    trends,
  };
}

export function filterWarehouseStockRows(stockRows: SalesRow[], salesRows: SalesRow[], filters: FilterState) {
  const warehouseSalesScope: FilterState = {
    ...filters,
    from: '',
    to: '',
    almacen: '',
  };
  const matchingSales = filterRows(salesRows, warehouseSalesScope);
  const scopedWarehouseKeys = new Set(matchingSales.flatMap((row) => [row.almacenId, warehouseDisplayName(row)]).filter(Boolean));
  // Marca y presentación son de la venta (panetón), no del producto de canje del almacén:
  // se usan para elegir los almacenes que tienen esas ventas, nunca para filtrar sus filas.
  const requiresSalesWarehouseMatch = Boolean(filters.promotor || filters.tipo || filters.mecanica || filters.marca || filters.producto || hasLimaCategoryFilter(filters));
  return stockRows.filter((row) => (!filters.almacen || warehouseDisplayName(row) === filters.almacen)
    && matchesLocationLabel(regionDisplayName({ region: row.region, categoriaCliente: row.categoriaCliente }), filters.region)
    && matchesLocationLabel(row.departamento, filters.departamento)
    && matchesLocationLabel(cityDisplayName(row), filters.provincia)
    && (!filters.mercado || row.mercadosAlmacen?.includes(filters.mercado))
    && (!requiresSalesWarehouseMatch || scopedWarehouseKeys.has(row.almacenId) || scopedWarehouseKeys.has(warehouseDisplayName(row))));
}

/** El Kardex deja de mostrar el almacén completo cuando el filtro es más fino que el almacén. */
export function isPartialStockScope(filters: FilterState) {
  return Boolean(filters.mercado || filters.promotor || filters.from || filters.to
    || filters.tipo || filters.mecanica || filters.marca || filters.producto || hasLimaCategoryFilter(filters));
}

function canjeUsageByWarehouse(salesRows: SalesRow[]) {
  const usage = new Map<string, number>();
  salesRows.forEach((row) => {
    const warehouseId = row.almacenId || warehouseDisplayName(row);
    String(row.detalleCanjesRealizados || '').split('·').forEach((part) => {
      const match = part.trim().match(/^([A-Z0-9_]+):\s*(-?\d+(?:\.\d+)?)$/);
      if (!match) return;
      const quantity = Number(match[2]);
      if (!quantity) return;
      const key = `${warehouseId}\u001f${match[1]}`;
      usage.set(key, (usage.get(key) ?? 0) + quantity);
    });
  });
  return usage;
}

/**
 * Con filtro de mercado, promotor, fechas, tipo, mecánica, marca o presentación, el "Utilizado" del
 * Kardex sale de los canjes de las ventas filtradas (no de todo el almacén). El saldo sigue siendo
 * el del almacén completo: el stock pertenece al almacén, no al mercado ni a la persona.
 * La degustación por mercado sale de la actividad por mercado (sin fechas, no se puede acotar por periodo).
 */
export function scopeWarehouseStockRows(stockRows: SalesRow[], filteredSalesRows: SalesRow[], marketTastingRows: MarketTastingRow[], filters: FilterState) {
  if (!isPartialStockScope(filters)) return stockRows;
  const canjeUsage = canjeUsageByWarehouse(filteredSalesRows);
  const tastingUsage = new Map<string, number>();
  const tastingByMarket = Boolean(filters.mercado && !filters.promotor && !filters.from && !filters.to);
  if (tastingByMarket) {
    marketTastingRows.forEach((row) => {
      const key = `${row.warehouseId}\u001f${row.productId}`;
      tastingUsage.set(key, (tastingUsage.get(key) ?? 0) + row.panetonesUsed);
    });
  }
  return stockRows.map((row) => {
    const key = `${row.almacenId || warehouseDisplayName(row)}\u001f${row.producto}`;
    if (row.tipo === 'ALMACEN_CANJE') {
      const used = canjeUsage.get(key) ?? 0;
      return { ...row, consumoCanjeAlmacen: used, canjesRealizados: used, alcanceParcial: true };
    }
    if (row.tipo === 'ALMACEN_DEGUSTACION' && tastingByMarket) {
      return { ...row, consumoDegustacionAlmacen: tastingUsage.get(key) ?? 0, alcanceParcial: true };
    }
    return { ...row, alcanceParcial: true };
  });
}

export function filterMarketTastingRows(rows: MarketTastingRow[], filters: FilterState, allowedWarehouseKeys?: ReadonlySet<string>) {
  const normalize = (value: string) => normalizeLocationLabel(value);
  const matchesRegion = (region: string) => !filters.region
    || normalize(region) === normalize(filters.region)
    || (normalize(region) === 'LIMA' && normalize(filters.region).startsWith('LIMA '));
  const matchesCity = (city: string) => !filters.provincia
    || normalize(city) === normalize(filters.provincia)
    || (normalize(city) === 'LIMA' && normalize(filters.provincia).startsWith('LIMA '));
  return rows.filter((row) => matchesRegion(row.region)
    && matchesCity(row.city)
    && (!filters.almacen || normalize(row.warehouse) === normalize(filters.almacen) || row.warehouseId === filters.almacen)
    && (!filters.mercado || normalize(row.market) === normalize(filters.mercado))
    && (!filters.producto || normalize(row.product) === normalize(filters.producto) || normalize(row.productId) === normalize(filters.producto))
    && (!allowedWarehouseKeys || allowedWarehouseKeys.has(row.warehouseId) || allowedWarehouseKeys.has(row.warehouse)));
}

export type PromoterRosterEntry = {
  promotor: string;
  rolPromotor: string;
  promotorActivo?: boolean;
  promotorCreadoDesde?: string;
  promotorInactivoDesde?: string;
  mercado: string;
  region: string;
  departamento: string;
  provincia: string;
  distrito: string;
};

/**
 * Usuarios promotores creados en el app que respetan los filtros globales de
 * ubicación, mercado y promotor. Con filtros de producto/almacén/tipo activos
 * no se agregan (no tienen ventas que coincidan).
 */
export function filterPromoterRoster(roster: PromoterRosterEntry[], filters: FilterState) {
  if (filters.almacen || filters.tipo || filters.mecanica || filters.marca || filters.producto) return [];
  return roster.filter((entry) => {
    if (isExcludedPromoterRow(entry)) return false;
    const location = { region: entry.region, provincia: entry.provincia, categoriaCliente: '' };
    return matchesLocationLabel(regionDisplayName(location), filters.region)
      && matchesLocationLabel(entry.departamento, filters.departamento)
      && matchesLocationLabel(cityDisplayName(location), filters.provincia)
      && (!filters.mercado || entry.mercado === filters.mercado)
      && (!filters.promotor || entry.promotor === filters.promotor);
  });
}

export function filterRows(rows: SalesRow[], filters: FilterState) {
  return rows.filter((row) => {
    if (filters.from && row.fecha < filters.from) return false;
    if (filters.to && row.fecha > filters.to) return false;
    return (!filters.almacen || warehouseDisplayName(row) === filters.almacen)
      && matchesLocationLabel(regionDisplayName(row), filters.region)
      && matchesLocationLabel(row.departamento, filters.departamento)
      && matchesLocationLabel(cityDisplayName(row), filters.provincia)
      && (!filters.mercado || row.mercado === filters.mercado)
      && (!filters.promotor || row.promotor === filters.promotor)
      && (!filters.tipo || row.tipo === filters.tipo)
      && (!filters.mecanica || getMechanicName(row) === filters.mecanica)
      && (!filters.marca || rowHasBrand(row, filters.marca))
      && (!filters.producto || row.producto === filters.producto);
  });
}

const cascadingFilterOrder = [
  'region',
  'departamento',
  'provincia',
  'almacen',
  'mercado',
  'promotor',
  'tipo',
  'mecanica',
  'marca',
  'producto',
] as const;

type CascadingOptionKey = Exclude<(typeof cascadingFilterOrder)[number], 'mecanica'>;
export type CascadingFilterOptions = Record<CascadingOptionKey, string[]>;

export function setCascadingFilter(filters: FilterState, key: keyof FilterState, value: string): FilterState {
  const next = { ...filters, [key]: value };
  const index = (cascadingFilterOrder as readonly (keyof FilterState)[]).indexOf(key);
  if (index >= 0) {
    for (const child of cascadingFilterOrder.slice(index + 1)) next[child] = '';
  }
  return next;
}

export function deriveCascadingFilterOptions(rows: SalesRow[], filters: FilterState): CascadingFilterOptions {
  const optionKeys: CascadingOptionKey[] = [
    'region',
    'departamento',
    'provincia',
    'almacen',
    'mercado',
    'promotor',
    'tipo',
    'marca',
    'producto',
  ];

  return Object.fromEntries(optionKeys.map((key) => {
    const currentIndex = cascadingFilterOrder.indexOf(key);
    const scope: FilterState = { ...emptyFilters };
    for (const parent of cascadingFilterOrder.slice(0, currentIndex)) {
      scope[parent] = filters[parent];
    }
    // Tipo, marca y presentación describen ventas: las filas de almacén (AVENA, BATEA, ALMACEN_CANJE…)
    // solo sirven para ubicación y almacén, no deben aparecer como opciones de esos filtros.
    const saleOnlyKey = key === 'tipo' || key === 'marca' || key === 'producto';
    // Región y Ciudad: un almacén de Lima no tiene categoría de cliente, así que saldría como "LIMA"
    // sola. Esas opciones se arman con las ventas (LIMA ABARROTES / LIMA CONFITE).
    const isWarehouseRow = (row: SalesRow) => String(row.tipo || '').startsWith('ALMACEN_');
    const locationKey = key === 'region' || key === 'provincia';
    const optionSourceRows = saleOnlyKey
      ? rows.filter((row) => !isWarehouseRow(row))
      : locationKey
        ? rows.filter((row) => !isWarehouseRow(row) || normalizeLocationLabel(key === 'region' ? row.region : row.provincia) !== 'LIMA')
        : rows;
    const scopedRows = filterRows(optionSourceRows, scope);
    const values = key === 'region'
      ? scopedRows.map(regionDisplayName)
      : key === 'departamento'
        ? scopedRows.map((row) => row.departamento)
        : key === 'provincia'
          ? scopedRows.map(cityDisplayName)
          : key === 'almacen'
            ? scopedRows.map(warehouseDisplayName)
            : key === 'mercado'
              ? scopedRows.map((row) => row.mercado)
              : key === 'promotor'
                ? scopedRows.map((row) => row.promotor)
                : key === 'tipo'
                  ? scopedRows.map((row) => row.tipo)
                  : key === 'marca'
                    ? scopedRows.flatMap((row) => Object.entries(row.brandUnits ?? {})
                      .filter(([, units]) => units > 0)
                      .map(([brand]) => brand))
                    : scopedRows.map((row) => row.producto);
    return [key, [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'))];
  })) as CascadingFilterOptions;
}

export function formatMoney(value: number) {
  return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}

export function formatNumber(value: number, maximumFractionDigits = 0) {
  return new Intl.NumberFormat('es-PE', { maximumFractionDigits }).format(value);
}
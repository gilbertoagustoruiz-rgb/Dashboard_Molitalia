import Papa from 'papaparse';
import * as XLSX from 'xlsx';

export type RawCell = string | number | boolean | null | undefined;

export type ActivityRecord = {
  formNumber: string;
  date: Date | null;
  city: string;
  commerceType: string;
  market: string;
  pointOfSale: string;
  actionType: string;
  startPhoto: string;
  redemptionType: string;
  mechanic: string;
  redemptions: number;
  receiptNumber: string;
  customerName: string;
  documentNumber: string;
  receiptPhoto: string;
  prizePhoto: string;
  dateTime: Date | null;
  ambassador: string;
  category: string;
  product: string;
  kilos: number;
  amount: number;
  units: number;
  unitPrice: number;
  sourceRow: number;
};

export type FilterState = {
  from: string;
  to: string;
  cities: string[];
  markets: string[];
  commerceTypes: string[];
  actionTypes: string[];
  ambassadors: string[];
  categories: string[];
  products: string[];
  mechanics: string[];
  pointsOfSale: string[];
};

export const EMPTY_FILTERS: FilterState = {
  from: '',
  to: '',
  cities: [],
  markets: [],
  commerceTypes: [],
  actionTypes: [],
  ambassadors: [],
  categories: [],
  products: [],
  mechanics: [],
  pointsOfSale: [],
};

const HEADERS = {
  formNumber: 'Nro. de Formulario',
  date: 'Fecha',
  city: 'Ciudad',
  commerceType: 'Tipo Comercio',
  market: 'Mercado',
  pointOfSale: 'Punto de Venta / Cliente',
  actionType: 'Tipo de Acción Denominación',
  startPhoto: 'Foto de Inicio',
  redemptionType: 'Tipo de Canje Denominación',
  mechanic: 'Mecánica Denominación',
  redemptions: 'Cantidad de Canjes',
  receiptNumber: 'Nro. de Boleta',
  customerName: 'Nombre del Cliente',
  documentNumber: 'Nro. DNI/CE',
  receiptPhoto: 'Foto de Comprobante',
  prizePhoto: 'Foto de Premiación',
  dateTime: 'Fecha y Hora',
  ambassador: 'Nombre_Usuario (Embajador)',
  category: 'Categoría',
  product: 'Producto (SKU)',
  kilos: 'Total Kilos',
  amount: 'Monto Total (Soles)',
  units: 'Und',
  unitPrice: 'Pre-Uni',
} as const;

const ACTION_CATALOG = ['Venta', 'Canje', 'Venta + Canje'] as const;

function text(value: RawCell): string {
  return value === null || value === undefined ? '' : String(value).trim();
}

function number(value: RawCell): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  const cleaned = text(value).replace(/\s/g, '').replace(',', '.').replace(/[^0-9.-]/g, '');
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function parseSpreadsheetDate(value: RawCell): Date | null {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isFinite(value)) {
    const utc = Math.round((value - 25569) * 86400 * 1000);
    return new Date(utc);
  }
  const raw = text(value);
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    if (serial > 20000 && serial < 100000) {
      return new Date(Math.round((serial - 25569) * 86400 * 1000));
    }
  }
  const normalized = raw.includes('/') ? raw.split('/').reverse().join('-') : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function dateKey(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDate(date: Date | null): string {
  if (!date || Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function normalizeAction(value: RawCell): string {
  const compact = text(value).toLowerCase().replace(/\s+/g, ' ');
  if (compact.includes('venta') && compact.includes('canje')) return 'Venta + Canje';
  if (compact.includes('canje')) return 'Canje';
  if (compact.includes('venta')) return 'Venta';
  return 'Otros';
}

function rowToRecord(row: Record<string, RawCell>, sourceRow: number): ActivityRecord {
  return {
    formNumber: text(row[HEADERS.formNumber]),
    date: parseSpreadsheetDate(row[HEADERS.date]),
    city: text(row[HEADERS.city]) || 'Sin ciudad',
    commerceType: text(row[HEADERS.commerceType]) || 'Sin tipo',
    market: text(row[HEADERS.market]) || 'Sin mercado',
    pointOfSale: text(row[HEADERS.pointOfSale]) || 'Sin punto de venta',
    actionType: normalizeAction(row[HEADERS.actionType]),
    startPhoto: text(row[HEADERS.startPhoto]),
    redemptionType: text(row[HEADERS.redemptionType]),
    mechanic: text(row[HEADERS.mechanic]),
    redemptions: number(row[HEADERS.redemptions]),
    receiptNumber: text(row[HEADERS.receiptNumber]),
    customerName: text(row[HEADERS.customerName]),
    documentNumber: text(row[HEADERS.documentNumber]),
    receiptPhoto: text(row[HEADERS.receiptPhoto]),
    prizePhoto: text(row[HEADERS.prizePhoto]),
    dateTime: parseSpreadsheetDate(row[HEADERS.dateTime]),
    ambassador: text(row[HEADERS.ambassador]) || 'Sin embajador',
    category: text(row[HEADERS.category]) || 'Sin categoría',
    product: text(row[HEADERS.product]) || 'Sin producto',
    kilos: number(row[HEADERS.kilos]),
    amount: number(row[HEADERS.amount]),
    units: number(row[HEADERS.units]),
    unitPrice: number(row[HEADERS.unitPrice]),
    sourceRow,
  };
}

export function recordsFromRows(rows: Array<Record<string, RawCell>>): ActivityRecord[] {
  return rows
    .map((row, index) => rowToRecord(row, index + 2))
    .filter((record) => record.formNumber || record.date || record.city !== 'Sin ciudad');
}

export function parseCsv(content: string): ActivityRecord[] {
  const result = Papa.parse<Record<string, RawCell>>(content, {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
  });
  return recordsFromRows(result.data);
}

export async function parseFile(file: File): Promise<ActivityRecord[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: false });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, RawCell>>(firstSheet, {
    defval: '',
    raw: true,
  });
  return recordsFromRows(rows);
}

export function filterRecords(records: ActivityRecord[], filters: FilterState): ActivityRecord[] {
  const includes = (selected: string[], value: string) => selected.length === 0 || selected.includes(value);
  return records.filter((record) => {
    const key = dateKey(record.date);
    return (
      (!filters.from || key >= filters.from) &&
      (!filters.to || key <= filters.to) &&
      includes(filters.cities, record.city) &&
      includes(filters.markets, record.market) &&
      includes(filters.commerceTypes, record.commerceType) &&
      includes(filters.actionTypes, record.actionType) &&
      includes(filters.ambassadors, record.ambassador) &&
      includes(filters.categories, record.category) &&
      includes(filters.products, record.product) &&
      includes(filters.mechanics, record.mechanic) &&
      includes(filters.pointsOfSale, record.pointOfSale)
    );
  });
}

export function uniqueValues(records: ActivityRecord[], field: keyof ActivityRecord): string[] {
  return [...new Set(records.map((record) => String(record[field] ?? '')).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b, 'es'),
  );
}

export function maskDocument(value: string): string {
  const clean = value.replace(/\s/g, '');
  if (clean.length <= 4) return clean ? '****' : '—';
  return `${clean.slice(0, 2)}****${clean.slice(-2)}`;
}

export function isFilled(value: string): boolean {
  return Boolean(value && value.trim());
}

export function isKnownAction(value: string): boolean {
  return ACTION_CATALOG.includes(value as (typeof ACTION_CATALOG)[number]);
}

export function emptyFilters(): FilterState {
  return { ...EMPTY_FILTERS, cities: [], markets: [], commerceTypes: [], actionTypes: [], ambassadors: [], categories: [], products: [], mechanics: [], pointsOfSale: [] };
}
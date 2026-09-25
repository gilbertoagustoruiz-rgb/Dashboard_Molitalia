import { parseBrandUnits, type SalesRow } from './sales';

export const UNATTRIBUTED_CATEGORY = 'SIN CATEGORÍA';
export const CATEGORY_COLORS: Record<string, string> = {
  MIXTO: '#ee8062',
  CONFETI: '#8b6fcf',
  ABARROTES: '#4968a0',
  ALIMENTOS: '#36a99a',
  [UNATTRIBUTED_CATEGORY]: '#9aa4b2',
};
const CATEGORY_ORDER = ['MIXTO', 'CONFETI', 'ABARROTES', 'ALIMENTOS', UNATTRIBUTED_CATEGORY];
const EXTRA_COLORS = ['#c08339', '#b6608e', '#54899e', '#788f54'];

export function categoryName(row: SalesRow) {
  const name = String(row.categoriaCliente || '').trim().toLocaleUpperCase('es');
  if (!name || name === 'SIN DATO' || name === 'SIN CATEGORIA' || name === UNATTRIBUTED_CATEGORY) return UNATTRIBUTED_CATEGORY;
  return name === 'ABARROTE' ? 'ABARROTES' : name;
}

export function categoryColor(category: string) {
  if (CATEGORY_COLORS[category]) return CATEGORY_COLORS[category];
  const hash = [...category].reduce((value, letter) => value * 31 + letter.charCodeAt(0), 0);
  return EXTRA_COLORS[Math.abs(hash) % EXTRA_COLORS.length];
}

export function orderCategories(categories: Iterable<string>) {
  return [...new Set(categories)].sort((a, b) => {
    const left = CATEGORY_ORDER.indexOf(a);
    const right = CATEGORY_ORDER.indexOf(b);
    return (left < 0 ? 99 : left) - (right < 0 ? 99 : right) || a.localeCompare(b, 'es');
  });
}

export type CategoryPoint<T extends { name: string }> = T & { total: number } & Record<string, string | number>;

/**
 * Match each raw contribution with a displayed group. Residuals from stock or
 * genuinely unlinked records remain visible as "Sin categoría", never assigned
 * to a client category. The original aggregate remains the source of totals.
 */
export function categoryBreakdown<T extends { name: string }>(
  items: T[],
  rows: SalesRow[],
  allocations: (row: SalesRow) => { name: string; value: number }[],
  total: (item: T) => number,
  stock = false,
): { data: CategoryPoint<T>[]; categories: string[] } {
  const groups = new Map(items.map((item) => [item.name, new Map<string, number>()]));
  if (!stock) rows.forEach((row) => {
    const category = categoryName(row);
    allocations(row).forEach(({ name, value }) => {
      const group = groups.get(name);
      if (!group || !Number.isFinite(value) || value === 0) return;
      group.set(category, (group.get(category) ?? 0) + value);
    });
  });
  const visible = new Set<string>();
  const data = items.map((item) => {
    const expected = total(item);
    const values = groups.get(item.name) ?? new Map<string, number>();
    const assigned = [...values.values()].reduce((sum, value) => sum + value, 0);
    if (assigned > expected + 0.011) {
      console.warn(`El desglose por categoría supera el total de ${item.name}; se muestra sin categoría.`);
      values.clear();
    }
    const missing = expected - [...values.values()].reduce((sum, value) => sum + value, 0);
    if (missing > 0.011) values.set(UNATTRIBUTED_CATEGORY, (values.get(UNATTRIBUTED_CATEGORY) ?? 0) + missing);
    for (const [category, value] of values) if (value > 0) visible.add(category);
    return { ...item, ...Object.fromEntries(values), total: expected } as CategoryPoint<T>;
  });
  return { data, categories: orderCategories(visible.size ? visible : [UNATTRIBUTED_CATEGORY]) };
}

export function brandAllocations(row: SalesRow, metric: 'ingreso' | 'unidades') {
  const brands = parseBrandUnits(row);
  const totalUnits = brands.reduce((sum, brand) => sum + brand.units, 0);
  return brands.map((brand) => ({
    name: brand.name,
    value: metric === 'unidades' ? brand.units : totalUnits ? row.ingresoTotal * brand.units / totalUnits : 0,
  }));
}
import type { ReactNode } from 'react';
import { formatNumber } from '@/lib/sales';

type Export = (id: string, fileName: string, rows: Record<string, unknown>[]) => ReactNode;

export type CanjeStockMatrixRow = {
  city: string;
  warehouseId: string;
  warehouse: string;
  product: string;
  initial: number;
  used: number;
  current: number;
};

type Amounts = { initial: number; used: number; current: number };
type Group = {
  city: string;
  warehouseId: string;
  warehouse: string;
  products: Map<string, Amounts>;
};

const DEFAULT_PRODUCT_ORDER = ['AVENA', 'SPAGHETTI', 'BATEA', 'MANDIL'];
const PRODUCT_NAMES: Record<string, string> = {
  AVENA: 'Avena Clásica',
  SPAGHETTI: 'Spaghetti',
  BATEA: 'Batea',
  MANDIL: 'Mandil',
  PANETON_900G: 'Panetón 900 g',
  PANETON_85G: 'Panetón 85 g',
  LECHE: 'Botella de leche',
  TODINNITO_CANJE: 'Todinnito (canje)',
  GORRO: 'Gorro Todinno',
  POLO: 'Polo Todinno',
  CHALECO: 'Chaleco Todinno',
};
// Canjes de zona: se muestran como columnas extra solo cuando hay stock en el almacén.
const ZONE_PRODUCT_ORDER = ['LECHE', 'TODINNITO_CANJE', 'GORRO', 'POLO', 'CHALECO'];
const numberValue = (value: number) => Number.isFinite(Number(value)) ? Number(value) : 0;

function productId(value: string) {
  const label = String(value || '').trim();
  const normalized = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  if (/AVENA/.test(normalized)) return 'AVENA';
  if (/SPAG/.test(normalized)) return 'SPAGHETTI';
  if (/BATEA/.test(normalized)) return 'BATEA';
  if (/MANDIL/.test(normalized)) return 'MANDIL';
  if (/LECHE/.test(normalized)) return 'LECHE';
  if (/TODINNITO/.test(normalized) && !/PANETON|85/.test(normalized)) return 'TODINNITO_CANJE';
  if (/GORRO/.test(normalized)) return 'GORRO';
  if (/CHALECO/.test(normalized)) return 'CHALECO';
  if (/\bPOLOS?\b/.test(normalized)) return 'POLO';
  if (/PANETON.*900|900.*PANETON/.test(normalized)) return 'PANETON_900G';
  if (/PANETON.*85|85.*PANETON/.test(normalized)) return 'PANETON_85G';
  return normalized || 'SIN_DATO';
}

function productLabel(id: string, originalLabels: Map<string, string>) {
  if (PRODUCT_NAMES[id]) return PRODUCT_NAMES[id];
  if (id === 'SIN_DATO') return 'Sin dato';
  return originalLabels.get(id) || id;
}

export function CanjeStockMatrix({
  title,
  rows,
  initialLabel,
  usedLabel,
  currentLabel,
  emptyTitle,
  targetId,
  fileName,
  renderExport,
  productOrder = DEFAULT_PRODUCT_ORDER,
  hideInitial = false,
}: {
  title: string;
  rows: CanjeStockMatrixRow[];
  initialLabel: string;
  usedLabel: string;
  currentLabel: string;
  emptyTitle: string;
  targetId: string;
  fileName: string;
  renderExport: Export;
  productOrder?: string[];
  /** Con el Kardex filtrado por mercado, promotor o fechas el stock inicial no se puede separar. */
  hideInitial?: boolean;
}) {
  const initialValue = (value: number): number | string => hideInitial ? '—' : value;
  const groups = new Map<string, Group>();
  const originalLabels = new Map<string, string>();
  rows.forEach((row) => {
    const city = String(row.city || '').trim() || 'Sin dato';
    const warehouseId = String(row.warehouseId || row.warehouse || '').trim() || 'SIN_ALMACEN_REGISTRADO';
    const warehouse = String(row.warehouse || row.warehouseId || '').trim() || 'Sin almacén registrado';
    const key = JSON.stringify([city, warehouseId]);
    const group = groups.get(key) ?? { city, warehouseId, warehouse, products: new Map() };
    const id = productId(row.product);
    if (!PRODUCT_NAMES[id] && !originalLabels.has(id)) originalLabels.set(id, String(row.product || '').trim() || 'Sin dato');
    const amounts = group.products.get(id) ?? { initial: 0, used: 0, current: 0 };
    amounts.initial += numberValue(row.initial);
    amounts.used += numberValue(row.used);
    amounts.current += numberValue(row.current);
    group.products.set(id, amounts);
    groups.set(key, group);
  });

  const data = [...groups.values()].sort((left, right) =>
    left.city.localeCompare(right.city, 'es') || left.warehouse.localeCompare(right.warehouse, 'es'));
  const extraProducts = [...new Set(data.flatMap((group) => [...group.products.keys()]))]
    .filter((id) => !productOrder.includes(id))
    .sort((left, right) => productLabel(left, originalLabels).localeCompare(productLabel(right, originalLabels), 'es'));
  // Los canjes de zona van justo después de los canjes base (antes de los panetones).
  const zoneExtras = ZONE_PRODUCT_ORDER.filter((id) => extraProducts.includes(id));
  const otherExtras = extraProducts.filter((id) => !ZONE_PRODUCT_ORDER.includes(id));
  const insertAt = productOrder.includes('MANDIL') ? productOrder.indexOf('MANDIL') + 1 : productOrder.length;
  const products = [...productOrder.slice(0, insertAt), ...zoneExtras, ...productOrder.slice(insertAt), ...otherExtras];
  const totalsByProduct = new Map(products.map((id) => [id, { initial: 0, used: 0, current: 0 }]));
  data.forEach((group) => group.products.forEach((amounts, id) => {
    const total = totalsByProduct.get(id);
    if (!total) return;
    total.initial += amounts.initial;
    total.used += amounts.used;
    total.current += amounts.current;
  }));

  const exportRows = [
    ...data.map((group) => {
      const exportRow: Record<string, unknown> = { Ciudad: group.city, Almacén: group.warehouse };
      products.forEach((id) => {
        const amounts = group.products.get(id) ?? { initial: 0, used: 0, current: 0 };
        const label = productLabel(id, originalLabels);
        exportRow[`${label} - ${initialLabel}`] = initialValue(amounts.initial);
        exportRow[`${label} - ${usedLabel}`] = amounts.used;
        exportRow[`${label} - ${currentLabel}`] = amounts.current;
      });
      return exportRow;
    }),
    ...(data.length ? [products.reduce<Record<string, unknown>>((total, id) => {
      const amounts = totalsByProduct.get(id) ?? { initial: 0, used: 0, current: 0 };
      const label = productLabel(id, originalLabels);
      total[`${label} - ${initialLabel}`] = initialValue(amounts.initial);
      total[`${label} - ${usedLabel}`] = amounts.used;
      total[`${label} - ${currentLabel}`] = amounts.current;
      return total;
    }, { Ciudad: 'Total general', Almacén: '' })] : []),
  ];

  const th = 'px-2 py-1.5 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground';
  const thRight = th.replace('text-left', 'text-right');
  const td = 'px-2 py-1.5 text-xs';
  const tdRight = 'px-2 py-1.5 text-right text-xs font-data tabular-nums';
  const citySticky = 'sticky left-0 z-10 w-[140px] min-w-[140px] bg-card shadow-[1px_0_0_hsl(var(--border))]';
  const warehouseSticky = 'sticky left-[140px] z-10 w-[180px] min-w-[180px] bg-card shadow-[1px_0_0_hsl(var(--border))]';

  return <article className="panel mt-4 overflow-hidden rounded-lg" data-export-id={targetId}>
    <div className="flex flex-wrap items-end justify-between gap-3 p-2.5 sm:p-3">
      <h3 className="font-display text-sm font-semibold">{title}</h3>
      {data.length > 0 && <div className="no-print">{renderExport(targetId, fileName, exportRows)}</div>}
    </div>
    {data.length === 0 ? <div className="m-3 rounded-lg border border-dashed border-border bg-secondary/40 p-6 text-center">
      <p className="font-display text-sm font-semibold">{emptyTitle}</p>
    </div> : <div className="max-h-[420px] overflow-auto scrollbar-thin">
      <table className="w-full min-w-[1440px] table-fixed text-left text-[11px]">
        <thead className="sticky top-0 z-20 bg-secondary text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
          <tr>
            <th rowSpan={2} className={`${citySticky} sticky top-0 z-30 px-2 py-1.5 align-middle`}>Ciudad</th>
            <th rowSpan={2} className={`${warehouseSticky} sticky top-0 z-30 px-2 py-1.5 align-middle`}>Almacén</th>
            {products.map((id) => <th key={id} colSpan={3} className="border-l border-border px-2 py-1.5 text-center">{productLabel(id, originalLabels)}</th>)}
          </tr>
          <tr>{products.map((id) => <FragmentHeader key={id} initialLabel={initialLabel} usedLabel={usedLabel} currentLabel={currentLabel} thRight={thRight} />)}</tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {data.map((group) => <tr key={JSON.stringify([group.city, group.warehouseId])}>
            <td className={`${citySticky} ${td} font-semibold`}>{group.city}</td>
            <td className={`${warehouseSticky} ${td}`}>{group.warehouse}</td>
            {products.map((id) => {
              const amounts = group.products.get(id) ?? { initial: 0, used: 0, current: 0 };
              return <FragmentCells key={id} amounts={amounts} tdRight={tdRight} hideInitial={hideInitial} />;
            })}
          </tr>)}
        </tbody>
        <tfoot className="sticky bottom-0 z-20 border-t border-border bg-secondary">
          <tr>
            <td colSpan={2} className={`${citySticky} sticky bottom-0 z-30 bg-secondary px-2 py-1.5 font-bold`}>Total general</td>
            {products.map((id) => {
              const amounts = totalsByProduct.get(id) ?? { initial: 0, used: 0, current: 0 };
              return <FragmentTotal key={id} amounts={amounts} tdRight={tdRight} hideInitial={hideInitial} />;
            })}
          </tr>
        </tfoot>
      </table>
    </div>}
  </article>;
}

function FragmentHeader({ initialLabel, usedLabel, currentLabel, thRight }: {
  initialLabel: string; usedLabel: string; currentLabel: string; thRight: string;
}) {
  return <>
    <th className={`border-l border-border ${thRight}`}>{initialLabel}</th>
    <th className={thRight}>{usedLabel}</th>
    <th className={thRight}>{currentLabel}</th>
  </>;
}

function FragmentCells({ amounts, tdRight, hideInitial }: { amounts: Amounts; tdRight: string; hideInitial: boolean }) {
  return <>
    <td className={`border-l border-border/60 ${tdRight}`}>{hideInitial ? '—' : formatNumber(amounts.initial)}</td>
    <td className={tdRight}>{formatNumber(amounts.used)}</td>
    <td className={`${tdRight} font-semibold`}>{formatNumber(amounts.current)}</td>
  </>;
}

function FragmentTotal({ amounts, tdRight, hideInitial }: { amounts: Amounts; tdRight: string; hideInitial: boolean }) {
  return <>
    <td className={`border-l border-border ${tdRight} font-bold`}>{hideInitial ? '—' : formatNumber(amounts.initial)}</td>
    <td className={`${tdRight} font-bold`}>{formatNumber(amounts.used)}</td>
    <td className={`${tdRight} font-bold`}>{formatNumber(amounts.current)}</td>
  </>;
}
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
};
const numberValue = (value: number) => Number.isFinite(Number(value)) ? Number(value) : 0;

function productId(value: string) {
  const label = String(value || '').trim();
  const normalized = label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  if (/AVENA/.test(normalized)) return 'AVENA';
  if (/SPAG/.test(normalized)) return 'SPAGHETTI';
  if (/BATEA/.test(normalized)) return 'BATEA';
  if (/MANDIL/.test(normalized)) return 'MANDIL';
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
}) {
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
  const products = [...productOrder, ...extraProducts];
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
        exportRow[`${label} - ${initialLabel}`] = amounts.initial;
        exportRow[`${label} - ${usedLabel}`] = amounts.used;
        exportRow[`${label} - ${currentLabel}`] = amounts.current;
      });
      return exportRow;
    }),
    ...(data.length ? [products.reduce<Record<string, unknown>>((total, id) => {
      const amounts = totalsByProduct.get(id) ?? { initial: 0, used: 0, current: 0 };
      const label = productLabel(id, originalLabels);
      total[`${label} - ${initialLabel}`] = amounts.initial;
      total[`${label} - ${usedLabel}`] = amounts.used;
      total[`${label} - ${currentLabel}`] = amounts.current;
      return total;
    }, { Ciudad: 'Total general', Almacén: '' })] : []),
  ];

  const th = 'px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground';
  const thRight = th.replace('text-left', 'text-right');
  const td = 'px-3 py-2 text-xs';
  const tdRight = 'px-3 py-2 text-right text-xs font-data tabular-nums';

  return <article className="panel mt-4 overflow-hidden rounded-lg" data-export-id={targetId}>
    <div className="flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4">
      <h3 className="font-display text-sm font-semibold">{title}</h3>
      {data.length > 0 && <div className="no-print">{renderExport(targetId, fileName, exportRows)}</div>}
    </div>
    {data.length === 0 ? <div className="m-3 rounded-lg border border-dashed border-border bg-secondary/40 p-6 text-center">
      <p className="font-display text-sm font-semibold">{emptyTitle}</p>
    </div> : <div className="overflow-x-auto scrollbar-thin">
      <table className="w-full min-w-[1440px] text-left text-[11px]">
        <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
          <tr>
            <th rowSpan={2} className="px-4 py-2.5 align-middle">Ciudad</th>
            <th rowSpan={2} className="px-4 py-2.5 align-middle">Almacén</th>
            {products.map((id) => <th key={id} colSpan={3} className="border-l border-border px-3 py-2.5 text-center">{productLabel(id, originalLabels)}</th>)}
          </tr>
          <tr>{products.map((id) => <FragmentHeader key={id} initialLabel={initialLabel} usedLabel={usedLabel} currentLabel={currentLabel} thRight={thRight} />)}</tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {data.map((group) => <tr key={JSON.stringify([group.city, group.warehouseId])}>
            <td className={`${td} font-semibold`}>{group.city}</td>
            <td className={td}>{group.warehouse}</td>
            {products.map((id) => {
              const amounts = group.products.get(id) ?? { initial: 0, used: 0, current: 0 };
              return <FragmentCells key={id} amounts={amounts} tdRight={tdRight} />;
            })}
          </tr>)}
        </tbody>
        <tfoot className="border-t border-border bg-secondary/35">
          <tr>
            <td colSpan={2} className="px-4 py-2.5 font-bold">Total general</td>
            {products.map((id) => {
              const amounts = totalsByProduct.get(id) ?? { initial: 0, used: 0, current: 0 };
              return <FragmentTotal key={id} amounts={amounts} tdRight={tdRight} />;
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

function FragmentCells({ amounts, tdRight }: { amounts: Amounts; tdRight: string }) {
  return <>
    <td className={`border-l border-border/60 ${tdRight}`}>{formatNumber(amounts.initial)}</td>
    <td className={tdRight}>{formatNumber(amounts.used)}</td>
    <td className={`${tdRight} font-semibold`}>{formatNumber(amounts.current)}</td>
  </>;
}

function FragmentTotal({ amounts, tdRight }: { amounts: Amounts; tdRight: string }) {
  return <>
    <td className={`border-l border-border ${tdRight} font-bold`}>{formatNumber(amounts.initial)}</td>
    <td className={`${tdRight} font-bold`}>{formatNumber(amounts.used)}</td>
    <td className={`${tdRight} font-bold`}>{formatNumber(amounts.current)}</td>
  </>;
}
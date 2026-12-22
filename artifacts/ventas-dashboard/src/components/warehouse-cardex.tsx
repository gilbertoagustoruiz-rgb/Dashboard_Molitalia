import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { cityDisplayName, tastingContactsForRow, formatMoney, formatNumber } from '@/lib/sales';
import type { MarketTastingRow, SalesRow } from '@/lib/sales';
import { CanjeStockMatrix } from '@/components/canje-stock-matrix';
import {
  Bar, BarChart, CartesianGrid, LabelList, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

type StockRow = SalesRow;
type Export = (id: string, fileName: string, rows: Record<string, unknown>[]) => ReactNode;

const PRODUCT_LABELS: Record<string, string> = {
  AVENA: 'Avena', SPAGHETTI: 'Spaghetti', BATEA: 'Batea', MANDIL: 'Mandil',
  PANETON_900G: 'Panetón 900 g', PANETON_85G: 'Panetón 85 g',
  // Canjes de zona del app: Leche (Cusco); Todinnito, Gorro, Polo y Chaleco (Huaraz).
  LECHE: 'Botella de leche', TODINNITO_CANJE: 'Todinnito (canje)', GORRO: 'Gorro Todinno', POLO: 'Polo Todinno', CHALECO: 'Chaleco Todinno',
};
const BASE_CANJE_IDS = ['AVENA', 'SPAGHETTI', 'BATEA', 'MANDIL'];
const ZONE_CANJE_IDS = ['LECHE', 'TODINNITO_CANJE', 'GORRO', 'POLO', 'CHALECO'];
const STOCK_PRODUCT_IDS = [...BASE_CANJE_IDS, 'PANETON_900G', 'PANETON_85G'];
const LOW_STOCK_THRESHOLDS = { LIMA: 150, OTHER: 100 } as const;

type Line = { productId: string; product: string; saldo: number; consumo: number };

function lowStockProductId(value: string): 'AVENA' | 'SPAGHETTI' | null {
  const normalized = String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  if (normalized.includes('AVENA')) return 'AVENA';
  if (normalized.includes('SPAG')) return 'SPAGHETTI';
  return null;
}

function lowStockThresholdForRegion(region: string | undefined) {
  const normalized = String(region || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();
  return /^LIMA(?:$|[\s-])/.test(normalized) ? LOW_STOCK_THRESHOLDS.LIMA : LOW_STOCK_THRESHOLDS.OTHER;
}

function summarizeProducts(lines: Line[]) {
  // Los productos de zona solo se listan donde existen (p. ej. Leche solo en Cusco).
  const zoneIds = ZONE_CANJE_IDS.filter((id) => lines.some((line) => line.productId === id));
  return [...BASE_CANJE_IDS, ...zoneIds, 'PANETON_900G', 'PANETON_85G'].map((id) => {
    const matching = lines.filter((line) => line.productId === id);
    return {
      id,
      name: PRODUCT_LABELS[id],
      saldo: matching.reduce((total, line) => total + line.saldo, 0),
      consumo: matching.reduce((total, line) => total + line.consumo, 0),
    };
  });
}

function toLine(r: StockRow): Line {
  const productId = r.producto;
  return {
    productId,
    product: PRODUCT_LABELS[productId] ?? productId,
    saldo: r.saldoAlmacen ?? 0,
    consumo: r.tipo === 'ALMACEN_CANJE' ? r.consumoCanjeAlmacen ?? 0 : r.consumoDegustacionAlmacen ?? 0,
  };
}

function Empty({ title }: { title: string }) {
  return <div className="rounded-lg border border-dashed border-border bg-secondary/40 p-6 text-center">
    <p className="font-display text-sm font-semibold">{title}</p>
  </div>;
}

function Metric({ label, value, accent }: { label: string; value: string; accent: string }) {
  return <div className="panel rounded-lg p-3">
    <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${accent}`}>{label}</span>
    <p className="font-data mt-2 text-xl font-semibold tabular-nums">{value}</p>
  </div>;
}

const th = 'px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground';
const thr = th.replace('text-left', 'text-right');
const td = 'px-3 py-2 text-xs';
const tdr = 'px-3 py-2 text-right text-xs font-data tabular-nums';
const compactTh = 'px-1 py-1.5 text-left text-[8px] leading-tight font-semibold uppercase tracking-normal text-muted-foreground xl:text-[9px]';
const compactThr = compactTh.replace('text-left', 'text-right');
const compactTd = 'px-1 py-1.5 text-[9px] leading-tight xl:text-[10px]';
const compactTdr = 'px-1 py-1.5 text-right text-[9px] leading-tight font-data tabular-nums xl:text-[10px]';

export function WarehouseCardex({ stockRows, globalStockRows, marketTastingRows, renderExport, scopeNote = '' }: {
  stockRows: StockRow[]; globalStockRows: StockRow[]; marketTastingRows: MarketTastingRow[]; renderExport: Export;
  /** Texto del aviso cuando el Kardex está filtrado por mercado, promotor, fechas o producto. */
  scopeNote?: string;
}) {
  // Con filtro parcial el stock inicial (saldo + utilizado) no tiene sentido: se oculta.
  const partialScope = Boolean(scopeNote);
  const initialOrDash = (value: number): number | string => partialScope ? '—' : value;
  const showNumber = (value: number | string) => typeof value === 'number' ? formatNumber(value) : value;
  const lines = useMemo(() => (stockRows ?? []).map(toLine), [stockRows]);
  const globalLines = useMemo(() => (globalStockRows ?? []).map(toLine), [globalStockRows]);
  const warehouseCanjeRows = useMemo(() => (stockRows ?? [])
    .filter((row) => row.tipo === 'ALMACEN_CANJE')
    .map((row) => ({
      city: cityDisplayName(row) || 'Sin dato',
      warehouseId: row.almacenId || row.almacen || '',
      warehouse: row.almacen || row.almacenId || '',
      product: row.producto,
      initial: (row.saldoAlmacen ?? 0) + (row.consumoCanjeAlmacen ?? 0),
      used: row.consumoCanjeAlmacen ?? 0,
      current: row.saldoAlmacen ?? 0,
    })), [stockRows]);
  const warehouseTastingRows = useMemo(() => (stockRows ?? [])
    .filter((row) => row.tipo === 'ALMACEN_DEGUSTACION')
    .map((row) => {
      const current = row.saldoAlmacen ?? 0;
      const used = row.consumoDegustacionAlmacen ?? 0;
      return {
        city: cityDisplayName(row) || 'Sin dato',
        warehouseId: row.almacenId || row.almacen || '',
        warehouse: row.almacen || row.almacenId || '',
        product: row.producto,
        initial: current + used,
        used,
        current,
      };
    }), [stockRows]);
  const warehouseInventoryRows = useMemo(() => {
    const warehouses = new Map<string, {
      warehouseId: string;
      warehouseKey: string;
      warehouse: string;
      initial: number;
      used: number;
      current: number;
    }>();
    (stockRows ?? []).forEach((row) => {
      if (row.tipo !== 'ALMACEN_CANJE' && row.tipo !== 'ALMACEN_DEGUSTACION') return;
      if (typeof row.saldoAlmacen !== 'number' || !Number.isFinite(row.saldoAlmacen)) return;
      const warehouseId = String(row.almacenId || row.almacen || 'SIN_ALMACEN_REGISTRADO').trim();
      const warehouse = String(row.almacen || row.almacenId || 'Sin almacén registrado').trim();
      const usedValue = row.tipo === 'ALMACEN_CANJE' ? row.consumoCanjeAlmacen : row.consumoDegustacionAlmacen;
      const used = typeof usedValue === 'number' && Number.isFinite(usedValue) ? usedValue : 0;
      const current = row.saldoAlmacen;
      const summary = warehouses.get(warehouseId) ?? {
        warehouseId,
        warehouseKey: warehouseId.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'),
        warehouse,
        initial: 0,
        used: 0,
        current: 0,
      };
      summary.initial += current + used;
      summary.used += used;
      summary.current += current;
      warehouses.set(warehouseId, summary);
    });
    return [...warehouses.values()].sort((left, right) => left.warehouse.localeCompare(right.warehouse, 'es'));
  }, [stockRows]);
  const warehouseInventoryTotals = warehouseInventoryRows.reduce((totals, row) => ({
    initial: totals.initial + row.initial,
    used: totals.used + row.used,
    current: totals.current + row.current,
  }), { initial: 0, used: 0, current: 0 });
  const warehouseInventoryExportRows: Record<string, unknown>[] = [
    ...warehouseInventoryRows.map((row) => ({
      Almacén: row.warehouse,
      'Stock inicial': initialOrDash(row.initial),
      Utilizado: row.used,
      'Stock actual': row.current,
    })),
    ...(warehouseInventoryRows.length > 0 ? [{
      Almacén: 'Total general',
      'Stock inicial': initialOrDash(warehouseInventoryTotals.initial),
      Utilizado: warehouseInventoryTotals.used,
      'Stock actual': warehouseInventoryTotals.current,
    }] : []),
  ];
  const lowStockAlerts = useMemo(() => (stockRows ?? []).flatMap((row) => {
    if (row.tipo !== 'ALMACEN_CANJE' || typeof row.saldoAlmacen !== 'number' || !Number.isFinite(row.saldoAlmacen)) return [];
    const productId = lowStockProductId(row.producto);
    const threshold = lowStockThresholdForRegion(row.region);
    if (!productId || row.saldoAlmacen > threshold) return [];
    const warehouseId = row.almacenId || row.almacen || 'SIN_ALMACEN_REGISTRADO';
    return [{
      warehouseId,
      warehouseKey: warehouseId.toLowerCase().replace(/[^a-z0-9_-]+/g, '-'),
      warehouse: row.almacen || row.almacenId || 'Sin almacén registrado',
      region: row.region?.trim() || 'Sin región',
      productId,
      product: PRODUCT_LABELS[productId],
      current: row.saldoAlmacen,
      threshold,
    }];
  }).sort((left, right) => left.current - right.current
    || left.warehouse.localeCompare(right.warehouse, 'es')
    || left.product.localeCompare(right.product, 'es')), [stockRows]);
  const marketTastingDetails = useMemo(() => {
    const marketGroups = new Map<string, {
      region: string; marketId: string; market: string; warehouseId: string; warehouse: string;
      contactsExpected: number; panetonesUsed: number;
    }>();
    const initialByWarehouse = new Map<string, { stock: number; missing: boolean }>();
    const seenWarehouseProducts = new Set<string>();
    marketTastingRows.forEach((row) => {
      const marketKey = `${row.warehouseId}\u001f${row.marketId}`;
      const group = marketGroups.get(marketKey) ?? {
        region: row.region, marketId: row.marketId, market: row.market,
        warehouseId: row.warehouseId, warehouse: row.warehouse,
        contactsExpected: 0, panetonesUsed: 0,
      };
      group.contactsExpected += row.contactsExpected;
      group.panetonesUsed += row.panetonesUsed;
      marketGroups.set(marketKey, group);

      const stockKey = `${row.warehouseId}\u001f${row.productId}`;
      if (!seenWarehouseProducts.has(stockKey)) {
        const initial = initialByWarehouse.get(row.warehouseId) ?? { stock: 0, missing: false };
        if (row.initialStockWarehouse === null) initial.missing = true;
        else initial.stock += row.initialStockWarehouse;
        initialByWarehouse.set(row.warehouseId, initial);
        seenWarehouseProducts.add(stockKey);
      }
    });

    const seenWarehouses = new Set<string>();
    return [...marketGroups.values()]
      .sort((left, right) =>
        left.region.localeCompare(right.region, 'es')
          || left.warehouse.localeCompare(right.warehouse, 'es')
          || left.market.localeCompare(right.market, 'es'))
      .map((row) => {
        const initial = initialByWarehouse.get(row.warehouseId);
        const showInitialStock = !seenWarehouses.has(row.warehouseId);
        seenWarehouses.add(row.warehouseId);
        return {
          ...row,
          initialStockWarehouse: initial?.missing ? null : initial?.stock ?? null,
          showInitialStock,
        };
      });
  }, [marketTastingRows]);
  const marketTastingTotals = useMemo(() => marketTastingDetails.reduce((totals, row) => ({
    contactsExpected: totals.contactsExpected + row.contactsExpected,
    panetonesUsed: totals.panetonesUsed + row.panetonesUsed,
    initialStockWarehouse: totals.initialStockWarehouse + (row.showInitialStock ? row.initialStockWarehouse ?? 0 : 0),
    missingInitial: totals.missingInitial || (row.showInitialStock && row.initialStockWarehouse === null),
  }), { contactsExpected: 0, panetonesUsed: 0, initialStockWarehouse: 0, missingInitial: false }), [marketTastingDetails]);

  const products = useMemo(() => summarizeProducts(lines), [lines]);
  const globalProducts = useMemo(() => summarizeProducts(globalLines), [globalLines]);
  const canjeProducts = products.filter((product) => BASE_CANJE_IDS.includes(product.id) || ZONE_CANJE_IDS.includes(product.id));
  const panetonProducts = products.filter((product) => product.id === 'PANETON_900G' || product.id === 'PANETON_85G');

  const contactStats = useMemo(() => {
    const sourceRows = (stockRows ?? []).filter((row) => row.tipo === 'ALMACEN_DEGUSTACION');
    const used = (product: string) => sourceRows.filter((row) => row.producto === product).reduce((total, row) => total + (Number(row.consumoDegustacionAlmacen) || 0), 0);
    return { used900: used('PANETON_900G'), used85: used('PANETON_85G'),
      expected: sourceRows.reduce((total, row) => total + tastingContactsForRow(row), 0) };
  }, [stockRows]);
  const totals = useMemo(() => ({
    canjeSaldo: canjeProducts.reduce((total, product) => total + product.saldo, 0),
    canjeUse: canjeProducts.reduce((total, product) => total + product.consumo, 0),
    paneton900Saldo: panetonProducts.find((product) => product.id === 'PANETON_900G')?.saldo ?? 0,
    paneton85Saldo: panetonProducts.find((product) => product.id === 'PANETON_85G')?.saldo ?? 0,
  }), [canjeProducts, panetonProducts]);

  const productInventoryRows = [...globalProducts].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((product) => ({
    Producto: product.name,
    'Stock inicial': initialOrDash(product.saldo + product.consumo),
    'Unidades utilizadas': product.consumo,
    'Saldo actual': product.saldo,
  }));
  const marketTastingExportRows = [
    ...marketTastingDetails.map((row) => ({
      Región: row.region,
      Mercado: row.market,
      'Almacén asociado': row.warehouse,
      'Stock inicial del almacén': row.showInitialStock ? row.initialStockWarehouse ?? 'Sin dato' : '',
      'Panetones usados': row.panetonesUsed,
      Contactos: row.contactsExpected,
    })),
    {
      Región: 'Total general',
      Mercado: '',
      'Almacén asociado': '',
      'Stock inicial del almacén': marketTastingTotals.missingInitial ? 'Total parcial: ' + marketTastingTotals.initialStockWarehouse : marketTastingTotals.initialStockWarehouse,
      'Panetones usados': marketTastingTotals.panetonesUsed,
      Contactos: marketTastingTotals.contactsExpected,
    },
  ];
  const canjeChartData = canjeProducts.map((product) => ({
    ...product,
    initial: product.saldo + product.consumo,
  }));
  const panetonChartData = panetonProducts.map((product) => ({
    ...product,
    initial: product.saldo + product.consumo,
  }));
  const canjeChartRows = canjeChartData.map((product) => ({
    Producto: product.name,
    'Stock inicial': initialOrDash(product.initial),
    Utilizado: product.consumo,
    'Stock actual': product.saldo,
  }));
  const panetonChartRows = panetonChartData.map((product) => ({
    Presentación: product.name,
    'Stock inicial': initialOrDash(product.initial),
    Utilizado: product.consumo,
    'Stock actual': product.saldo,
  }));
  const chartAxis = { fontSize: 10, fill: 'hsl(var(--muted-foreground))' };
  const tooltipStyle = { backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--popover-foreground))', fontSize: 11 };
  const chartValueLabel = (value: unknown) => formatNumber(Number(value));
  const chartValueLabelStyle = { fill: 'hsl(var(--foreground))', fontSize: 8, fontWeight: 600 };

  return <section className="mt-4 space-y-4" data-export-id="almacen-cardex">
    <header className="panel rounded-lg border-l-4 border-l-primary p-4 sm:flex sm:items-end sm:justify-between sm:gap-6">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[.16em] text-primary">Kardex · almacenes centrales</p>
        <h2 className="mt-1 font-display text-lg font-semibold">Saldo, consumo y actividad real</h2>
      </div>
    </header>

    {partialScope && <p role="note" data-testid="kardex-scope-note" className="rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-[11px] leading-snug text-foreground">
      <span className="font-semibold text-primary">Kardex filtrado. </span>{scopeNote}
    </p>}

    {lowStockAlerts.length > 0 && <section
      className="mx-auto w-full rounded-lg border border-amber-300 bg-amber-50/80 p-2 sm:w-[94%] sm:p-3"
      role="status"
      aria-live="polite"
      aria-labelledby="warehouse-low-stock-title"
      data-testid="warehouse-low-stock-alerts"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
            <h3 id="warehouse-low-stock-title" className="font-display text-[13px] leading-tight font-semibold text-amber-950">Alertas de stock bajo</h3>
            <span className="text-[9px] leading-tight font-semibold text-amber-800">{lowStockAlerts.length} alertas · Lima ≤{LOW_STOCK_THRESHOLDS.LIMA} / otras regiones ≤{LOW_STOCK_THRESHOLDS.OTHER} und.</span>
          </div>
          <p className="mt-0.5 text-[11px] leading-tight text-amber-900">Avena o Spaghetti: 150 unidades o menos en Lima; 100 o menos en otras regiones.</p>
          <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
            {lowStockAlerts.map((alert) => <li
              key={`${alert.warehouseId}-${alert.productId}`}
              className="flex min-w-0 items-center justify-between gap-2 rounded-md border border-amber-200 bg-background/80 px-2 py-1"
              data-testid={`warehouse-low-stock-${alert.warehouseKey}-${alert.productId.toLowerCase()}`}
            >
              <span className="block min-w-0">
                <span className="block truncate text-[11px] leading-3 font-semibold text-foreground">{alert.warehouse}</span>
                <span className="block text-[10px] leading-3 text-muted-foreground">{alert.product} · {alert.region} ≤{alert.threshold}</span>
              </span>
              <span className="shrink-0 font-data text-xs leading-3 font-bold text-amber-800">{formatNumber(alert.current)} und.</span>
            </li>)}
          </ul>
        </div>
      </div>
    </section>}

    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <Metric label="Saldo central · canje" value={formatNumber(totals.canjeSaldo)} accent="bg-chart-1/10 text-chart-1" />
      <Metric label="Canje Utilizado" value={formatNumber(totals.canjeUse)} accent="bg-chart-3/10 text-chart-3" />
      <Metric label="Saldo panetón · 900 g" value={formatNumber(totals.paneton900Saldo)} accent="bg-chart-2/10 text-chart-2" />
      <Metric label="Saldo panetón · 85 g" value={formatNumber(totals.paneton85Saldo)} accent="bg-chart-2/10 text-chart-2" />
      <Metric label="Contactos" value={formatNumber(contactStats.expected)} accent="bg-chart-4/15 text-chart-4" />
      <Metric label="Panetones utilizados" value={formatNumber(contactStats.used900 + contactStats.used85)} accent="bg-chart-4/15 text-chart-4" />
    </div>

    <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      <article className="panel min-w-0 rounded-lg p-3 sm:p-4" data-export-id="kardex-grafico-canje">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold">Productos de canje</h3>
          {lines.length > 0 && <div className="no-print">{renderExport('kardex-grafico-canje', 'kardex-grafico-productos-canje', canjeChartRows)}</div>}
        </div>
        {lines.length === 0 ? <Empty title="Sin datos de almacén" /> :
          <div className="h-[300px] w-full min-w-0 sm:h-[330px]" role="img" aria-label="Gráfico de stock inicial, utilizado y stock actual por producto de canje">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={canjeChartData} margin={{ top: 22, right: 8, bottom: 22, left: 0 }} barGap={5}>
                <CartesianGrid className="chart-grid" vertical={false} strokeDasharray="3 4" />
                <XAxis dataKey="name" tick={chartAxis} angle={-18} textAnchor="end" interval={0} height={48} axisLine={false} tickLine={false} />
                <YAxis tick={chartAxis} width={48} axisLine={false} tickLine={false} tickFormatter={(value: number) => formatNumber(value)} label={{ value: 'Unidades', angle: -90, position: 'insideLeft', style: chartAxis }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value: number, name: string) => [`${formatNumber(value)} unidades`, name]} labelFormatter={(label) => `Producto: ${label}`} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                {!partialScope && <Bar dataKey="initial" name="Stock inicial" fill="hsl(var(--chart-2))" radius={[3, 3, 0, 0]} maxBarSize={34}>
                  <LabelList dataKey="initial" position="top" offset={3} formatter={chartValueLabel} style={chartValueLabelStyle} />
                </Bar>}
                <Bar dataKey="consumo" name="Utilizado" fill="hsl(var(--chart-3))" radius={[3, 3, 0, 0]} maxBarSize={34}>
                  <LabelList dataKey="consumo" position="top" offset={3} formatter={chartValueLabel} style={chartValueLabelStyle} />
                </Bar>
                <Bar dataKey="saldo" name="Stock actual" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} maxBarSize={34}>
                  <LabelList dataKey="saldo" position="top" offset={3} formatter={chartValueLabel} style={chartValueLabelStyle} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>}
      </article>
      <article className="panel min-w-0 rounded-lg p-3 sm:p-4" data-export-id="kardex-grafico-degustacion">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="font-display text-sm font-semibold">Panetón · degustación</h3>
          {lines.length > 0 && <div className="no-print">{renderExport('kardex-grafico-degustacion', 'kardex-grafico-paneton', panetonChartRows)}</div>}
        </div>
        {lines.length === 0 ? <Empty title="Sin datos de almacén" /> :
          <div className="h-[300px] w-full min-w-0 sm:h-[330px]" role="img" aria-label="Gráfico de stock inicial, utilizado y stock actual para panetones">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={panetonChartData} margin={{ top: 22, right: 8, bottom: 14, left: 0 }} barGap={8}>
                <CartesianGrid className="chart-grid" vertical={false} strokeDasharray="3 4" />
                <XAxis dataKey="name" tick={chartAxis} interval={0} axisLine={false} tickLine={false} />
                <YAxis tick={chartAxis} width={48} axisLine={false} tickLine={false} tickFormatter={(value: number) => formatNumber(value)} label={{ value: 'Unidades', angle: -90, position: 'insideLeft', style: chartAxis }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value: number, name: string) => [`${formatNumber(value)} unidades`, name]} labelFormatter={(label) => `Presentación: ${label}`} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                {!partialScope && <Bar dataKey="initial" name="Stock inicial" fill="hsl(var(--chart-2))" radius={[3, 3, 0, 0]} maxBarSize={52}>
                  <LabelList dataKey="initial" position="top" offset={3} formatter={chartValueLabel} style={chartValueLabelStyle} />
                </Bar>}
                <Bar dataKey="consumo" name="Utilizado" fill="hsl(var(--chart-3))" radius={[3, 3, 0, 0]} maxBarSize={52}>
                  <LabelList dataKey="consumo" position="top" offset={3} formatter={chartValueLabel} style={chartValueLabelStyle} />
                </Bar>
                <Bar dataKey="saldo" name="Stock actual" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} maxBarSize={52}>
                  <LabelList dataKey="saldo" position="top" offset={3} formatter={chartValueLabel} style={chartValueLabelStyle} />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>}
      </article>
    </div>

    <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3" data-testid="warehouse-stock-panels">
      <article className="panel flex min-w-0 flex-col overflow-hidden rounded-lg lg:min-h-[370px]" data-export-id="almacen-stock-detalle" data-testid="global-warehouse-inventory">
        <div className="flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4 lg:min-h-[132px]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-primary">Inventario central</p>
            <h3 className="font-display mt-1 text-sm font-semibold">Saldo global por producto</h3>
          </div>
          {globalLines.length > 0 && <div className="no-print">{renderExport('almacen-stock-detalle', 'saldo-global-por-producto', productInventoryRows)}</div>}
        </div>
        {globalLines.length === 0 ? <div className="p-3"><Empty title="Sin datos de inventario" /></div> :
          <div className="min-h-0 flex-1 overflow-auto scrollbar-thin">
            <table className="warehouse-cardex-compact-table warehouse-product-table w-full">
              <thead className="bg-secondary/60"><tr>
                <th className={`${compactTh} w-[25%]`}>Producto</th>
                <th className={`${compactThr} w-[25%]`}>Stock inicial</th>
                <th className={`${compactThr} w-[25%]`}>Unidades utilizadas</th>
                <th className={`${compactThr} w-[25%]`}>Saldo actual</th>
              </tr></thead>
              <tbody>{productInventoryRows.map((product) => <tr key={product.Producto} className="border-t border-border/60">
                <td className={`${compactTd} break-words`}>{product.Producto}</td>
                <td className={`${compactTdr} whitespace-nowrap`}>{showNumber(product['Stock inicial'])}</td>
                <td className={`${compactTdr} whitespace-nowrap`}>{formatNumber(product['Unidades utilizadas'])}</td>
                <td className={`${compactTdr} whitespace-nowrap ${product['Saldo actual'] < 0 ? 'text-destructive' : ''}`}>{formatNumber(product['Saldo actual'])}</td>
              </tr>)}</tbody>
            </table>
          </div>}
      </article>

      <article className="panel flex min-w-0 flex-col overflow-hidden rounded-lg lg:min-h-[370px]" data-export-id="almacen-stock-por-almacen" data-testid="warehouse-stock-summary">
        <div className="flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4 lg:min-h-[132px]">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-primary">Solo almacenes</p>
            <h3 className="font-display mt-1 text-sm font-semibold">Stock total por almacén</h3>
            <p className="mt-1 text-[10px] text-muted-foreground">Unidades centrales por almacén.</p>
          </div>
          {warehouseInventoryRows.length > 0 && <div className="no-print">{renderExport('almacen-stock-por-almacen', 'stock-total-por-almacen', warehouseInventoryExportRows)}</div>}
        </div>
        {warehouseInventoryRows.length === 0 ? <div className="p-3"><Empty title="Sin saldos de almacén" /></div> :
          <div className="min-h-0 max-h-[270px] flex-1 overflow-auto scrollbar-thin">
            <table className="warehouse-cardex-compact-table warehouse-stock-table w-full">
              <thead className="sticky top-0 z-20 bg-secondary">
                <tr>
                  <th className={`${compactTh} w-[34%]`}>Almacén</th>
                  <th className={`${compactThr} w-[22%]`}>Stock inicial</th>
                  <th className={`${compactThr} w-[24%]`}>Utilizado</th>
                  <th className={`${compactThr} w-[20%]`}>Stock actual</th>
                </tr>
              </thead>
              <tbody>{warehouseInventoryRows.map((row) => <tr
                key={row.warehouseId}
                className="border-t border-border/60"
                data-testid={`warehouse-stock-row-${row.warehouseKey}`}
              >
                <td className={`${compactTd} font-medium`}><span className="block truncate" title={row.warehouse}>{row.warehouse}</span></td>
                <td className={`${compactTdr} whitespace-nowrap`}>{showNumber(initialOrDash(row.initial))}</td>
                <td className={`${compactTdr} whitespace-nowrap`}>{formatNumber(row.used)}</td>
                <td className={`${compactTdr} whitespace-nowrap`}>{formatNumber(row.current)}</td>
              </tr>)}</tbody>
              <tfoot className="sticky bottom-0 z-20 border-t border-border bg-secondary">
                <tr>
                  <td className={`${compactTd} font-semibold`}>Total general</td>
                  <td className={`${compactTdr} font-semibold`}>{showNumber(initialOrDash(warehouseInventoryTotals.initial))}</td>
                  <td className={`${compactTdr} font-semibold`}>{formatNumber(warehouseInventoryTotals.used)}</td>
                  <td className={`${compactTdr} font-semibold`}>{formatNumber(warehouseInventoryTotals.current)}</td>
                </tr>
              </tfoot>
            </table>
          </div>}
      </article>

      <article className="panel flex min-w-0 flex-col overflow-hidden rounded-lg lg:min-h-[370px]" data-export-id="almacen-degustacion-mercados" data-testid="warehouse-market-details">
        <div className="flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4 lg:min-h-[132px]">
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[.14em] text-chart-2">Degustación · actividad por mercado</p>
            <h3 className="font-display mt-1 text-sm font-semibold">Detalle por región y mercado</h3>
          </div>
          {marketTastingRows.length > 0 && <div className="no-print">{renderExport('almacen-degustacion-mercados', 'degustacion-por-region-ciudad-mercado', marketTastingExportRows)}</div>}
        </div>
        {marketTastingRows.length === 0 ? <div className="p-3"><Empty title="Sin consumo de degustación" /></div> :
          <div className="min-h-0 max-h-[270px] flex-1 overflow-auto scrollbar-thin">
            <table className="warehouse-cardex-compact-table warehouse-market-table w-full">
              <thead className="sticky top-0 z-20 bg-secondary"><tr>
                <th className={`${compactTh} w-[35%]`}>Región / mercado / almacén</th>
                <th className={`${compactThr} w-[20%]`} title="Stock inicial del almacén"><span>Stock</span><span className="block">inicial</span></th>
                <th className={`${compactThr} w-[17%]`} title="Panetones usados"><span>Panes</span><span className="block">usados</span></th>
                <th className={`${compactThr} w-[28%]`}>Contactos</th>
              </tr></thead>
              <tbody>{marketTastingDetails.map((row) => <tr key={`${row.warehouseId}-${row.marketId}`} className="border-t border-border/60">
                <td className={`${compactTd} align-top`}>
                  <span className="block truncate text-[9px] uppercase tracking-wide text-muted-foreground">{row.region}</span>
                  <span className="block truncate font-medium" title={row.market}>{row.market}</span>
                  <span className="block truncate text-[9px] text-muted-foreground" title={row.warehouse}>{row.warehouse}</span>
                </td>
                <td className={`${compactTdr} align-top`}>{row.showInitialStock ? row.initialStockWarehouse === null ? 'Sin dato' : formatNumber(row.initialStockWarehouse) : <span className="text-[8px] text-muted-foreground xl:text-[9px]" title="Stock inicial compartido">Compart.</span>}</td>
                <td className={`${compactTdr} align-top whitespace-nowrap`}>{formatNumber(row.panetonesUsed)}</td>
                <td className={`${compactTdr} align-top whitespace-nowrap`}>{formatNumber(row.contactsExpected)}</td>
              </tr>)}</tbody>
              <tfoot className="sticky bottom-0 z-20 border-t border-border bg-secondary">
                <tr>
                  <td className={`${compactTd} font-semibold`}>Total general</td>
                  <td className={compactTdr}>{formatNumber(marketTastingTotals.initialStockWarehouse)}{marketTastingTotals.missingInitial ? ' (parcial)' : ''}</td>
                  <td className={compactTdr}>{formatNumber(marketTastingTotals.panetonesUsed)}</td>
                  <td className={compactTdr}>{formatNumber(marketTastingTotals.contactsExpected)}</td>
                </tr>
              </tfoot>
            </table>
          </div>}
      </article>
    </div>

    <CanjeStockMatrix
      title="Stock de canjes y degustación por ciudad y almacén"
      rows={[...warehouseCanjeRows, ...warehouseTastingRows]}
      initialLabel="Stock inicial"
      usedLabel="Utilizado"
      currentLabel="Saldo actual"
      emptyTitle="Sin saldos de canje o degustación por almacén"
      targetId="almacen-canje-y-degustacion-por-almacen"
      fileName="stock-canjes-degustacion-ciudad-almacen"
      productOrder={['AVENA', 'SPAGHETTI', 'BATEA', 'MANDIL', 'PANETON_900G', 'PANETON_85G']}
      hideInitial={partialScope}
      renderExport={renderExport}
    />

  </section>;
}

type PromoGroup = { promotor: string; rows: SalesRow[] };
type MarketGroup = { market: string; promoters: Map<string, PromoGroup> };
type WhGroup = { id: string; name: string; markets: Map<string, MarketGroup> };

const sum = (rows: SalesRow[], f: (r: SalesRow) => number) => rows.reduce((t, r) => t + (Number(f(r)) || 0), 0);
const stats = (rows: SalesRow[]) => ({
  ops: sum(rows, (r) => r.numeroCanjes), deliv: sum(rows, (r) => r.unidadesCanjeEntregadas ?? 0),
  units: sum(rows, (r) => r.unidadesTotales), soles: sum(rows, (r) => r.ingresoTotal), sales: rows.length,
});

export function WarehouseSalesHierarchy({ rows, onSelectWarehouse, onSelectMarket, renderExport }: {
  rows: SalesRow[]; onSelectWarehouse: (warehouseId: string, warehouseName: string) => void; onSelectMarket: (market: string, warehouseId: string) => void; renderExport: Export;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, WhGroup>();
    rows.forEach((r) => {
      const name = r.almacen || 'Sin almacén'; const id = r.almacenId || name;
      const w = map.get(id) ?? { id, name, markets: new Map() }; map.set(id, w);
      const mk = r.mercado || 'Sin mercado';
      const m = w.markets.get(mk) ?? { market: mk, promoters: new Map() }; w.markets.set(mk, m);
      const p = r.promotor || 'Sin promotor';
      const g = m.promoters.get(p) ?? { promotor: p, rows: [] }; g.rows.push(r); m.promoters.set(p, g);
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [rows]);

  const exportRows = groups.flatMap((w) => [...w.markets.values()].flatMap((m) => [...m.promoters.values()].map((p) => {
    const s = stats(p.rows);
    return { Almacén: w.name, Mercado: m.market, Promotor: p.promotor, 'Ventas': s.sales, 'Operaciones de canje': s.ops, 'Entregas físicas de canje': s.deliv, 'Unidades vendidas': s.units, 'Ingresos (S/)': s.soles, 'Códigos de venta': p.rows.map((r) => r.codigoVenta).join(', ') };
  })));
  const total = stats(rows);

  return <section className="mt-4" data-export-id="almacen-jerarquia">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h3 className="font-display text-sm font-semibold">Ventas reales: almacén, mercado, promotor</h3>
      </div>
      {rows.length > 0 && <div className="no-print">{renderExport('almacen-jerarquia', 'ventas-almacen-mercado-promotor', exportRows)}</div>}
    </div>
    {rows.length === 0 ? <Empty title="Sin ventas para estos filtros" /> : <>
      <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Metric label="Operaciones" value={formatNumber(total.ops)} accent="bg-chart-3/10 text-chart-3" />
        <Metric label="Entregas físicas" value={formatNumber(total.deliv)} accent="bg-chart-1/10 text-chart-1" />
        <Metric label="Unidades" value={formatNumber(total.units)} accent="bg-chart-2/10 text-chart-2" />
        <Metric label="Ingresos" value={formatMoney(total.soles)} accent="bg-chart-4/15 text-chart-4" />
      </div>
      <div className="space-y-3">
        {groups.map((w) => {
          const all = [...w.markets.values()].flatMap((m) => [...m.promoters.values()].flatMap((p) => p.rows));
          const ws = stats(all);
          return <article key={w.id} className="panel rounded-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 p-3">
              <button type="button" onClick={() => onSelectWarehouse(w.id, w.name)} className="text-left font-display text-sm font-semibold text-primary hover:underline">{w.name}</button>
              <p className="font-data text-[11px] text-muted-foreground">{formatNumber(ws.ops)} op. · {formatNumber(ws.deliv)} entregas · {formatNumber(ws.units)} uds · {formatMoney(ws.soles)}</p>
            </div>
            <div className="overflow-x-auto border-t border-border scrollbar-thin">
              <table className="w-full">
                <thead><tr><th className={th}>Mercado</th><th className={th}>Promotor</th><th className={thr}>Ventas</th><th className={thr}>Operaciones</th><th className={thr}>Entregas físicas</th><th className={thr}>Unidades</th><th className={thr}>Ingresos</th><th className={th}>Detalle de ventas</th></tr></thead>
                <tbody>
                  {[...w.markets.values()].flatMap((m) => [...m.promoters.values()].map((p) => {
                    const s = stats(p.rows);
                    return <tr key={`${m.market}-${p.promotor}`} className="border-t border-border/60 align-top">
                      <td className={td}><button type="button" onClick={() => onSelectMarket(m.market, w.id)} className="font-semibold text-primary hover:underline">{m.market}</button></td>
                      <td className={`${td} font-semibold ${p.rows[0]?.promotorActivo === true ? 'text-emerald-600 dark:text-emerald-400' : p.rows[0]?.promotorActivo === false ? 'text-slate-400 dark:text-slate-500' : ''}`}>{p.promotor}</td>
                      <td className={tdr}>{formatNumber(s.sales)}</td>
                      <td className={tdr}>{formatNumber(s.ops)}</td>
                      <td className={tdr}>{formatNumber(s.deliv)}</td>
                      <td className={tdr}>{formatNumber(s.units)}</td>
                      <td className={tdr}>{formatMoney(s.soles)}</td>
                      <td className={td}>
                        <details>
                          <summary className="cursor-pointer text-[11px] font-semibold text-primary">{p.rows.length} {p.rows.length === 1 ? 'venta' : 'ventas'}</summary>
                          <ul className="mt-1 space-y-1">
                            {p.rows.map((r) => <li key={r.codigoVenta} className="text-[11px] text-muted-foreground">
                              <span className="font-data text-foreground">{r.codigoVenta}</span> · {r.fecha} · {formatNumber(r.unidadesTotales)} uds · {formatMoney(r.ingresoTotal)} · {r.numeroCanjes} op.
                              <span className="block">Entrega: {r.detalleCanjesRealizados || (r.unidadesCanjeEntregadas ? `${formatNumber(r.unidadesCanjeEntregadas)} unidades` : 'Sin canje entregado')}</span>
                            </li>)}
                          </ul>
                        </details>
                      </td>
                    </tr>;
                  }))}
                </tbody>
              </table>
            </div>
          </article>;
        })}
      </div>
    </>}
  </section>;
}

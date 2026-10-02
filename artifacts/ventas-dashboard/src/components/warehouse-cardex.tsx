import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { TASTING_CONTACTS_FORMULA, tastingContactsForRow, formatMoney, formatNumber, regionDisplayName } from '@/lib/sales';
import type { MarketTastingRow, SalesRow } from '@/lib/sales';
import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

type StockRow = SalesRow;
type Export = (id: string, fileName: string, rows: Record<string, unknown>[]) => ReactNode;

const PRODUCT_LABELS: Record<string, string> = {
  AVENA: 'Avena', SPAGHETTI: 'Spaghetti', BATEA: 'Batea', MANDIL: 'Mandil',
  PANETON_900G: 'Panetón 900 g', PANETON_85G: 'Panetón 85 g',
};
const STOCK_PRODUCT_IDS = ['AVENA', 'SPAGHETTI', 'BATEA', 'MANDIL', 'PANETON_900G', 'PANETON_85G'];

type Line = { productId: string; product: string; saldo: number; consumo: number };

function summarizeProducts(lines: Line[]) {
  return STOCK_PRODUCT_IDS.map((id) => {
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

function Empty({ title, text }: { title: string; text: string }) {
  return <div className="rounded-lg border border-dashed border-border bg-secondary/40 p-6 text-center">
    <p className="font-display text-sm font-semibold">{title}</p>
    <p className="mx-auto mt-1 max-w-md text-xs text-muted-foreground">{text}</p>
  </div>;
}

function Metric({ label, value, detail, accent }: { label: string; value: string; detail: string; accent: string }) {
  return <div className="panel rounded-lg p-3">
    <span className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${accent}`}>{label}</span>
    <p className="font-data mt-2 text-xl font-semibold tabular-nums">{value}</p>
    <p className="mt-0.5 text-[11px] text-muted-foreground">{detail}</p>
  </div>;
}

const th = 'px-3 py-2 text-left text-[10px] font-semibold uppercase tracking-wide text-muted-foreground';
const thr = th.replace('text-left', 'text-right');
const td = 'px-3 py-2 text-xs';
const tdr = 'px-3 py-2 text-right text-xs font-data tabular-nums';

export function WarehouseCardex({ stockRows, globalStockRows, marketTastingRows, salesRows, onWarehouseSelect, renderExport }: {
  stockRows: StockRow[]; globalStockRows: StockRow[]; marketTastingRows: MarketTastingRow[]; salesRows: SalesRow[]; onWarehouseSelect: (warehouseId: string, warehouseName: string) => void; renderExport: Export;
}) {
  const lines = useMemo(() => (stockRows ?? []).map(toLine), [stockRows]);
  const globalLines = useMemo(() => (globalStockRows ?? []).map(toLine), [globalStockRows]);
  const marketTastingDetails = useMemo(() => {
    const seen = new Set<string>();
    return marketTastingRows.map((row) => {
      const key = `${row.warehouseId}\u001f${row.productId}`;
      const showInitialStock = !seen.has(key);
      seen.add(key);
      return { ...row, showInitialStock };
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
  const canjeProducts = products.filter((product) => ['AVENA', 'SPAGHETTI', 'BATEA', 'MANDIL'].includes(product.id));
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
    sales: (salesRows ?? []).length,
    delivered: (salesRows ?? []).reduce((total, row) => total + (Number(row.unidadesCanjeEntregadas) || 0), 0),
  }), [canjeProducts, panetonProducts, salesRows]);

  const marketActivity = useMemo(() => {
    const groups = new Map<string, { region: string; warehouse: string; warehouseId: string; rows: SalesRow[] }>();
    (salesRows ?? []).forEach((row) => {
      const region = regionDisplayName(row) || 'Sin región registrada';
      const warehouse = row.almacen || 'Sin almacén registrado';
      const warehouseId = row.almacenId || row.almacen || '';
      const key = [region, warehouseId].join('\u001f');
      const group = groups.get(key) ?? { region, warehouse, warehouseId, rows: [] };
      group.rows.push(row);
      groups.set(key, group);
    });
    return [...groups.values()].sort((a, b) =>
      a.region.localeCompare(b.region, 'es') || a.warehouse.localeCompare(b.warehouse, 'es'));
  }, [salesRows]);

  const productInventoryRows = [...globalProducts].sort((a, b) => a.name.localeCompare(b.name, 'es')).map((product) => ({
    Producto: product.name,
    'Stock inicial': product.saldo + product.consumo,
    'Consumo de origen': product.consumo,
    'Saldo actual': product.saldo,
  }));
  const marketExportRows = marketActivity.map((group) => ({
    Región: group.region, 'Almacén asociado': group.warehouse,
    'Vtas Totales': group.rows.length,
    'Vtas con Canje': group.rows.reduce((sum, row) => sum + (Number(row.numeroCanjes) || 0), 0),
    'Elementos de Canje': group.rows.some((row) => row.unidadesCanjeEntregadas != null)
      ? group.rows.reduce((sum, row) => sum + (Number(row.unidadesCanjeEntregadas) || 0), 0) : '',
    'Unidades vendidas': group.rows.reduce((sum, row) => sum + (Number(row.unidadesTotales) || 0), 0),
    'Ingresos (S/)': group.rows.reduce((sum, row) => sum + (Number(row.ingresoTotal) || 0), 0),
  }));
  const marketTastingExportRows = [
    ...marketTastingDetails.map((row) => ({
      Región: row.region,
      Ciudad: row.city,
      Mercado: row.market,
      'Almacén asociado': row.warehouse,
      Presentación: row.product,
      'Stock inicial del almacén': row.showInitialStock ? row.initialStockWarehouse ?? 'Sin dato' : '',
      'Panetones usados': row.panetonesUsed,
      Contactos: row.contactsExpected,
    })),
    {
      Región: 'Total general',
      Ciudad: '',
      Mercado: '',
      'Almacén asociado': '',
      Presentación: '',
      'Stock inicial del almacén': marketTastingTotals.missingInitial ? 'Total parcial: ' + marketTastingTotals.initialStockWarehouse : marketTastingTotals.initialStockWarehouse,
      'Panetones usados': marketTastingTotals.panetonesUsed,
      Contactos: marketTastingTotals.contactsExpected,
    },
  ];
  const canjeChartRows = canjeProducts.map((product) => ({
    Producto: product.name,
    'Saldo actual (unidades)': product.saldo,
    'Consumo registrado en origen (unidades)': product.consumo,
  }));
  const panetonChartRows = panetonProducts.map((product) => ({
    Presentación: product.name,
    'Saldo actual (unidades)': product.saldo,
    'Consumo registrado en origen (unidades)': product.consumo,
  }));
  const chartAxis = { fontSize: 10, fill: 'hsl(var(--muted-foreground))' };
  const tooltipStyle = { backgroundColor: 'hsl(var(--popover))', border: '1px solid hsl(var(--border))', borderRadius: 8, color: 'hsl(var(--popover-foreground))', fontSize: 11 };

  return <section className="mt-4 space-y-4" data-export-id="almacen-cardex">
    <header className="panel rounded-lg border-l-4 border-l-primary p-4 sm:flex sm:items-end sm:justify-between sm:gap-6">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[.16em] text-primary">Kardex · almacenes centrales</p>
        <h2 className="mt-1 font-display text-lg font-semibold">Saldo, consumo y actividad real</h2>
        <p className="mt-1 max-w-3xl text-[11px] leading-relaxed text-muted-foreground">
          El saldo actual ya contempla los movimientos del aplicativo. El consumo de origen y las entregas reales de ventas son medidas distintas: no se descuentan ni se redistribuyen entre mercados.
        </p>
      </div>
    </header>

    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <Metric label="Saldo central · canje" value={formatNumber(totals.canjeSaldo)} detail="Saldo actual de los 4 productos de canje" accent="bg-chart-1/10 text-chart-1" />
      <Metric label="Consumo de origen · canje" value={formatNumber(totals.canjeUse)} detail="Uso registrado por el aplicativo fuente" accent="bg-chart-3/10 text-chart-3" />
      <Metric label="Saldo panetón · 900 g" value={formatNumber(totals.paneton900Saldo)} detail="Saldo central de esta presentación" accent="bg-chart-2/10 text-chart-2" />
      <Metric label="Saldo panetón · 85 g" value={formatNumber(totals.paneton85Saldo)} detail="Saldo central de esta presentación" accent="bg-chart-2/10 text-chart-2" />
      <Metric label="Contactos" value={formatNumber(contactStats.expected)} detail={`${formatNumber(contactStats.used900)} × 80 + ${formatNumber(contactStats.used85)} × 10`} accent="bg-chart-4/15 text-chart-4" />
      <Metric label="Panetones utilizados" value={formatNumber(contactStats.used900 + contactStats.used85)} detail={`${formatNumber(contactStats.used900)} de 900 g · ${formatNumber(contactStats.used85)} de 85 g`} accent="bg-chart-4/15 text-chart-4" />
    </div>
    <p className="-mt-2 text-[10px] text-muted-foreground">{formatNumber(totals.sales)} ventas reales · {formatNumber(totals.delivered)} unidades de canje informadas*. *Entregas sin dato no se suman. Contactos = panetones usados de {TASTING_CONTACTS_FORMULA}, según movimientos de degustación del almacén.</p>

    <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      <article className="panel min-w-0 rounded-lg p-3 sm:p-4" data-export-id="kardex-grafico-canje">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <div><h3 className="font-display text-sm font-semibold">Productos de canje</h3><p className="text-[10px] text-muted-foreground">Unidades · saldo central frente a consumo registrado en origen</p></div>
          <div className="flex items-center gap-2"><span className="rounded bg-secondary px-2 py-1 text-[10px] text-muted-foreground">No son entregas de ventas</span>{lines.length > 0 && <div className="no-print">{renderExport('kardex-grafico-canje', 'kardex-grafico-productos-canje', canjeChartRows)}</div>}</div>
        </div>
        {lines.length === 0 ? <Empty title="Sin datos de almacén" text="No hay saldos ni consumos de origen para mostrar con los filtros actuales." /> :
          <div className="h-[300px] w-full min-w-0 sm:h-[330px]" role="img" aria-label="Gráfico agrupado de saldo central y consumo de origen para productos de canje">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={canjeProducts} margin={{ top: 8, right: 8, bottom: 22, left: 0 }} barGap={5}>
                <CartesianGrid className="chart-grid" vertical={false} strokeDasharray="3 4" />
                <XAxis dataKey="name" tick={chartAxis} angle={-18} textAnchor="end" interval={0} height={48} axisLine={false} tickLine={false} />
                <YAxis tick={chartAxis} width={48} axisLine={false} tickLine={false} tickFormatter={(value: number) => formatNumber(value)} label={{ value: 'Unidades', angle: -90, position: 'insideLeft', style: chartAxis }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value: number, name: string) => [`${formatNumber(value)} unidades`, name]} labelFormatter={(label) => `Producto: ${label}`} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="saldo" name="Saldo actual central" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} maxBarSize={34} />
                <Bar dataKey="consumo" name="Consumo registrado en origen" fill="hsl(var(--chart-3))" radius={[3, 3, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>}
      </article>
      <article className="panel min-w-0 rounded-lg p-3 sm:p-4" data-export-id="kardex-grafico-degustacion">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <div><h3 className="font-display text-sm font-semibold">Panetón · degustación</h3><p className="text-[10px] text-muted-foreground">Unidades · 900 g y 85 g comparados sin conversión</p></div>
          <div className="flex items-center gap-2"><span className="rounded bg-secondary px-2 py-1 text-[10px] text-muted-foreground">Presentaciones distintas</span>{lines.length > 0 && <div className="no-print">{renderExport('kardex-grafico-degustacion', 'kardex-grafico-paneton', panetonChartRows)}</div>}</div>
        </div>
        {lines.length === 0 ? <Empty title="Sin datos de almacén" text="No hay saldos ni consumos de origen para mostrar con los filtros actuales." /> :
          <div className="h-[300px] w-full min-w-0 sm:h-[330px]" role="img" aria-label="Gráfico agrupado de saldo central y consumo registrado para panetón de 900 y 85 gramos">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={panetonProducts} margin={{ top: 8, right: 8, bottom: 14, left: 0 }} barGap={8}>
                <CartesianGrid className="chart-grid" vertical={false} strokeDasharray="3 4" />
                <XAxis dataKey="name" tick={chartAxis} interval={0} axisLine={false} tickLine={false} />
                <YAxis tick={chartAxis} width={48} axisLine={false} tickLine={false} tickFormatter={(value: number) => formatNumber(value)} label={{ value: 'Unidades', angle: -90, position: 'insideLeft', style: chartAxis }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(value: number, name: string) => [`${formatNumber(value)} unidades`, name]} labelFormatter={(label) => `Presentación: ${label}`} />
                <Legend wrapperStyle={{ fontSize: 10 }} />
                <Bar dataKey="saldo" name="Saldo actual central" fill="hsl(var(--chart-1))" radius={[3, 3, 0, 0]} maxBarSize={52} />
                <Bar dataKey="consumo" name="Consumo registrado en origen" fill="hsl(var(--chart-3))" radius={[3, 3, 0, 0]} maxBarSize={52} />
              </BarChart>
            </ResponsiveContainer>
          </div>}
      </article>
    </div>

    <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.5fr)]">
    <article className="panel overflow-hidden rounded-lg" data-export-id="almacen-stock-detalle">
      <div className="flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4">
        <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-primary">Inventario central</p><h3 className="font-display mt-1 text-sm font-semibold">Saldo global por producto</h3><p className="text-[10px] text-muted-foreground">Totales de todos los almacenes, independientes de los filtros. Stock inicial del reporte = saldo actual + consumo de origen.</p></div>
        {globalLines.length > 0 && <div className="no-print">{renderExport('almacen-stock-detalle', 'saldo-global-por-producto', productInventoryRows)}</div>}
      </div>
      {globalLines.length === 0 ? <div className="p-3"><Empty title="Sin datos de inventario" text="No hay saldos centrales en la fuente de inventario. La actividad comercial se presenta por separado." /></div> :
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full">
            <thead className="bg-secondary/60"><tr><th className={th}>Producto</th><th className={thr}>Stock inicial</th><th className={thr}>Consumo de origen</th><th className={thr}>Saldo actual</th></tr></thead>
            <tbody>{productInventoryRows.map((product) => <tr key={product.Producto} className="border-t border-border/60">
              <td className={td}>{product.Producto}</td>
              <td className={tdr}>{formatNumber(product['Stock inicial'])}</td>
              <td className={tdr}>{formatNumber(product['Consumo de origen'])}</td>
              <td className={`${tdr} ${product['Saldo actual'] < 0 ? 'text-destructive' : ''}`}>{formatNumber(product['Saldo actual'])}</td>
            </tr>)}</tbody>
          </table>
        </div>}
    </article>

    <article className="panel overflow-hidden rounded-lg" data-export-id="almacen-degustacion-mercados">
      <div className="flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.14em] text-chart-2">Degustación · actividad por mercado</p>
          <h3 className="font-display mt-1 text-sm font-semibold">Detalle por región, ciudad y mercado</h3>
          <p className="text-[10px] text-muted-foreground">Mercados con consumo en movimientos de almacén. Contactos: {TASTING_CONTACTS_FORMULA}. Stock inicial del reporte = saldo actual + consumo de origen del almacén, mostrado una sola vez por presentación; «Compartido» no es una asignación al mercado. El total inicial corresponde a los almacenes y presentaciones con consumo.</p>
        </div>
        {marketTastingRows.length > 0 && <div className="no-print">{renderExport('almacen-degustacion-mercados', 'degustacion-por-region-ciudad-mercado', marketTastingExportRows)}</div>}
      </div>
      {marketTastingRows.length === 0 ? <div className="p-3"><Empty title="Sin consumo de degustación" text="No hay movimientos de panetones utilizados para degustación en la fuente actual." /></div> :
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full">
            <thead className="bg-secondary/60"><tr>
              <th className={th}>Región</th>
              <th className={th}>Ciudad</th>
              <th className={th}>Mercado</th>
              <th className={th}><span>Almacén</span><span className="block">asociado</span></th>
              <th className={th}>Presentación</th>
              <th className={thr}><span>Stock inicial</span><span className="block">del almacén</span></th>
              <th className={thr}><span>Panetones</span><span className="block">usados</span></th>
              <th className={thr}>Contactos</th>
            </tr></thead>
            <tbody>{marketTastingDetails.map((row) => <tr key={`${row.warehouseId}-${row.marketId}-${row.productId}`} className="border-t border-border/60">
              <td className={td}>{row.region}</td>
              <td className={td}>{row.city}</td>
              <td className={td}>{row.market}</td>
              <td className={td}>{row.warehouse}</td>
              <td className={td}>{row.product}</td>
              <td className={tdr}>{row.showInitialStock ? row.initialStockWarehouse === null ? 'Sin dato' : formatNumber(row.initialStockWarehouse) : <span className="text-muted-foreground">Compartido</span>}</td>
              <td className={tdr}>{formatNumber(row.panetonesUsed)}</td>
              <td className={tdr}>{formatNumber(row.contactsExpected)}</td>
            </tr>)}</tbody>
            <tfoot className="border-t border-border bg-secondary/40">
              <tr>
                <td className="px-3 py-2 text-xs font-semibold" colSpan={5}>Total general</td>
                <td className={tdr}>{formatNumber(marketTastingTotals.initialStockWarehouse)}{marketTastingTotals.missingInitial ? ' (parcial)' : ''}</td>
                <td className={tdr}>{formatNumber(marketTastingTotals.panetonesUsed)}</td>
                <td className={tdr}>{formatNumber(marketTastingTotals.contactsExpected)}</td>
              </tr>
            </tfoot>
          </table>
        </div>}
    </article>

    </div>

    <article className="panel overflow-hidden rounded-lg" data-export-id="almacen-cardex-mercados">
      <div className="flex flex-wrap items-end justify-between gap-3 p-3 sm:p-4">
        <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-chart-3">Actividad comercial</p><h3 className="font-display mt-1 text-sm font-semibold">Ventas reales por región y almacén</h3><p className="text-[10px] text-muted-foreground">Entregas físicas de venta usan el dato reportado; nunca se mezclan con consumo del almacén.</p></div>
        {marketActivity.length > 0 && <div className="no-print">{renderExport('almacen-cardex-mercados', 'actividad-real-por-region-almacen', marketExportRows)}</div>}
      </div>
      {marketActivity.length === 0 ? <div className="p-3"><Empty title="Sin actividad de ventas real" text="No hay ventas registradas para estos filtros. Los saldos centrales anteriores permanecen visibles sin ventas." /></div> :
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full">
            <thead className="bg-secondary/60"><tr>
              <th className={th}>Región</th>
              <th className={th}><span>Almacén</span><span className="block">asociado</span></th>
              <th className={thr}><span>Vtas</span><span className="block">Totales</span></th>
              <th className={thr}><span>Vtas con</span><span className="block">Canje</span></th>
              <th className={thr}><span>Elementos de</span><span className="block">Canje</span></th>
              <th className={thr}><span>Unidades</span><span className="block">vendidas</span></th>
              <th className={thr}>Ingresos</th>
            </tr></thead>
            <tbody>{marketActivity.map((group) => {
              const hasDeliveries = group.rows.some((row) => row.unidadesCanjeEntregadas != null);
              const delivered = group.rows.reduce((sum, row) => sum + (Number(row.unidadesCanjeEntregadas) || 0), 0);
              return <tr key={`${group.region}-${group.warehouseId}`} className="border-t border-border/60">
                <td className={td}>{group.region}</td>
                <td className={td}>{group.warehouseId ? <button type="button" onClick={() => onWarehouseSelect(group.warehouseId, group.warehouse)} className="text-primary hover:underline">{group.warehouse}</button> : group.warehouse}</td>
                <td className={tdr}>{formatNumber(group.rows.length)}</td>
                <td className={tdr}>{formatNumber(group.rows.reduce((sum, row) => sum + (Number(row.numeroCanjes) || 0), 0))}</td>
                <td className={tdr} title={hasDeliveries && group.rows.some((row) => row.unidadesCanjeEntregadas == null) ? 'Suma de unidades reportadas; algunas ventas no informan el dato.' : undefined}>{hasDeliveries ? formatNumber(delivered) : '—'}</td>
                <td className={tdr}>{formatNumber(group.rows.reduce((sum, row) => sum + (Number(row.unidadesTotales) || 0), 0))}</td>
                <td className={tdr}>{formatMoney(group.rows.reduce((sum, row) => sum + (Number(row.ingresoTotal) || 0), 0))}</td>
              </tr>;
            })}</tbody>
          </table>
        </div>}
      {marketActivity.length > 0 && <p className="border-t border-border px-3 py-2 text-[10px] text-muted-foreground">Entregas reportadas: valores faltantes no se interpretan como cero ni se imputan; la suma incluye solo unidades informadas.</p>}
    </article>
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
        <p className="text-[11px] text-muted-foreground">Actividad comercial real, independiente del saldo central. Las entregas físicas son lo realmente entregado en cada canje.</p>
      </div>
      {rows.length > 0 && <div className="no-print">{renderExport('almacen-jerarquia', 'ventas-almacen-mercado-promotor', exportRows)}</div>}
    </div>
    {rows.length === 0 ? <Empty title="Sin ventas para estos filtros" text="No hay ventas reales con los filtros actuales. Los almacenes sin ventas siguen visibles con su saldo en el kardex central." /> : <>
      <div className="mb-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Metric label="Operaciones" value={formatNumber(total.ops)} detail={`${formatNumber(total.sales)} ventas`} accent="bg-chart-3/10 text-chart-3" />
        <Metric label="Entregas físicas" value={formatNumber(total.deliv)} detail="Unidades de canje entregadas" accent="bg-chart-1/10 text-chart-1" />
        <Metric label="Unidades" value={formatNumber(total.units)} detail="Unidades vendidas" accent="bg-chart-2/10 text-chart-2" />
        <Metric label="Ingresos" value={formatMoney(total.soles)} detail="Total de ventas filtradas" accent="bg-chart-4/15 text-chart-4" />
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
                      <td className={td}>{p.promotor}</td>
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

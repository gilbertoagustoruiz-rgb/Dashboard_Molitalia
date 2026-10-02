import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { CONTACTS_PER_PANETON, formatMoney, formatNumber } from '@/lib/sales';
import type { SalesRow } from '@/lib/sales';

type StockRow = SalesRow;
type Export = (id: string, fileName: string, rows: Record<string, unknown>[]) => ReactNode;

const PRODUCT_LABELS: Record<string, string> = {
  AVENA: 'Avena', SPAGHETTI: 'Spaghetti', BATEA: 'Batea', MANDIL: 'Mandil',
  PANETON_900G: 'Panetón 900 g', PANETON_85G: 'Panetón 85 g',
};
const TYPE_LABELS: Record<string, string> = { ALMACEN_CANJE: 'Canje', ALMACEN_DEGUSTACION: 'Degustación' };

type Line = { wid: string; wname: string; type: string; productId: string; product: string; saldo: number; consumo: number; markets: string[] };

function toLine(r: StockRow): Line {
  const productId = r.producto;
  const wname = r.almacen || 'Sin almacén';
  return {
    wid: r.almacenId || wname,
    wname,
    type: r.tipo,
    productId,
    product: PRODUCT_LABELS[productId] ?? productId,
    saldo: r.saldoAlmacen ?? 0,
    consumo: r.tipo === 'ALMACEN_CANJE' ? r.consumoCanjeAlmacen ?? 0 : r.consumoDegustacionAlmacen ?? 0,
    markets: r.mercadosAlmacen || [],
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

export function WarehouseCardex({ stockRows, salesRows, onWarehouseSelect, renderExport }: {
  stockRows: StockRow[]; salesRows: SalesRow[]; onWarehouseSelect: (warehouseId: string, warehouseName: string) => void; renderExport: Export;
}) {
  const [open, setOpen] = useState('');
  const lines = useMemo(() => stockRows.map(toLine), [stockRows]);
  const warehouses = useMemo(() => {
    const map = new Map<string, { id: string; name: string; lines: Line[]; markets: Set<string> }>();
    lines.forEach((l) => {
      const w = map.get(l.wid) ?? { id: l.wid, name: l.wname, lines: [], markets: new Set<string>() };
      w.lines.push(l); l.markets.forEach((m) => w.markets.add(m)); map.set(l.wid, w);
    });
    salesRows.forEach((s) => {
      const w = map.get(s.almacenId ?? s.almacen ?? '');
      if (w && s.mercado) w.markets.add(s.mercado);
    });
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [lines, salesRows]);

  const contactsByWh = useMemo(() => {
    const m = new Map<string, number>();
    stockRows.forEach((s) => { const k = s.almacenId ?? s.almacen ?? ''; m.set(k, (m.get(k) ?? 0) + (s.degustacionUtilizada || 0)); });
    return m;
  }, [stockRows]);

  const canjeSaldo = lines.filter((l) => l.type === 'ALMACEN_CANJE').reduce((t, l) => t + l.saldo, 0);
  const degSaldo = lines.filter((l) => l.productId === 'PANETON_900G').reduce((t, l) => t + l.saldo, 0);
  const smallSaldo = lines.filter((l) => l.productId === 'PANETON_85G').reduce((t, l) => t + l.saldo, 0);
  const canjeUse = lines.filter((l) => l.type === 'ALMACEN_CANJE').reduce((t, l) => t + l.consumo, 0);
  const tastedPhysical = lines.filter((l) => l.type === 'ALMACEN_DEGUSTACION' && l.productId === 'PANETON_900G').reduce((t, l) => t + l.consumo, 0);
  const expected = tastedPhysical * CONTACTS_PER_PANETON;
  const registered = [...contactsByWh.entries()].filter(([k]) => warehouses.some((w) => w.id === k)).reduce((t, [, v]) => t + v, 0);

  const exportRows = lines.map((l) => ({
    Almacén: l.wname, 'Tipo de almacén': TYPE_LABELS[l.type] ?? l.type, Producto: l.product,
    'Saldo actual': l.saldo, 'Consumo registrado en origen': l.consumo, Mercados: l.markets.join(', '),
  }));

  return <section className="mt-4" data-export-id="almacen-cardex">
    <p className="mb-3 text-[11px] text-muted-foreground">Saldo actual del almacén central: ya incluye todos los movimientos registrados. Mercado y promotor seleccionan los almacenes vinculados, pero el saldo sigue siendo central y completo. Fechas, ubicación y mecánica filtran la actividad comercial, no recalculan ni redistribuyen el saldo.</p>
    <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-3">
      <Metric label="Saldo canje" value={formatNumber(canjeSaldo)} detail="Unidades en almacenes de canje" accent="bg-chart-1/10 text-chart-1" />
      <Metric label="Consumo canje" value={formatNumber(canjeUse)} detail="Movimientos registrados en origen" accent="bg-chart-3/10 text-chart-3" />
       <Metric label="Saldo panetón 900 g" value={formatNumber(degSaldo)} detail="Unidades físicas en almacenes" accent="bg-chart-2/10 text-chart-2" />
       <Metric label="Saldo panetón 85 g" value={formatNumber(smallSaldo)} detail="Presentación separada del panetón 900 g" accent="bg-chart-2/10 text-chart-2" />
      <Metric label="Contactos esperados" value={formatNumber(expected)} detail={`${formatNumber(tastedPhysical)} panetones 900 g x ${CONTACTS_PER_PANETON}`} accent="bg-chart-4/15 text-chart-4" />
       <Metric label="Contactos registrados" value={formatNumber(registered)} detail="Cierres de degustación de mercados vinculados" accent="bg-chart-2/10 text-chart-2" />
    </div>
    <p className="mb-3 text-[11px] text-muted-foreground">Regla de contactos esperados: 80 por panetón de 900 g utilizado. No se aplica automáticamente esa regla a la presentación de 85 g.</p>
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="font-display text-sm font-semibold">Saldo por almacén y producto</h3>
      {warehouses.length > 0 && <div className="no-print">{renderExport('almacen-cardex', 'saldo-almacen-central', exportRows)}</div>}
    </div>
    {warehouses.length === 0 ? <Empty title="Sin almacenes para estos filtros" text="Ningún almacén central coincide con el almacén seleccionado. Quita ese filtro para ver los saldos." /> :
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {warehouses.map((w) => {
          const isOpen = open === w.id;
          const wSaldo = w.lines.reduce((t, l) => t + l.saldo, 0);
          const wUse = w.lines.reduce((t, l) => t + l.consumo, 0);
          const sales = salesRows.filter((s) => (s.almacenId ?? s.almacen ?? '') === w.id).length;
          return <article key={w.id} className={`panel rounded-lg ${isOpen ? 'border-primary/50' : ''}`}>
            <button type="button" aria-pressed={isOpen} onClick={() => { setOpen(isOpen ? '' : w.id); onWarehouseSelect(w.id, w.name); }} className="flex w-full items-start justify-between gap-3 p-3 text-left">
              <div className="min-w-0">
                <p className="font-display text-sm font-semibold">{w.name}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{w.markets.size > 0 ? `Mercados: ${[...w.markets].join(', ')}` : 'Sin mercados vinculados'}</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{sales > 0 ? `${formatNumber(sales)} ventas en el filtro` : 'Sin ventas en el filtro'}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-data text-lg font-semibold tabular-nums text-primary">{formatNumber(wSaldo)}</p>
                <p className="text-[10px] text-muted-foreground">saldo actual</p>
                <p className="text-[10px] text-muted-foreground">consumo reg. {formatNumber(wUse)}</p>
              </div>
            </button>
            <div className="overflow-x-auto border-t border-border scrollbar-thin">
              <table className="w-full">
                <thead><tr><th className={th}>Tipo</th><th className={th}>Producto</th><th className={thr}>Saldo actual</th><th className={thr}>Consumo registrado</th></tr></thead>
                <tbody>
                  {w.lines.map((l) => <tr key={`${l.type}-${l.productId}-${l.product}`} className="border-t border-border/60">
                    <td className={td}>{TYPE_LABELS[l.type] ?? l.type}</td>
                    <td className={td}>{l.product}</td>
                    <td className={`${tdr} ${l.saldo < 0 ? 'text-destructive' : ''}`}>{formatNumber(l.saldo)}</td>
                    <td className={tdr}>{formatNumber(l.consumo)}</td>
                  </tr>)}
                </tbody>
              </table>
            </div>
            {isOpen && <div className="border-t border-border bg-secondary/30 p-3 text-[11px] text-muted-foreground">
              <p>Contactos esperados: <span className="font-data text-foreground">{formatNumber(w.lines.filter((l) => l.type === 'ALMACEN_DEGUSTACION' && l.productId === 'PANETON_900G').reduce((t, l) => t + l.consumo, 0) * CONTACTS_PER_PANETON)}</span> · Contactos registrados: <span className="font-data text-foreground">{formatNumber(contactsByWh.get(w.id) ?? 0)}</span></p>
              <p className="mt-1">El consumo es el uso registrado en el aplicativo fuente y puede diferir de las entregas editadas en ventas.</p>
            </div>}
          </article>;
        })}
      </div>}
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

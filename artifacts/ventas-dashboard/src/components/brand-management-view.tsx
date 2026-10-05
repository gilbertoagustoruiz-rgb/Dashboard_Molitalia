import { ArrowUpRight, Building2, Layers3, MapPin, ReceiptText, Sparkles } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { BrandManagementData } from '@/lib/sales';

type BrandManagementViewProps = BrandManagementData & {
  onSelectBrand: (brand: string) => void;
  onSelectMarket: (market: string) => void;
};

const money = new Intl.NumberFormat('es-PE', {
  style: 'currency',
  currency: 'PEN',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const number = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });
const percent = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const BRAND_COLORS: Record<string, string> = {
  TODINNO: '#6fcfc2',
  PASQUALINO: '#4968a0',
  COSTA: '#ee8062',
};

function slug(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sin-nombre';
}

type MarketDistributionGroup = {
  mercado: string;
  unidades: number;
  marcas: Map<string, { unidades: number; registros: number }>;
};

function groupMarketsByName(markets: BrandManagementData['markets']): MarketDistributionGroup[] {
  const grouped = new Map<string, MarketDistributionGroup>();
  markets.forEach((item) => {
    const group = grouped.get(item.mercado) ?? { mercado: item.mercado, unidades: 0, marcas: new Map() };
    const brand = group.marcas.get(item.marca) ?? { unidades: 0, registros: 0 };
    brand.unidades += item.unidades;
    brand.registros += item.registros;
    group.unidades += item.unidades;
    group.marcas.set(item.marca, brand);
    grouped.set(item.mercado, group);
  });
  return [...grouped.values()].sort((left, right) => right.unidades - left.unidades || left.mercado.localeCompare(right.mercado, 'es'));
}

function StatTile({ label, value, note, icon: Icon, testId }: {
  label: string;
  value: string;
  note: string;
  icon: typeof Layers3;
  testId: string;
}) {
  return (
    <article className="panel rounded-xl p-4 sm:p-5" data-testid={testId}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
          <p className="mt-2 font-display text-[25px] font-bold leading-none tracking-[-0.04em] text-foreground sm:text-[29px]">{value}</p>
          <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{note}</p>
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}

function BrandDonutChart({
  kind,
  title,
  data,
  total,
  onSelectBrand,
}: {
  kind: 'soles' | 'unidades';
  title: string;
  data: Array<{ name: string; value: number }>;
  total: number;
  onSelectBrand: (brand: string) => void;
}) {
  const chartData = data.filter((item) => Number.isFinite(item.value) && item.value > 0);
  const formatValue = (value: unknown) => kind === 'soles' ? money.format(Number(value)) : number.format(Number(value));

  return (
    <article
      className="min-w-0 px-2 py-2"
      data-testid={`donut-brand-${kind}`}
      data-total={total}
      role="group"
      aria-label={`Distribución de ${title.toLowerCase()} por marca`}
    >
      <h4 className="text-center text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{title}</h4>
      <div className="h-[142px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius="54%"
              outerRadius="78%"
              paddingAngle={2}
              stroke="hsl(var(--card))"
              strokeWidth={2}
              isAnimationActive={false}
              onClick={(item: any) => item?.name && onSelectBrand(item.name)}
            >
              {chartData.map((item) => (
                <Cell key={item.name} fill={BRAND_COLORS[item.name] ?? '#8c8c8c'} cursor="pointer" />
              ))}
            </Pie>
            <Tooltip formatter={(value) => formatValue(value)} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <p className="sr-only" data-testid={`donut-total-${kind}`}>
        {formatValue(total)}
      </p>
    </article>
  );
}

export default function BrandManagementView({
  brands,
  markets,
  totals,
  unattributed,
  onSelectBrand,
  onSelectMarket,
}: BrandManagementViewProps) {
  const hasBrands = brands.length > 0;
  const marketDistribution = groupMarketsByName(markets);
  const maxMarketUnits = Math.max(1, ...marketDistribution.map((item) => item.unidades));

  return (
    <div className="space-y-4 pb-6" data-testid="brand-management-view">
      <header className="relative overflow-hidden rounded-xl border border-border bg-card px-5 py-5 sm:px-7 sm:py-6">
        <div className="pointer-events-none absolute -right-8 -top-12 h-44 w-44 rounded-full border-[28px] border-primary/[0.06]" />
        <div className="pointer-events-none absolute right-20 top-8 h-20 w-20 rounded-full border border-accent/20" />
        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <div className="mb-3 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-primary">Below Trade · inteligencia comercial</p>
            </div>
            <h2 className="font-display text-[30px] font-bold leading-none tracking-[-0.055em] sm:text-[38px]">Rendimiento comercial de las marcas</h2>
            <p className="mt-3 max-w-xl text-[12px] leading-relaxed text-muted-foreground sm:text-[13px]">
              Compara la mezcla de marca en cada mercado. Selecciona una marca o mercado para llevarla al análisis del reporte.
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-md border border-border bg-background/70 px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            Vista de solo lectura
          </div>
        </div>
      </header>

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumen de ventas por marca">
        <StatTile label="Ingreso asignado" value={money.format(totals.ingresoAsignado)} note="Estimación distribuida por participación de unidades" icon={Layers3} testId="stat-brand-allocated-revenue" />
        <StatTile label="Unidades identificadas" value={number.format(totals.unidades)} note="Unidades asociadas a una marca reconocida" icon={ArrowUpRight} testId="stat-brand-units" />
        <StatTile label="Marcas identificadas" value={number.format(totals.brandCount)} note="Marcas presentes en las ventas cargadas" icon={Sparkles} testId="stat-brand-count" />
        <StatTile label="Mercados activos" value={number.format(totals.marketCount)} note={`${number.format(totals.registros)} registros con marca`} icon={MapPin} testId="stat-brand-market-count" />
      </section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(320px,1fr)]" data-testid="brand-management-performance-layout">
      <section className="panel mx-auto w-full max-w-[840px] overflow-hidden rounded-xl" data-testid="section-brand-performance">
        <div className="flex flex-col gap-2 border-b border-border px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="font-display text-[16px] font-bold tracking-[-0.025em]">Rendimiento por marca</h3>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Participación real de unidades y cobertura de mercado</p>
          </div>
          {hasBrands && <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">{number.format(brands.length)} marcas · ordenadas por unidades</span>}
        </div>

        {!hasBrands ? (
          <div className="flex flex-col items-center px-6 py-12 text-center" data-testid="empty-brand-data">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary text-muted-foreground">
              <Layers3 className="h-5 w-5" aria-hidden="true" />
            </span>
            <h4 className="mt-4 font-display text-[15px] font-bold">Aún no hay marcas identificables</h4>
            <p className="mt-1 max-w-md text-[11px] leading-relaxed text-muted-foreground">
              Las ventas sin marca se mantienen visibles en el resumen de atribución. Cuando existan unidades asociadas a una marca, aparecerán aquí.
            </p>
            <p className="mt-4 rounded-md bg-secondary/70 px-3 py-2 text-[11px] font-medium text-foreground">
              Sin atribución: {money.format(unattributed.ingreso)} · {number.format(unattributed.unidades)} unidades · {number.format(unattributed.registros)} registros
            </p>
          </div>
        ) : (
          <>
            <div className="w-full border-b border-border/70 px-3 pt-2 sm:px-4" data-testid="brand-share-donuts">
              <div className="grid grid-cols-2 gap-2 sm:gap-3">
                <BrandDonutChart
                  kind="soles"
                  title="Soles asignados"
                  data={brands.map((brand) => ({ name: brand.name, value: brand.ingresoAsignado }))}
                  total={brands.reduce((sum, brand) => sum + brand.ingresoAsignado, 0)}
                  onSelectBrand={onSelectBrand}
                />
                <BrandDonutChart
                  kind="unidades"
                  title="Unidades"
                  data={brands.map((brand) => ({ name: brand.name, value: brand.unidades }))}
                  total={brands.reduce((sum, brand) => sum + brand.unidades, 0)}
                  onSelectBrand={onSelectBrand}
                />
              </div>
              <div className="flex flex-wrap justify-center gap-x-5 gap-y-1 border-t border-border/70 py-2.5">
                {brands.map((brand) => (
                  <span key={brand.name} className="inline-flex items-center gap-2 text-[10px] font-medium text-muted-foreground">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: BRAND_COLORS[brand.name] ?? '#8c8c8c' }} aria-hidden="true" />
                    {brand.name}
                  </span>
                ))}
              </div>
            </div>
            <div className="block w-full overflow-x-auto scrollbar-thin">
              <table className="brand-performance-table w-full min-w-[720px] table-fixed text-left text-sm" data-testid="table-brand-performance">
              <colgroup>
                <col style={{ width: '26%' }} />
                <col style={{ width: '17%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '19%' }} />
                <col style={{ width: '12%' }} />
                <col style={{ width: '14%' }} />
              </colgroup>
              <thead className="bg-secondary/55 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 sm:px-5">Marca</th>
                  <th className="px-3 py-3 text-right" title="Ingreso asignado" aria-label="Ingreso asignado">Ingreso</th>
                  <th className="px-3 py-3 text-right">Unidades</th>
                  <th className="px-3 py-3 text-right" title="Mix de unidades" aria-label="Mix de unidades">Mix</th>
                  <th className="px-3 py-3 text-right">Mercados</th>
                  <th className="px-4 py-3 text-right sm:px-5">Registros</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {brands.map((brand, index) => (
                  <tr key={brand.name} className="group transition-colors hover:bg-secondary/35" data-testid={`row-brand-${slug(brand.name)}`}>
                    <td className="px-4 py-3 sm:px-5">
                      <button
                        type="button"
                        onClick={() => onSelectBrand(brand.name)}
                        className="flex items-center gap-3 rounded text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        data-testid={`button-select-brand-${slug(brand.name)}`}
                        aria-label={`Filtrar reporte por marca ${brand.name}`}
                      >
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[10px] font-bold ${index === 0 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground'}`}>
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: BRAND_COLORS[brand.name] ?? '#8c8c8c' }} aria-hidden="true" />
                        <span className="text-sm font-semibold text-foreground group-hover:text-primary">{brand.name}</span>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-right font-data text-sm text-foreground" data-testid={`value-brand-revenue-${slug(brand.name)}`}>{money.format(brand.ingresoAsignado)}</td>
                    <td className="px-3 py-3 text-right font-data text-sm font-semibold text-foreground" data-testid={`value-brand-units-${slug(brand.name)}`}>{number.format(brand.unidades)}</td>
                    <td className="px-3 py-3 text-right" data-testid={`value-brand-share-${slug(brand.name)}`}>
                      <div className="flex min-w-[95px] items-center justify-end gap-2">
                        <span className="h-1.5 w-14 overflow-hidden rounded-full bg-secondary">
                          <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(0, Math.min(100, brand.participacionUnidades))}%` }} />
                        </span>
                        <span className="w-10 text-right font-data text-xs text-muted-foreground">{percent.format(brand.participacionUnidades)}%</span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-data text-sm text-muted-foreground" data-testid={`value-brand-markets-${slug(brand.name)}`}>{number.format(brand.mercados)}</td>
                    <td className="px-4 py-3 text-right font-data text-sm text-muted-foreground sm:px-5" data-testid={`value-brand-records-${slug(brand.name)}`}>{number.format(brand.registros)}</td>
                  </tr>
                ))}
              </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <section className="panel overflow-hidden rounded-xl" data-testid="section-brand-market-performance">
        <div className="flex flex-col gap-2 border-b border-border px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="font-display text-[16px] font-bold tracking-[-0.025em]">Distribución de marca por mercado</h3>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Barras horizontales por unidades; el color identifica la marca</p>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">{number.format(marketDistribution.length)} mercados · {number.format(markets.length)} combinaciones</span>
        </div>

        {marketDistribution.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-8" data-testid="empty-brand-market-data">
            <ReceiptText className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-muted-foreground">No hay combinaciones de marca y mercado para mostrar con los filtros actuales.</p>
          </div>
        ) : (
          <div className="px-3 py-3 sm:px-4">
            <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1.5" aria-label="Leyenda de marcas">
              {brands.map((brand) => <span key={brand.name} className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: BRAND_COLORS[brand.name] ?? '#94a3b8' }} aria-hidden="true" />
                {brand.name}
              </span>)}
            </div>
            <div className="max-h-[500px] overflow-y-auto scrollbar-thin pr-1" role="list" aria-label="Distribución de unidades por mercado">
              <div className="mb-1 grid grid-cols-[minmax(0,132px)_minmax(0,1fr)_42px] items-center gap-2 px-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted-foreground">
                <span>Mercado</span>
                <span className="flex justify-between"><span>0</span><span>{number.format(maxMarketUnits)} unid.</span></span>
                <span className="text-right">Total</span>
              </div>
              {marketDistribution.map((item) => (
                <div key={item.mercado} className="grid grid-cols-[minmax(0,132px)_minmax(0,1fr)_42px] items-center gap-2 border-t border-border/60 px-1 py-2" role="listitem" data-testid={`row-market-distribution-${slug(item.mercado)}`}>
                  <button
                    type="button"
                    onClick={() => onSelectMarket(item.mercado)}
                    className="flex min-w-0 items-center gap-1 rounded text-left text-[11px] font-semibold text-foreground outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-primary"
                    data-testid={`button-select-market-chart-${slug(item.mercado)}`}
                    aria-label={`Filtrar reporte por mercado ${item.mercado}`}
                    title={item.mercado}
                  >
                    <MapPin className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
                    <span className="truncate">{item.mercado}</span>
                  </button>
                  <div
                    className="relative h-5 overflow-hidden rounded bg-secondary"
                    role="img"
                    aria-label={`${item.mercado}: ${number.format(item.unidades)} unidades`}
                    style={{ backgroundImage: 'linear-gradient(to right, hsl(var(--border)) 1px, transparent 1px)', backgroundSize: '25% 100%' }}
                  >
                    <div className="absolute inset-0 flex overflow-hidden rounded">
                      {brands.map((brand) => {
                        const split = item.marcas.get(brand.name);
                        if (!split || split.unidades <= 0) return null;
                        const share = (split.unidades / maxMarketUnits) * 100;
                        return <span
                          key={brand.name}
                          className="block h-full min-w-0 flex-none"
                          style={{ width: `${share}%`, backgroundColor: BRAND_COLORS[brand.name] ?? '#94a3b8' }}
                          title={`${brand.name}: ${number.format(split.unidades)} unidades · ${number.format(split.registros)} registros`}
                          data-testid={`bar-brand-market-${slug(brand.name)}-${slug(item.mercado)}`}
                          data-units={split.unidades}
                        />;
                      })}
                    </div>
                  </div>
                  <span className="text-right font-data text-[11px] font-bold text-foreground">{number.format(item.unidades)}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
      </div>
    </div>
  );
}
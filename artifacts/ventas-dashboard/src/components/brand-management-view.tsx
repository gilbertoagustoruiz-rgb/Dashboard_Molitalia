import { ArrowDownRight, ArrowUpRight, BadgeInfo, Building2, CircleHelp, Layers3, MapPin, ReceiptText, Sparkles } from 'lucide-react';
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

function slug(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sin-nombre';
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

export default function BrandManagementView({
  brands,
  markets,
  totals,
  unattributed,
  onSelectBrand,
  onSelectMarket,
}: BrandManagementViewProps) {
  const hasBrands = brands.length > 0;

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

      <aside className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.72fr)]" aria-label="Notas de atribución">
        <div className="flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/[0.055] p-4 sm:p-5" data-testid="notice-brand-revenue-estimate">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <BadgeInfo className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <p className="text-[12px] font-bold text-foreground">Ingreso asignado: una estimación, no una venta exacta por marca</p>
            <p className="mt-1.5 max-w-3xl text-[11px] leading-relaxed text-muted-foreground">
              En ventas con mezcla, el ingreso total se distribuye según la proporción de unidades de cada marca. La fuente no almacena el ingreso exacto por marca; interpreta estos importes como asignados.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-accent/25 bg-accent/[0.06] px-4 py-3.5 sm:px-5" data-testid="summary-unattributed-sales">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <CircleHelp className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
              <p className="text-[10px] font-bold uppercase tracking-[0.13em] text-muted-foreground">Sin atribución a marca</p>
            </div>
            <p className="mt-2 font-display text-[21px] font-bold leading-none tracking-[-0.04em] text-foreground" data-testid="value-unattributed-revenue">{money.format(unattributed.ingreso)}</p>
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted-foreground">
              {number.format(unattributed.unidades)} unidades · {number.format(unattributed.registros)} registros sin atribución completa
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent">
            <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>
      </aside>

      <section className="panel overflow-hidden rounded-xl" data-testid="section-brand-performance">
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
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-secondary/55 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 sm:px-5">Marca</th>
                  <th className="px-3 py-3 text-right">Ingreso asignado</th>
                  <th className="px-3 py-3 text-right">Unidades</th>
                  <th className="px-3 py-3 text-right">Mix unidades</th>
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
        )}
      </section>

      <section className="panel overflow-hidden rounded-xl" data-testid="section-brand-market-performance">
        <div className="flex flex-col gap-2 border-b border-border px-4 py-4 sm:flex-row sm:items-end sm:justify-between sm:px-5">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="font-display text-[16px] font-bold tracking-[-0.025em]">Marca × mercado</h3>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Desglose de resultados para comparar presencia y volumen</p>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">{number.format(markets.length)} combinaciones</span>
        </div>

        {markets.length === 0 ? (
          <div className="flex items-center gap-3 px-5 py-8" data-testid="empty-brand-market-data">
            <ReceiptText className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p className="text-[11px] leading-relaxed text-muted-foreground">No hay combinaciones marca–mercado para mostrar. Las ventas sin marca permanecen contabilizadas arriba.</p>
          </div>
        ) : (
          <div className="scrollbar-thin overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="bg-secondary/55 text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 sm:px-5">Marca</th>
                  <th className="px-3 py-3">Mercado</th>
                  <th className="px-3 py-3 text-right">Ingreso asignado</th>
                  <th className="px-3 py-3 text-right">Unidades</th>
                  <th className="px-4 py-3 text-right sm:px-5">Registros</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {markets.map((item) => (
                  <tr key={`${item.marca}::${item.mercado}`} className="group transition-colors hover:bg-secondary/35" data-testid={`row-brand-market-${slug(item.marca)}-${slug(item.mercado)}`}>
                    <td className="px-4 py-3 text-sm font-semibold text-foreground sm:px-5" data-testid={`text-market-brand-${slug(item.marca)}-${slug(item.mercado)}`}>{item.marca}</td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => onSelectMarket(item.mercado)}
                        className="flex items-center gap-1.5 rounded text-left text-muted-foreground outline-none transition-colors hover:text-primary focus-visible:ring-2 focus-visible:ring-primary"
                        data-testid={`button-select-market-${slug(item.mercado)}-${slug(item.marca)}`}
                        aria-label={`Filtrar reporte por mercado ${item.mercado}`}
                      >
                        <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span className="text-sm">{item.mercado}</span>
                      </button>
                    </td>
                    <td className="px-3 py-3 text-right font-data text-sm text-foreground" data-testid={`value-market-revenue-${slug(item.marca)}-${slug(item.mercado)}`}>{money.format(item.ingresoAsignado)}</td>
                    <td className="px-3 py-3 text-right font-data text-sm font-semibold text-foreground" data-testid={`value-market-units-${slug(item.marca)}-${slug(item.mercado)}`}>{number.format(item.unidades)}</td>
                    <td className="px-4 py-3 text-right font-data text-sm text-muted-foreground sm:px-5" data-testid={`value-market-records-${slug(item.marca)}-${slug(item.mercado)}`}>{number.format(item.registros)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-start gap-2 border-t border-border/70 px-4 py-3 sm:px-5" data-testid="note-market-revenue-estimate">
          <BadgeInfo className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <p className="text-[10px] leading-relaxed text-muted-foreground">El ingreso de cada combinación mercado–marca también es asignado proporcionalmente por unidades; no representa una cifra exacta almacenada por marca.</p>
        </div>
      </section>
    </div>
  );
}
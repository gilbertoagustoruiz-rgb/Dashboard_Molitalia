import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import * as XLSX from 'xlsx';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, CalendarDays, Check, ChevronDown, CircleAlert, FileSpreadsheet, FileText, Filter, LayoutDashboard, LockKeyhole, LogOut, Menu, PackageCheck, RefreshCw, Search, SlidersHorizontal, TrendingUp, Upload, Users, X } from 'lucide-react';
import { parseWorkbook, deriveDashboard, emptyFilters, filterRows, formatMoney, formatNumber, type CommercialSummary, type FilterState, type KardexRow, type MarketDetailSummary, type MechanicsSummary, type PromotoriaData, type RegionalStockSummary, type SalesRow, type TrendChartPoint, type TrendTableRow } from '@/lib/sales';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const analystApi = (path: string) => `${import.meta.env.BASE_URL}api/analyst/${path}`;

type ExportRow = Record<string, unknown>;

function downloadElementExcel(rows: ExportRow[], fileName: string) {
  const worksheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Estado: 'Sin datos para los filtros activos' }]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Datos');
  XLSX.writeFile(workbook, `${fileName}.xlsx`, { compression: true });
}

function printElementAsPdf(targetId: string) {
  const target = document.querySelector(`[data-export-id="${targetId}"]`);
  if (!target) return;
  const printRoot = document.createElement('div');
  printRoot.id = 'print-export-root';
  printRoot.appendChild(target.cloneNode(true));
  document.body.appendChild(printRoot);
  document.body.dataset.printTarget = 'element';
  const cleanup = () => {
    printRoot.remove();
    delete document.body.dataset.printTarget;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup, { once: true });
  window.print();
  window.setTimeout(cleanup, 1000);
}

function ElementExportActions({ targetId, fileName, rows }: { targetId: string; fileName: string; rows: ExportRow[] }) {
  return <div className="no-print flex shrink-0 items-center gap-1.5">
    <button type="button" onClick={() => downloadElementExcel(rows, fileName)} className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1.5 text-[10px] font-bold text-muted-foreground transition-colors hover:border-primary hover:text-primary" title="Descargar este elemento en Excel"><FileSpreadsheet className="h-3.5 w-3.5" /> Excel</button>
    <button type="button" onClick={() => printElementAsPdf(targetId)} className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1.5 text-[10px] font-bold text-muted-foreground transition-colors hover:border-primary hover:text-primary" title="Guardar este elemento como PDF a color"><FileText className="h-3.5 w-3.5" /> PDF</button>
  </div>;
}

type ChartTooltipProps = { active?: boolean; payload?: Array<{ name?: string; value?: number; color?: string; dataKey?: string }>; label?: string };
type DashboardView = 'resumen' | 'mercado' | 'kardex' | 'tendencias' | 'promotoria';

function ChartTooltip({ active, payload, label }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2.5 shadow-xl">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      {payload.map((item) => (
        <p className="font-data text-xs text-foreground" key={`${item.dataKey}-${item.name}`}>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
          {item.name}: {item.dataKey === 'ingreso' ? formatMoney(Number(item.value ?? 0)) : formatNumber(Number(item.value ?? 0), 1)}
        </p>
      ))}
    </div>
  );
}

function MetricCard({ label, value, detail, icon, accent, className = '' }: { label: string; value: string; detail: ReactNode; icon: ReactNode; accent: string; className?: string }) {
  return (
    <article data-testid={`kpi-${label.toLowerCase().replaceAll(' ', '-')}`} className={`panel panel-hover stagger-in rounded-2xl p-4 sm:p-5 ${className}`}>
      <div className="mb-5 flex items-start justify-between">
        <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent}`}>{icon}</span>
        <span className="rounded-full bg-primary/10 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-primary">en foco</span>
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[27px]">{value}</p>
      <p className="mt-2 text-xs text-muted-foreground">{detail}</p>
    </article>
  );
}

function SectionTitle({ eyebrow, title, aside }: { eyebrow: string; title: string; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">{eyebrow}</p>
        <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-foreground">{title}</h2>
      </div>
      {aside}
    </div>
  );
}

function SelectFilter({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <label className="group min-w-[145px] flex-1">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors group-focus-within:text-primary">{label}</span>
      <span className="relative block">
        <select value={value} onChange={(event) => onChange(event.target.value)} className="h-11 w-full appearance-none rounded-xl border border-border/80 bg-background/70 px-3.5 pr-9 text-sm font-medium text-foreground shadow-sm outline-none transition-all hover:border-primary/50 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10">
          <option value="">Todos</option>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
      </span>
    </label>
  );
}

function EmptyFiltered({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary"><Search className="h-5 w-5" /></div>
      <h3 className="font-display text-lg font-bold">No hay unidades vendidas en esta vista</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">Prueba quitando un filtro o ampliando el rango de fechas para volver a ver señales.</p>
      <button onClick={onClear} className="mt-5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground transition-transform hover:-translate-y-0.5">Limpiar filtros</button>
    </div>
  );
}

function Dashboard({ isAdmin, onExit }: { isAdmin: boolean; onExit: () => void }) {
  const accessLabel = isAdmin ? 'Analista' : 'Cliente';
  const [rows, setRows] = useState<SalesRow[]>([]);
  const [fileName, setFileName] = useState('ventas-base.xlsx');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<FilterState>(emptyFilters);
  const [activeView, setActiveView] = useState<DashboardView>('resumen');
  const [mobileNav, setMobileNav] = useState(false);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadVersion = useRef(0);

  const loadBuffer = async (buffer: ArrayBuffer, name: string) => {
    setLoading(true);
    setError('');
    try {
      const parsed = parseWorkbook(buffer);
      if (!parsed.length) throw new Error('La hoja no contiene unidades vendidas después de sus encabezados.');
      setRows(parsed);
      setFileName(name);
      setFilters(emptyFilters);
      setActiveView('resumen');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'No se pudo leer el archivo.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    const initialLoadVersion = ++loadVersion.current;
    fetch(`${import.meta.env.BASE_URL}ventas-base.xlsx`)
      .then((response) => {
        if (!response.ok) throw new Error('No se encontró ventas-base.xlsx en la carpeta pública.');
        return response.arrayBuffer();
      })
      .then((buffer) => { if (!cancelled && initialLoadVersion === loadVersion.current) void loadBuffer(buffer, 'ventas-base.xlsx'); })
      .catch((loadError) => {
        if (!cancelled && initialLoadVersion === loadVersion.current) { setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar la base inicial.'); setLoading(false); }
      });
    return () => { cancelled = true; };
  }, []);

  const filteredRows = useMemo(() => filterRows(rows, filters), [rows, filters]);
  const dashboard = useMemo(() => deriveDashboard(filteredRows), [filteredRows]);
  const totalUnits = useMemo(() => rows.reduce((total, row) => total + row.unidadesTotales, 0), [rows]);
  const options = useMemo(() => ({
    region: [...new Set(rows.map((row) => row.region).filter(Boolean))].sort(),
    departamento: [...new Set(rows.map((row) => row.departamento).filter(Boolean))].sort(),
    provincia: [...new Set(rows.map((row) => row.provincia).filter(Boolean))].sort(),
    mercado: [...new Set(rows.map((row) => row.mercado).filter(Boolean))].sort(),
    promotor: [...new Set(rows.map((row) => row.promotor).filter(Boolean))].sort(),
    tipo: [...new Set(rows.map((row) => row.tipo).filter(Boolean))].sort(),
    marca: [...new Set(rows.flatMap((row) => {
      const product = row.producto.trim();
      return (product.includes('|') ? product.split('|') : [product.split('·')[0] || product]).map((brand) => brand.trim()).filter(Boolean);
    }))].sort(),
    producto: [...new Set(rows.map((row) => row.producto).filter(Boolean))].sort(),
  }), [rows]);
  const dateBounds = useMemo(() => {
    const dates = rows.map((row) => row.fecha).filter(Boolean).sort();
    return { min: dates[0] ?? '', max: dates[dates.length - 1] ?? '' };
  }, [rows]);
  const hasFilters = Object.values(filters).some(Boolean);

  const updateFilter = (key: keyof FilterState, value: string) => setFilters((current) => ({ ...current, [key]: value }));
  const applyChartFilter = (key: keyof FilterState, value: string) => updateFilter(key, value);
  const clearFilters = () => setFilters(emptyFilters);
  const navigateToView = (view: DashboardView, target?: string) => {
    setActiveView(view);
    setMobileNav(false);
    if (target) window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
  };
  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    if (!isAdmin) {
      setError('Tu acceso de Cliente no permite cargar ni reemplazar la base Excel.');
      return;
    }
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.(xlsx|xls)$/i.test(file.name)) { setError('Formato no compatible. Selecciona un archivo .xlsx o .xls.'); return; }
    loadVersion.current += 1;
    await loadBuffer(await file.arrayBuffer(), file.name);
  };

  return (
    <div className="dashboard-shell min-h-[100dvh] text-foreground">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col bg-sidebar px-4 py-5 text-sidebar-foreground transition-transform duration-200 lg:translate-x-0 ${mobileNav ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 px-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground"><TrendingUp className="h-5 w-5" /><span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full border-2 border-sidebar bg-accent" /></div>
          <div><p className="font-display text-lg font-bold tracking-tight">BELOW TRADE</p><p className="text-[10px] uppercase tracking-[0.18em] text-sidebar-foreground/55">comercial</p></div>
        </div>
        <div className="mt-10 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/40">Centro de decisiones</div>
        <nav className="mt-3 space-y-1">
          <button onClick={() => navigateToView('resumen')} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${activeView === 'resumen' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><LayoutDashboard className={`h-4 w-4 ${activeView === 'resumen' ? 'text-sidebar-primary' : ''}`} /> Resumen ejecutivo</button>
          <button onClick={() => navigateToView('mercado')} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${activeView === 'mercado' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><BarChart3 className={`h-4 w-4 ${activeView === 'mercado' ? 'text-sidebar-primary' : ''}`} /> Detalle de mercado</button>
          <button onClick={() => navigateToView('kardex')} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${activeView === 'kardex' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><PackageCheck className={`h-4 w-4 ${activeView === 'kardex' ? 'text-sidebar-primary' : ''}`} /> Kardex promocional</button>
          <button onClick={() => navigateToView('tendencias')} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${activeView === 'tendencias' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><TrendingUp className={`h-4 w-4 ${activeView === 'tendencias' ? 'text-sidebar-primary' : ''}`} /> Tendencias</button>
          <button onClick={() => navigateToView('promotoria')} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors ${activeView === 'promotoria' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><Users className={`h-4 w-4 ${activeView === 'promotoria' ? 'text-sidebar-primary' : ''}`} /> Promotoria</button>
        </nav>
        <div className="mt-auto rounded-2xl border border-sidebar-border bg-sidebar-accent/70 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-sidebar-primary">Fuente activa</p>
          <p className="mt-2 truncate text-xs font-medium text-sidebar-foreground">{fileName}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-sidebar-foreground/55">Datos procesados localmente en tu navegador.</p>
          {isAdmin && <button onClick={() => fileInputRef.current?.click()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-sidebar-border px-3 py-2 text-xs font-semibold transition-colors hover:bg-sidebar"><Upload className="h-3.5 w-3.5" /> Reemplazar base</button>}
        </div>
      </aside>
      {mobileNav && <button aria-label="Cerrar menú" onClick={() => setMobileNav(false)} className="fixed inset-0 z-30 bg-foreground/30 lg:hidden" />}
      <main className={`min-w-0 lg:pl-[250px] ${filterPanelOpen ? 'xl:pr-[310px]' : ''}`}>
        <header className="sticky top-0 z-20 border-b border-border/80 bg-background/90 px-4 py-4 backdrop-blur-md sm:px-7 lg:px-10">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button aria-label="Abrir menú" onClick={() => setMobileNav(true)} className="rounded-lg p-2 hover:bg-muted lg:hidden"><Menu className="h-5 w-5" /></button>
              <div><p className="text-xs font-semibold text-muted-foreground">Power BI · Reporte de campaña</p><h1 className="mt-0.5 font-display text-xl font-bold tracking-tight sm:text-2xl">Control comercial de panetones</h1></div>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-primary sm:inline">{accessLabel}</span>
              {isAdmin && <>
                <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleFile} className="hidden" />
                <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 rounded-lg border border-input bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:border-primary hover:text-primary"><Upload className="h-3.5 w-3.5" /><span className="hidden sm:inline">Cargar Excel</span></button>
              </>}
              <button type="button" onClick={onExit} className="flex items-center gap-1.5 rounded-lg border border-input bg-card px-2.5 py-2 text-xs font-bold text-muted-foreground transition-colors hover:border-primary hover:text-primary"><LogOut className="h-3.5 w-3.5" /><span className="hidden sm:inline">Salir</span></button>
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 lg:px-10 lg:py-8">
          {error && <div className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><div className="flex-1"><p className="font-bold">No pudimos actualizar la base</p><p className="mt-0.5 text-xs text-destructive/80">{error}</p></div><button aria-label="Cerrar error" onClick={() => setError('')}><X className="h-4 w-4" /></button></div>}
          {loading ? <LoadingState /> : rows.length === 0 ? <NoDataState canManageData={isAdmin} onLoad={() => fileInputRef.current?.click()} /> : (
            <>
              {activeView === 'resumen' ? <section id="resumen">
                <div className="flex flex-col gap-6">
                  <div className="flex flex-col justify-between gap-4">
                    <div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Resumen ejecutivo</p><h2 className="mt-1 font-display text-3xl font-bold tracking-[-0.04em] sm:text-4xl">Campaña de panetones <span className="text-primary">en una vista.</span></h2><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Lectura comercial sobre {formatNumber(dashboard.metrics.unidades)} unidades vendidas. Filtra por marca, región y producto para presentar el resultado de la campaña.</p></div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full bg-primary" /> {fileName} <span className="text-border">•</span> {dateBounds.min || 'sin fecha'} — {dateBounds.max || 'sin fecha'}</div>
                  </div>
                   <FilterBar filters={filters} options={options} dateBounds={dateBounds} updateFilter={updateFilter} clearFilters={clearFilters} hasFilters={hasFilters} visibleUnits={dashboard.metrics.unidades} totalUnits={totalUnits} isOpen={filterPanelOpen} onToggle={() => setFilterPanelOpen((current) => !current)} />
                </div>
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                  <MetricCard label="Total Venta en Soles" value={formatMoney(dashboard.metrics.ingreso)} detail={<span className="flex flex-col gap-1"><span><strong className="text-foreground">Con canje:</strong> {formatMoney(dashboard.metrics.ingresoConCanje)}</span><span><strong className="text-foreground">Sin canje:</strong> {formatMoney(dashboard.metrics.ingresoSinCanje)}</span></span>} accent="bg-primary/12 text-primary" icon={<TrendingUp className="h-5 w-5" />} />
                  <MetricCard label="Total Unidades Vendidas" value={formatNumber(dashboard.metrics.unidades)} detail={<span className="flex flex-col gap-1"><span><strong className="text-foreground">Con canje:</strong> {formatNumber(dashboard.metrics.unidadesConCanje)}</span><span><strong className="text-foreground">Sin canje:</strong> {formatNumber(dashboard.metrics.unidadesSinCanje)}</span></span>} accent="bg-accent/15 text-accent-foreground" icon={<PackageCheck className="h-5 w-5" />} className="stagger-2" />
                  <MetricCard label="Total canjes" value={formatNumber(dashboard.metrics.canjes)} detail="Canjes registrados en la campaña" accent="bg-chart-3/12 text-chart-3" icon={<BarChart3 className="h-5 w-5" />} className="stagger-3" />
                  <MetricCard label="Uso de stock" value={`${formatNumber(dashboard.metrics.utilizacion, 1)}%`} detail={`${formatNumber(dashboard.metrics.stockUtilizado)} de ${formatNumber(dashboard.metrics.stockEntregado)} unidades`} accent="bg-chart-4/15 text-chart-4" icon={<Check className="h-5 w-5" />} className="stagger-4" />
                </div>
              </section> : <section>
                <div className="flex flex-col gap-6">
                  <div className="flex flex-col justify-between gap-4">
                    <div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Hoja independiente</p><h2 className="mt-1 font-display text-3xl font-bold tracking-[-0.04em] sm:text-4xl">{activeView === 'mercado' ? 'Detalle de mercado' : activeView === 'kardex' ? 'Kardex promocional' : activeView === 'tendencias' ? 'Tendencias' : 'Promotoria'}</h2><p className="mt-2 max-w-2xl text-sm text-muted-foreground">{activeView === 'mercado' ? 'Ventas por mercado y ciudad con canjes, kilos vendidos y venta en soles.' : activeView === 'kardex' ? 'Movimiento de canjes y degustación por producto.' : activeView === 'tendencias' ? 'Evolución de clientes y unidades de canje entregadas por mercado y período.' : 'Desempeño mensual, semanal y diario de promotores y embajadores.'}</p></div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full bg-primary" /> {fileName} <span className="text-border">•</span> {dateBounds.min || 'sin fecha'} — {dateBounds.max || 'sin fecha'}</div>
                  </div>
                   <FilterBar filters={filters} options={options} dateBounds={dateBounds} updateFilter={updateFilter} clearFilters={clearFilters} hasFilters={hasFilters} visibleUnits={dashboard.metrics.unidades} totalUnits={totalUnits} isOpen={filterPanelOpen} onToggle={() => setFilterPanelOpen((current) => !current)} />
                </div>
              </section>}
              {filteredRows.length === 0 ? <div className="mt-6"><EmptyFiltered onClear={clearFilters} /></div> : activeView === 'mercado'
                ? <MarketDetailView data={dashboard.marketDetails} onSelect={(name) => applyChartFilter('mercado', name)} />
                : activeView === 'kardex'
                  ? <KardexView data={dashboard.kardex} regionalStock={dashboard.regionalStock} applyChartFilter={applyChartFilter} />
                  : activeView === 'tendencias'
                    ? <TrendsView trends={dashboard.trends} />
                    : activeView === 'promotoria'
                      ? <PromotoriaView data={dashboard.promotoria} onSelect={(name) => applyChartFilter('promotor', name)} />
                      : <DashboardCharts dashboard={dashboard} applyChartFilter={applyChartFilter} />}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function FilterBar({ filters, options, dateBounds, updateFilter, clearFilters, hasFilters, visibleUnits, totalUnits, isOpen, onToggle }: { filters: FilterState; options: Record<string, string[]>; dateBounds: { min: string; max: string }; updateFilter: (key: keyof FilterState, value: string) => void; clearFilters: () => void; hasFilters: boolean; visibleUnits: number; totalUnits: number; isOpen: boolean; onToggle: () => void }) {
  const activeFilterCount = Object.values(filters).filter(Boolean).length;
  const activeFilters = Object.entries(filters).filter(([, value]) => value);
  const filterLabels: Record<keyof FilterState, string> = { from: 'Desde', to: 'Hasta', region: 'Región', departamento: 'Departamento', provincia: 'Ciudad', mercado: 'Mercado', promotor: 'Promotor', tipo: 'Tipo', mecanica: 'Mecánica', marca: 'Marca', producto: 'Presentación' };
  return (
    <div className={`no-print overflow-hidden rounded-2xl border border-border/80 bg-card/95 p-3 shadow-sm transition-all duration-300 sm:p-4 ${isOpen ? 'shadow-lg ring-1 ring-primary/15' : 'hover:shadow-md'} xl:fixed xl:right-0 xl:z-30 xl:flex xl:flex-col xl:border-border xl:bg-card xl:shadow-[-8px_0_24px_rgba(32,55,72,0.06)] ${isOpen ? 'xl:bottom-0 xl:top-[82px] xl:w-[310px] xl:rounded-none xl:border-y-0 xl:border-r-0 xl:border-l xl:p-5' : 'xl:top-[145px] xl:w-[58px] xl:rounded-l-2xl xl:rounded-r-none xl:p-2'}`}>
      <div className="flex items-center justify-between gap-3">
        <button data-testid="filter-toggle" type="button" aria-label={isOpen ? 'Ocultar filtros' : 'Mostrar filtros'} aria-expanded={isOpen} onClick={onToggle} className={`group flex min-w-0 items-center gap-2.5 text-left ${!isOpen ? 'xl:flex-col xl:gap-1' : ''}`}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary/15"><SlidersHorizontal className="h-4 w-4" /></span>
          <span className={`flex items-center gap-2 whitespace-nowrap text-sm font-bold text-foreground ${!isOpen ? 'xl:hidden' : ''}`}>Explorar base <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} /></span>
          {!isOpen && <span className="hidden text-[9px] font-bold uppercase tracking-[0.12em] text-primary [writing-mode:vertical-rl] xl:block">Filtros</span>}
        </button>
        <div className={`flex shrink-0 items-center gap-2 ${!isOpen ? 'xl:hidden' : ''}`}>
          {!hasFilters && <span className="hidden rounded-full bg-secondary/70 px-2.5 py-1.5 text-[10px] font-semibold text-muted-foreground sm:inline-flex">Sin filtros</span>}
          {hasFilters && <span data-testid="active-filter-count" className="rounded-full bg-primary px-2.5 py-1.5 text-[10px] font-bold text-primary-foreground">{activeFilterCount} activos</span>}
          {hasFilters && <button data-testid="drawer-clear-filters" onClick={clearFilters} className="hidden items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-primary/10 sm:inline-flex"><RefreshCw className="h-3.5 w-3.5" /> Limpiar</button>}
        </div>
      </div>
      <div data-testid="visible-unit-count" className={`mt-3 flex items-center justify-between gap-3 rounded-xl bg-secondary/55 px-3 py-2 ${!isOpen ? 'xl:hidden' : ''}`}>
        <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">Unidades visibles</span>
        <span className="whitespace-nowrap text-[11px] font-bold text-foreground">{formatNumber(visibleUnits)} <span className="font-medium text-muted-foreground">de {formatNumber(totalUnits)}</span></span>
      </div>
      {hasFilters && <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/70 pt-3">
        <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Activos</span>
        {activeFilters.map(([key, value]) => <button key={key} onClick={() => updateFilter(key as keyof FilterState, '')} className="group inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-primary/8 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/15"><span>{filterLabels[key as keyof FilterState]}: {value}</span><X className="h-3 w-3 opacity-60 transition-opacity group-hover:opacity-100" /></button>)}
      </div>}
      <div aria-hidden={!isOpen} className={`overflow-hidden transition-[max-height,opacity,margin] duration-300 ease-out xl:min-h-0 xl:flex-1 xl:pr-1 ${isOpen ? 'mt-3 max-h-[900px] opacity-100 xl:overflow-y-auto' : 'pointer-events-none max-h-0 opacity-0'}`}>
        <div className="border-t border-border/70 pt-4">
          <div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2 text-xs font-bold text-foreground"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-secondary text-primary"><CalendarDays className="h-3.5 w-3.5" /></span>Rango de fechas</div><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Opcional</span></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="group"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors group-focus-within:text-primary">Desde</span><span className="relative block"><input type="date" min={dateBounds.min} max={dateBounds.max} value={filters.from} onChange={(event) => updateFilter('from', event.target.value)} className="h-11 w-full rounded-xl border border-border/80 bg-background/70 px-3.5 pr-10 text-sm font-medium text-foreground shadow-sm outline-none transition-all hover:border-primary/50 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10" /><CalendarDays className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" /></span></label>
            <label className="group"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors group-focus-within:text-primary">Hasta</span><span className="relative block"><input type="date" min={dateBounds.min} max={dateBounds.max} value={filters.to} onChange={(event) => updateFilter('to', event.target.value)} className="h-11 w-full rounded-xl border border-border/80 bg-background/70 px-3.5 pr-10 text-sm font-medium text-foreground shadow-sm outline-none transition-all hover:border-primary/50 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10" /><CalendarDays className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" /></span></label>
          </div>
        </div>
        <div className="mt-5 border-t border-border/70 pt-4">
          <div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2 text-xs font-bold text-foreground"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-secondary text-primary"><Filter className="h-3.5 w-3.5" /></span>Segmentación comercial</div><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">8 dimensiones</span></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectFilter label="Región" value={filters.region} options={options.region} onChange={(value) => updateFilter('region', value)} />
            <SelectFilter label="Departamento" value={filters.departamento} options={options.departamento} onChange={(value) => updateFilter('departamento', value)} />
            <SelectFilter label="Ciudad" value={filters.provincia} options={options.provincia} onChange={(value) => updateFilter('provincia', value)} />
            <SelectFilter label="Mercado" value={filters.mercado} options={options.mercado} onChange={(value) => updateFilter('mercado', value)} />
            <SelectFilter label="Promotor" value={filters.promotor} options={options.promotor} onChange={(value) => updateFilter('promotor', value)} />
            <SelectFilter label="Tipo" value={filters.tipo} options={options.tipo} onChange={(value) => updateFilter('tipo', value)} />
            <SelectFilter label="Marca" value={filters.marca} options={options.marca} onChange={(value) => updateFilter('marca', value)} />
            <SelectFilter label="Presentación" value={filters.producto} options={options.producto} onChange={(value) => updateFilter('producto', value)} />
          </div>
        </div>
        {hasFilters && <button onClick={clearFilters} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-primary/20 bg-primary/8 px-3 py-2.5 text-xs font-bold text-primary transition-colors hover:bg-primary/15 sm:hidden"><RefreshCw className="h-3.5 w-3.5" /> Limpiar filtros activos</button>}
      </div>
    </div>
  );
}

function DashboardCharts({ dashboard, applyChartFilter }: { dashboard: ReturnType<typeof deriveDashboard>; applyChartFilter: (key: keyof FilterState, value: string) => void }) {
  return (
    <section id="lectura" className="mt-8">
      <SectionTitle eyebrow="Resumen ejecutivo" title="Resultados de la campaña" aside={<span className="text-xs text-muted-foreground">Haz clic en una barra o segmento para filtrar todo el reporte</span>} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <MechanicsPanel data={dashboard.types} onSelect={(name) => applyChartFilter('mecanica', name)} />
        <SummaryPanel title="Resultados por región" subtitle="Ingreso por zona comercial" data={dashboard.regions} metric="ingreso" color="#ee8062" onSelect={(name) => applyChartFilter('region', name)} money />
        <BrandPiePanel data={dashboard.brands} onSelect={(name) => applyChartFilter('marca', name)} />
        <SummaryPanel title="Resultados por mercado" subtitle="Ingreso generado por punto de venta" data={dashboard.markets} metric="ingreso" color="#6fcfc2" onSelect={(name) => applyChartFilter('mercado', name)} money />
        <SummaryPanel title="Resultados por producto" subtitle="Ingreso por presentación comercial" data={dashboard.products} metric="ingreso" color="#4968a0" onSelect={(name) => applyChartFilter('producto', name)} money />
        <SummaryPanel title="Resultados por ciudad" subtitle="Ingreso por provincia / ciudad" data={dashboard.cities} metric="ingreso" color="#d5a638" onSelect={(name) => applyChartFilter('provincia', name)} money />
      </div>
    </section>
  );
}

function KardexView({ data, regionalStock, applyChartFilter }: { data: KardexRow[]; regionalStock: RegionalStockSummary[]; applyChartFilter: (key: keyof FilterState, value: string) => void }) {
  return <section className="mt-8">
    <SectionTitle eyebrow="Hoja independiente" title="Kardex de canjes y degustación por producto" aside={<span className="text-xs text-muted-foreground">Unidades entregadas, utilizadas y saldo según los filtros activos</span>} />
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <KardexPanel title="Canjes por producto" data={data} kind="canjes" onSelect={(name) => applyChartFilter('producto', name)} />
      <KardexPanel title="Degustación por producto" data={data} kind="degustacion" onSelect={(name) => applyChartFilter('producto', name)} />
    </div>
    <KardexGeneralTable data={data} onSelect={(name) => applyChartFilter('producto', name)} />
    <RegionalStockTable data={regionalStock} />
  </section>;
}

function TrendsView({ trends }: { trends: { daily: TrendChartPoint[]; weekly: TrendChartPoint[]; monthly: TrendChartPoint[]; table: TrendTableRow[]; markets: string[] } }) {
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [market, setMarket] = useState('');
  const selectedMarket = trends.markets.includes(market) ? market : '';
  const chartData = useMemo(() => trends[granularity].map((point) => {
    if (!selectedMarket) return point;
    const marketPoint = point.markets.find((item) => item.name === selectedMarket);
    return { ...point, clientes: marketPoint?.clientes ?? 0, canjes: marketPoint?.canjes ?? 0 };
  }), [granularity, selectedMarket, trends]);
  const periods = [
    { key: 'daily' as const, label: 'Tendencia diaria' },
    { key: 'weekly' as const, label: 'Tendencia semanal' },
    { key: 'monthly' as const, label: 'Tendencia mensual' },
  ];
  return <section className="mt-8">
    <article className="panel overflow-hidden rounded-2xl" data-export-id="tendencias-grafico">
      <div className="border-b border-border p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Evolución comercial</p>
            <h3 className="mt-1 font-display text-xl font-bold">Clientes por mercado y unidades entregadas</h3>
            <p className="mt-1 text-xs text-muted-foreground">Compara clientes únicos y unidades de canje entregadas a lo largo del tiempo.</p>
          </div>
          <div className="flex flex-col items-end gap-2">
          <ElementExportActions targetId="tendencias-grafico" fileName={`tendencia-${granularity}`} rows={chartData.map(({ markets: _markets, ...item }) => item)} />
          <label className="min-w-[220px]">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Mercado</span>
            <span className="relative block">
              <select value={selectedMarket} onChange={(event) => setMarket(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-input bg-background px-3 pr-8 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15">
                <option value="">Todos los mercados</option>
                {trends.markets.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-muted-foreground" />
            </span>
          </label></div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {periods.map((period) => <button key={period.key} type="button" onClick={() => setGranularity(period.key)} className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${granularity === period.key ? 'bg-primary text-primary-foreground' : 'border border-border bg-card text-muted-foreground hover:border-primary hover:text-primary'}`}>{period.label}</button>)}
        </div>
      </div>
      <div className="h-[390px] w-full p-3 sm:p-5">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 16, right: 18, left: 0, bottom: 12 }}>
            <CartesianGrid className="chart-grid" vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} minTickGap={24} />
            <YAxis yAxisId="clientes" axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
            <YAxis yAxisId="canjes" orientation="right" axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
            <Tooltip content={<ChartTooltip />} />
            <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '11px' }} />
            <Line yAxisId="clientes" type="monotone" dataKey="clientes" name="Clientes" stroke="#4968a0" strokeWidth={3} dot={{ r: 3, fill: '#4968a0' }} activeDot={{ r: 5 }} />
            <Line yAxisId="canjes" type="monotone" dataKey="canjes" name="Unidades de canje entregadas" stroke="#ee8062" strokeWidth={3} dot={{ r: 3, fill: '#ee8062' }} activeDot={{ r: 5 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </article>
    <TrendComparisonTable data={trends.table} />
  </section>;
}

function TrendComparisonTable({ data }: { data: TrendTableRow[] }) {
  return <article className="panel mt-6 overflow-hidden rounded-2xl" data-export-id="tendencias-comparativo">
    <div className="flex items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
      <div><h3 className="font-display font-bold">Comparativo semanal de unidades de canje</h3>
      <p className="mt-1 text-xs text-muted-foreground">Unidades de canje entregadas por región y ciudad frente a la semana anterior</p></div>
      <ElementExportActions targetId="tendencias-comparativo" fileName="comparativo-semanal-canjes" rows={data} />
    </div>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[920px] text-left text-xs">
        <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Nombre de mes</th><th className="px-4 py-3">Región</th><th className="px-4 py-3">Semana</th><th className="px-4 py-3">Ciudad</th><th className="px-4 py-3 text-right">Unidades de canje entregadas</th><th className="px-4 py-3 text-right">Semana anterior</th><th className="px-4 py-3 text-right">Variación semanal</th></tr></thead>
        <tbody className="divide-y divide-border/70">{data.map((item, index) => <tr key={`${item.region}-${item.ciudad}-${item.semana}-${index}`} className="transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-3 font-semibold capitalize">{item.mes}</td><td className="px-4 py-3">{item.region}</td><td className="px-4 py-3 whitespace-nowrap">{item.semana}</td><td className="px-4 py-3">{item.ciudad}</td><td className="px-4 py-3 text-right font-data font-semibold">{formatNumber(item.totalCanjes)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.semanaAnterior)}</td><td className={`px-4 py-3 text-right font-data font-bold ${item.variacionSemanal === null ? 'text-muted-foreground' : item.variacionSemanal >= 0 ? 'text-primary' : 'text-destructive'}`}>{item.variacionSemanal === null ? '—' : `${item.variacionSemanal > 0 ? '+' : ''}${formatNumber(item.variacionSemanal, 1)}%`}</td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function PromotoriaView({ data, onSelect }: { data: PromotoriaData; onSelect: (name: string) => void }) {
  return <section className="mt-8">
    <SectionTitle eyebrow="Gestión de campo" title="Desempeño de promotores y embajadores" aside={<span className="text-xs text-muted-foreground">Resultados según los filtros activos</span>} />
    <TopPromotersChart data={data.topPromoters} onSelect={onSelect} />
    <PromoterMonthlyTable data={data.monthly} />
    <PromoterWeeklyTable data={data.weekly} />
    <PromoterDailyTable data={data.daily} dates={data.dailyDates} dateRange={data.dateRange} />
  </section>;
}

function TopPromotersChart({ data, onSelect }: { data: PromotoriaData['topPromoters']; onSelect: (name: string) => void }) {
  return <article className="panel overflow-hidden rounded-2xl" data-export-id="promotoria-top-promotores">
    <div className="p-4 pb-1 sm:p-5 sm:pb-1">
      <div className="flex items-start justify-between gap-3"><div><h3 className="font-display font-bold">Top 5 promotores por unidades entregadas</h3>
      <p className="mt-1 text-xs text-muted-foreground">Promotores con mayor cantidad de unidades de canje entregadas</p></div>
      <ElementExportActions targetId="promotoria-top-promotores" fileName="top-promotores-canjes" rows={data} /></div>
      <div className="h-[320px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 18, right: 28, left: 28, bottom: 12 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.promotor; if (name) onSelect(name); }}>
            <CartesianGrid className="chart-grid" horizontal={false} />
            <XAxis type="number" axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
            <YAxis type="category" dataKey="promotor" axisLine={false} tickLine={false} width={150} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="canjes" name="Unidades de canje entregadas" fill="#6fcfc2" radius={[0, 6, 6, 0]} maxBarSize={38} cursor="pointer" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  </article>;
}

function PromoterMonthlyTable({ data }: { data: PromotoriaData['monthly'] }) {
  return <article className="panel mt-6 overflow-hidden rounded-2xl" data-export-id="promotoria-mensual">
    <div className="flex items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
      <div><h3 className="font-display font-bold">Detalle mensual de cada promotor</h3>
      <p className="mt-1 text-xs text-muted-foreground">Venta en soles, unidades vendidas y kilos movilizados</p></div>
      <ElementExportActions targetId="promotoria-mensual" fileName="promotores-mensual" rows={data} />
    </div>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-xs">
        <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Promotor</th><th className="px-4 py-3">Mes</th><th className="px-4 py-3 text-right">Venta en soles</th><th className="px-4 py-3 text-right">Unidades</th><th className="px-4 py-3 text-right">Kilos</th></tr></thead>
        <tbody className="divide-y divide-border/70">{data.map((item, index) => <tr key={`${item.promotor}-${item.mes}-${index}`} className="transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-3 font-semibold">{item.promotor}</td><td className="px-4 py-3 capitalize">{item.mes}</td><td className="px-4 py-3 text-right font-data font-semibold">{formatMoney(item.venta)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.unidades)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.kilos, 1)}</td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function PromoterWeeklyTable({ data }: { data: PromotoriaData['weekly'] }) {
  const weeks = data[0]?.weeks ?? [];
  const exportRows = data.map((item) => Object.fromEntries([['Promotor', item.promotor], ...item.weeks.map((week) => [week.label, week.canjes])]));
  return <article className="panel mt-6 overflow-hidden rounded-2xl" data-export-id="promotoria-semanal">
    <div className="flex items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
      <div><h3 className="font-display font-bold">Detalle semanal por embajador</h3>
      <p className="mt-1 text-xs text-muted-foreground">Unidades de canje entregadas y tendencia lineal de las tres últimas semanas</p></div>
      <ElementExportActions targetId="promotoria-semanal" fileName="promotores-semanal" rows={exportRows} />
    </div>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[820px] text-left text-xs">
        <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Embajador / promotor</th>{weeks.map((week) => <th key={week.key} className="px-4 py-3 text-right">{week.label}</th>)}<th className="px-4 py-3 text-center">Tendencia 3 semanas</th></tr></thead>
        <tbody className="divide-y divide-border/70">{data.map((item) => <tr key={item.promotor} className="transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-3 font-semibold">{item.promotor}</td>{item.weeks.map((week) => <td key={week.key} className="px-4 py-3 text-right font-data">{formatNumber(week.canjes)}</td>)}<td className="px-4 py-2"><PromoterMiniTrend data={item.weeks} /></td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function PromoterMiniTrend({ data }: { data: PromotoriaData['weekly'][number]['weeks'] }) {
  const width = 160;
  const height = 44;
  const padding = 7;
  const maximum = Math.max(1, ...data.map((item) => item.canjes));
  const points = data.map((item, index) => {
    const x = padding + index * ((width - padding * 2) / Math.max(1, data.length - 1));
    const y = height - padding - item.canjes / maximum * (height - padding * 2);
    return { ...item, x, y };
  });
  return <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto h-11 w-40" role="img" aria-label="Tendencia de unidades de canje entregadas durante las últimas tres semanas">
    <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="hsl(var(--border))" strokeWidth="1" />
    <polyline points={points.map((point) => `${point.x},${point.y}`).join(' ')} fill="none" stroke="#4968a0" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    {points.map((point) => <circle key={point.key} cx={point.x} cy={point.y} r="4" fill="#6fcfc2" stroke="#4968a0" strokeWidth="1.5"><title>{`${point.label}: ${formatNumber(point.canjes)} unidades de canje entregadas`}</title></circle>)}
  </svg>;
}

function PromoterDailyTable({ data, dates, dateRange }: { data: PromotoriaData['daily']; dates: PromotoriaData['dailyDates']; dateRange: PromotoriaData['dateRange'] }) {
  const maximum = Math.max(1, ...data.flatMap((item) => Object.values(item.canjesPorFecha)));
  const exportRows = data.map((item) => Object.fromEntries([['Ciudad', item.ciudad], ['Categoría', item.categoria], ['Promotor', item.promotor], ...dates.map((date) => [date.date, item.canjesPorFecha[date.date] ?? 0]), ['Total', item.totalCanjes]]));
  return <article className="panel mt-6 overflow-hidden rounded-2xl" data-export-id="promotoria-diario">
    <div className="flex items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
      <div><h3 className="font-display font-bold">Resumen diario por Embajador</h3>
      <p className="mt-1 text-xs text-muted-foreground">Unidades de canje entregadas por día, ciudad, categoría y vendedor · {dateRange.from || 'sin fecha'} — {dateRange.to || 'sin fecha'}</p></div>
      <ElementExportActions targetId="promotoria-diario" fileName="promotores-diario" rows={exportRows} />
    </div>
    <div className="scrollbar-thin max-h-[620px] overflow-auto">
      <table className="w-max min-w-full border-separate border-spacing-0 text-left text-xs">
        <thead className="sticky top-0 z-20 bg-secondary text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-30 min-w-[120px] border-b border-r border-border bg-secondary px-3 py-2">Ciudad</th>
            <th className="sticky left-[120px] z-30 min-w-[160px] border-b border-r border-border bg-secondary px-3 py-2">Categoría</th>
            <th className="sticky left-[280px] z-30 min-w-[240px] border-b border-r border-border bg-secondary px-3 py-2">Nombre de usuario</th>
            {dates.map((date) => <th key={date.date} title={date.date} className="min-w-[46px] border-b border-r border-border px-1 py-2 text-center"><span className="block font-data text-[10px] font-bold text-foreground">{date.day}</span><span className="mt-0.5 block text-[8px] font-semibold">{date.weekday}</span></th>)}
            <th className="sticky right-0 z-30 min-w-[70px] border-b border-l border-border bg-secondary px-3 py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>{data.map((item) => <tr key={`${item.ciudad}-${item.categoria}-${item.promotor}`} className="group">
          <td className="sticky left-0 z-10 border-b border-r border-border/70 bg-card px-3 py-2 font-semibold group-hover:bg-secondary">{item.ciudad}</td>
          <td className="sticky left-[120px] z-10 border-b border-r border-border/70 bg-card px-3 py-2 group-hover:bg-secondary">{item.categoria}</td>
          <td className="sticky left-[280px] z-10 border-b border-r border-border/70 bg-card px-3 py-2 font-semibold group-hover:bg-secondary">{item.promotor}</td>
          {dates.map((date) => {
            const canjes = item.canjesPorFecha[date.date] ?? 0;
            const intensity = canjes / maximum;
            return <td key={date.date} title={`${date.date}: ${formatNumber(canjes)} unidades de canje entregadas`} className="border-b border-r border-border/70 px-1 py-2 text-center font-data font-bold text-foreground" style={{ backgroundColor: canjes ? `hsl(102 45% ${Math.round(94 - intensity * 48)}%)` : 'hsl(var(--card))' }}>{formatNumber(canjes)}</td>;
          })}
          <td className="sticky right-0 z-10 border-b border-l border-border/70 bg-card px-3 py-2 text-right font-data font-bold group-hover:bg-secondary">{formatNumber(item.totalCanjes)}</td>
        </tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function MechanicsPanel({ data, onSelect }: { data: MechanicsSummary[]; onSelect: (name: string) => void }) {
  return <article className="panel overflow-hidden rounded-2xl" data-export-id="resumen-mecanicas" data-chart-title="Resultados por mecánica" data-chart-data-count={data.length}><div className="p-4 pb-1 sm:p-5 sm:pb-1"><div className="flex items-start justify-between gap-3"><div><h3 className="font-display font-bold">Resultados por mecánica</h3><p className="mt-1 text-xs text-muted-foreground">Canjes registrados y unidades de canje entregadas por combinación promocional</p></div><ElementExportActions targetId="resumen-mecanicas" fileName="resultados-mecanicas" rows={data.map(({ registros: _registros, ...item }) => item)} /></div><div className="h-[250px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 18, right: 10, left: 0, bottom: 20 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} interval={0} tickFormatter={(value) => String(value).split(' + ')[0]} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="canjes" name="Canjes registrados" fill="#4968a0" radius={[5, 5, 0, 0]} maxBarSize={52} cursor="pointer" /></BarChart></ResponsiveContainer></div></div><div className="scrollbar-thin overflow-x-auto border-t border-border"><table className="w-full min-w-[720px] text-left text-xs"><thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Mecánica</th><th className="px-4 py-3 text-right">Canjes registrados</th><th className="px-4 py-3 text-right">Unidades de canje entregadas</th><th className="px-4 py-3 text-right">Unidades Vendidas</th></tr></thead><tbody className="divide-y divide-border/70">{data.map((item) => <tr key={item.name}><td className="px-4 py-3 font-semibold">{item.name}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.canjes)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.canjesRealizados)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.unidades)}</td></tr>)}</tbody></table></div></article>;
}

function BrandPiePanel({ data, onSelect }: { data: CommercialSummary[]; onSelect: (name: string) => void }) {
  const totalIngreso = data.reduce((sum, item) => sum + item.ingreso, 0);
  const totalUnidades = data.reduce((sum, item) => sum + item.unidades, 0);
  const colors = ['#6fcfc2', '#4968a0', '#ee8062', '#d5a638', '#9362a0'];
  return <article className="panel overflow-hidden rounded-2xl" data-export-id="resumen-marcas" data-chart-title="Participación de marcas" data-chart-data-count={data.length}><div className="p-4 pb-1 sm:p-5 sm:pb-1"><div className="flex items-start justify-between gap-3"><div><h3 className="font-display font-bold">Participación de marcas</h3><p className="mt-1 text-xs text-muted-foreground">Distribución de venta en soles y unidades por marca de panetón</p></div><ElementExportActions targetId="resumen-marcas" fileName="participacion-marcas" rows={data.map(({ registros: _registros, ...item }) => item)} /></div><div className="grid grid-cols-1 gap-3 px-4 pb-4 sm:grid-cols-2"><div><p className="mb-1 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Participación en soles</p><div className="h-[220px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey="ingreso" nameKey="name" name="Venta en Soles" innerRadius={48} outerRadius={76} paddingAngle={3} isAnimationActive={false} onClick={(item: any) => item?.name && onSelect(item.name)}>{data.map((item, index) => <Cell key={item.name} fill={colors[index % colors.length]} cursor="pointer" />)}</Pie><Tooltip content={<ChartTooltip />} /><Legend iconType="circle" iconSize={7} formatter={(value) => <span className="text-[10px] text-muted-foreground">{value}</span>} /></PieChart></ResponsiveContainer></div></div><div><p className="mb-1 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Participación en unidades</p><div className="h-[220px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey="unidades" nameKey="name" name="Unidades Vendidas" innerRadius={48} outerRadius={76} paddingAngle={3} isAnimationActive={false} onClick={(item: any) => item?.name && onSelect(item.name)}>{data.map((item, index) => <Cell key={item.name} fill={colors[index % colors.length]} cursor="pointer" />)}</Pie><Tooltip content={<ChartTooltip />} /><Legend iconType="circle" iconSize={7} formatter={(value) => <span className="text-[10px] text-muted-foreground">{value}</span>} /></PieChart></ResponsiveContainer></div></div></div></div><div className="scrollbar-thin overflow-x-auto border-t border-border"><table className="w-full min-w-[680px] text-left text-xs"><thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Marca</th><th className="px-4 py-3 text-right">Venta en Soles</th><th className="px-4 py-3 text-right">Part. Soles</th><th className="px-4 py-3 text-right">Unidades Vendidas</th><th className="px-4 py-3 text-right">Part. Unidades</th></tr></thead><tbody className="divide-y divide-border/70">{data.map((item) => <tr key={item.name}><td className="px-4 py-3 font-semibold">{item.name}</td><td className="px-4 py-3 text-right font-data">{formatMoney(item.ingreso)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(totalIngreso ? item.ingreso / totalIngreso * 100 : 0, 1)}%</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.unidades)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(totalUnidades ? item.unidades / totalUnidades * 100 : 0, 1)}%</td></tr>)}</tbody></table></div></article>;
}

function BasicSummaryTable({ data, money }: { data: CommercialSummary[]; money?: boolean }) {
  const totalIngreso = data.reduce((sum, item) => sum + item.ingreso, 0);
  const totalUnidades = data.reduce((sum, item) => sum + item.unidades, 0);
  return <div className="scrollbar-thin overflow-x-auto border-t border-border"><table className="w-full min-w-[720px] text-left text-xs"><thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Segmento</th>{money && <th className="px-4 py-3 text-right">Venta en Soles</th>}<th className="px-4 py-3 text-right">Unidades Vendidas</th>{money && <th className="px-4 py-3 text-right">Part. Soles</th>}<th className="px-4 py-3 text-right">Part. Unidades</th></tr></thead><tbody className="divide-y divide-border/70">{data.map((item) => <tr key={item.name}><td className="px-4 py-3 font-semibold">{item.name}</td>{money && <td className="px-4 py-3 text-right font-data">{formatMoney(item.ingreso)}</td>}<td className="px-4 py-3 text-right font-data">{formatNumber(item.unidades)}</td>{money && <td className="px-4 py-3 text-right font-data">{formatNumber(totalIngreso ? item.ingreso / totalIngreso * 100 : 0, 1)}%</td>}<td className="px-4 py-3 text-right font-data">{formatNumber(totalUnidades ? item.unidades / totalUnidades * 100 : 0, 1)}%</td></tr>)}</tbody></table></div>;
}

function SummaryPanel({ title, subtitle, data, metric, color, onSelect, money }: { title: string; subtitle: string; data: CommercialSummary[]; metric: 'ingreso' | 'unidades'; color: string; onSelect: (name: string) => void; money?: boolean }) {
  const targetId = `resumen-${title.toLowerCase().replaceAll(' ', '-').replaceAll('/', '-')}`;
  return <article className="panel overflow-hidden rounded-2xl" data-export-id={targetId} data-chart-title={title} data-chart-data-count={data.length}><div className="p-4 pb-1 sm:p-5 sm:pb-1"><div className="flex items-start justify-between gap-3"><div><h3 className="font-display font-bold">{title}</h3><p className="mt-1 text-xs text-muted-foreground">{subtitle}</p></div><ElementExportActions targetId={targetId} fileName={targetId} rows={data.map(({ registros: _registros, ...item }) => item)} /></div><div className="h-[250px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 18, right: 10, left: 0, bottom: 20 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} interval={0} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(value) => money ? `S/${Math.round(value / 1000)}k` : formatNumber(value)} /><Tooltip content={<ChartTooltip />} /><Bar dataKey={metric} name={money ? 'Ingreso' : 'Unidades Vendidas'} fill={color} radius={[5, 5, 0, 0]} maxBarSize={52} cursor="pointer" /></BarChart></ResponsiveContainer></div></div><BasicSummaryTable data={data} money={money} /></article>;
}

function MarketDetailView({ data, onSelect }: { data: MarketDetailSummary[]; onSelect: (name: string) => void }) {
  return <section className="mt-8">
    <SectionTitle eyebrow="Hoja independiente" title="Detalle de mercado" aside={<span className="text-xs text-muted-foreground">Ventas por mercado y ciudad según los filtros activos</span>} />
    <MarketSummaryCards data={data} onSelect={onSelect} />
    <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-2">
      <MarketDetailPanel data={data} onSelect={onSelect} />
      <MarketClientTable data={data} onSelect={onSelect} />
    </div>
  </section>;
}

function MarketSummaryCards({ data, onSelect }: { data: MarketDetailSummary[]; onSelect: (name: string) => void }) {
  return <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
    {data.slice(0, 3).map((item, index) => {
      const targetId = `mercado-tarjeta-${index + 1}`;
      const exportRows = [{ Mercado: item.name, Ciudad: item.ciudad, Venta: item.ingreso, Canjes: item.canjes, Kilos: item.kilos }];
      return <article key={item.name} data-export-id={targetId} className="panel overflow-hidden rounded-xl border border-border/80 bg-secondary/35">
        <button onClick={() => onSelect(item.name)} className="w-full p-4 pb-2 text-left transition-colors hover:bg-primary/[0.04]">
        <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{item.name}</p>
        <p className="mt-1 text-xs text-muted-foreground">{item.ciudad}</p>
        <p className="mt-2 font-display text-xl font-bold">{formatMoney(item.ingreso)}</p>
        <p className="mt-1 text-xs text-muted-foreground">{formatNumber(item.canjes)} canjes · {formatNumber(item.kilos, 1)} kg vendidos</p>
        </button>
        <div className="px-4 pb-3"><ElementExportActions targetId={targetId} fileName={`mercado-destacado-${index + 1}`} rows={exportRows} /></div>
      </article>;
    })}
  </div>;
}

function MarketDetailPanel({ data, onSelect }: { data: MarketDetailSummary[]; onSelect: (name: string) => void }) {
  const exportRows = data.map((item) => ({ Mercado: item.name, Ciudad: item.ciudad, Canjes: item.canjes, Kilos: item.kilos, Venta: item.ingreso }));
  return <article className="panel overflow-hidden rounded-2xl" data-export-id="mercado-detalle-principal">
    <div className="flex items-center justify-between gap-3 border-b border-border p-4"><h3 className="font-display font-bold">Resumen por mercado y ciudad</h3><ElementExportActions targetId="mercado-detalle-principal" fileName="detalle-mercado-ciudad" rows={exportRows} /></div>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-xs">
        <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Nombre de mercado</th><th className="px-4 py-3">Ciudad / provincia</th><th className="px-4 py-3 text-right">Detalle de canjes (und)</th><th className="px-4 py-3 text-right">Kilos vendidos</th><th className="px-4 py-3 text-right">Venta en soles</th></tr></thead>
        <tbody className="divide-y divide-border/70">{data.map((item) => <tr key={item.name} onClick={() => onSelect(item.name)} className="cursor-pointer transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-3 font-semibold">{item.name}</td><td className="px-4 py-3">{item.ciudad}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.canjes)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.kilos, 1)}</td><td className="px-4 py-3 text-right font-data font-semibold">{formatMoney(item.ingreso)}</td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function MarketClientTable({ data, onSelect }: { data: MarketDetailSummary[]; onSelect: (name: string) => void }) {
  const exportRows = data.map((item) => ({ Mercado: item.name, Clientes: item.clientes, Ciudad: item.ciudad, Unidades: item.unidades, 'Tendencia semanal': item.weeklyTrend.map((point) => `${point.week}: ${point.units}`).join(' | ') }));
  return <article className="panel overflow-hidden rounded-2xl" data-export-id="mercado-clientes">
    <div className="flex items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
      <div><h3 className="font-display font-bold">Detalle de mercado</h3>
      <p className="mt-1 text-xs text-muted-foreground">Clientes, ciudad, unidades y evolución semanal</p></div>
      <ElementExportActions targetId="mercado-clientes" fileName="mercado-clientes-tendencia" rows={exportRows} />
    </div>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-xs">
        <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Nombre de mercado</th><th className="px-4 py-3 text-right">Cantidad de clientes</th><th className="px-4 py-3">Ciudad</th><th className="px-4 py-3 text-right">Unidades</th><th className="px-4 py-3">Tendencia semanal</th></tr></thead>
        <tbody className="divide-y divide-border/70">{data.map((item) => <tr key={item.name} onClick={() => onSelect(item.name)} className="cursor-pointer transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-3 font-semibold">{item.name}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.clientes)}</td><td className="px-4 py-3">{item.ciudad}</td><td className="px-4 py-3 text-right font-data font-semibold">{formatNumber(item.unidades)}</td><td className="px-4 py-3"><WeeklyTrend trend={item.weeklyTrend} /></td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function WeeklyTrend({ trend }: { trend: MarketDetailSummary['weeklyTrend'] }) {
  const maximum = Math.max(1, ...trend.map((point) => point.units));
  const first = trend[0]?.units ?? 0;
  const last = trend.at(-1)?.units ?? 0;
  const change = first ? ((last - first) / first) * 100 : 0;
  return <div className="flex min-w-[180px] items-center gap-2">
    <div className="flex h-8 w-28 items-end gap-0.5" aria-label="Unidades vendidas por semana">
      {trend.map((point) => <span key={point.week} title={`Semana del ${point.week}: ${formatNumber(point.units)} unidades`} className="min-w-1 flex-1 rounded-t-sm bg-primary/75" style={{ height: `${Math.max(12, point.units / maximum * 100)}%` }} />)}
    </div>
    <span className={`min-w-12 text-right font-data text-[10px] font-bold ${change >= 0 ? 'text-primary' : 'text-destructive'}`}>{change > 0 ? '+' : ''}{formatNumber(change, 1)}%</span>
  </div>;
}

function KardexPanel({ title, data, kind, onSelect }: { title: string; data: KardexRow[]; kind: 'canjes' | 'degustacion'; onSelect: (name: string) => void }) {
  const keys = kind === 'canjes'
    ? { entregado: 'canjesEntregados', utilizado: 'canjesRealizados', restante: 'canjesRestantes' } as const
    : { entregado: 'degustacionEntregada', utilizado: 'degustacionUtilizada', restante: 'degustacionRestante' } as const;
  const shortName = (name: string) => name.includes('|') ? 'Multimarca' : name.split('·')[0].trim();
  const chartData = data.map((item) => ({ ...item, label: shortName(item.name) }));
  const targetId = `kardex-${kind}`;
  const exportRows = chartData.map((item) => ({ Producto: item.name, Entregado: item[keys.entregado], Utilizado: item[keys.utilizado], Restante: item[keys.restante] }));
  return <article className="panel overflow-hidden rounded-2xl" data-export-id={targetId}>
    <div className="p-4 pb-1 sm:p-5 sm:pb-5">
      <div className="flex items-start justify-between gap-3"><div><h3 className="font-display font-bold">{title}</h3>
      <p className="mt-1 text-xs text-muted-foreground">Movimiento de productos promocionales</p></div>
      <ElementExportActions targetId={targetId} fileName={targetId} rows={exportRows} /></div>
      <div className="h-[270px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 18, right: 8, left: -12, bottom: 22 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}>
            <CartesianGrid className="chart-grid" vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} interval={0} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} />
            <Tooltip content={<ChartTooltip />} />
            <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '11px' }} />
            <Bar dataKey={keys.entregado} name="Entregado" fill="#4968a0" radius={[4, 4, 0, 0]} maxBarSize={30} />
            <Bar dataKey={keys.utilizado} name="Utilizado" fill="#268f7e" radius={[4, 4, 0, 0]} maxBarSize={30} />
            <Bar dataKey={keys.restante} name="Restante" fill="#d5a638" radius={[4, 4, 0, 0]} maxBarSize={30} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  </article>;
}

function KardexGeneralTable({ data, onSelect }: { data: KardexRow[]; onSelect: (name: string) => void }) {
  const usage = (used: number, delivered: number) => delivered ? used / delivered * 100 : 0;
  const exportRows = data.map((item) => ({ Producto: item.name, 'Canje entregado': item.canjesEntregados, 'Canje utilizado': item.canjesRealizados, 'Canje restante': item.canjesRestantes, 'Canje % uso': usage(item.canjesRealizados, item.canjesEntregados), 'Degustación entregada': item.degustacionEntregada, 'Degustación utilizada': item.degustacionUtilizada, 'Degustación restante': item.degustacionRestante, 'Degustación % uso': usage(item.degustacionUtilizada, item.degustacionEntregada) }));
  return <article className="panel mt-6 overflow-hidden rounded-2xl" data-export-id="kardex-tabla-general">
    <div className="flex items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
      <div><h3 className="font-display font-bold">Tabla general del kardex</h3>
      <p className="mt-1 text-xs text-muted-foreground">Detalle consolidado de canje por producto y degustación por producto</p></div>
      <ElementExportActions targetId="kardex-tabla-general" fileName="kardex-general" rows={exportRows} />
    </div>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[980px] text-left text-xs">
        <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
          <tr><th rowSpan={2} className="px-4 py-3 align-middle">Producto</th><th colSpan={4} className="border-l border-border px-4 py-3 text-center">CANJE POR PRODUCTO</th><th colSpan={4} className="border-l border-border px-4 py-3 text-center">DEGUSTACIÓN POR PRODUCTO</th></tr>
          <tr><th className="border-l border-border px-4 py-3 text-right">Entregado</th><th className="px-4 py-3 text-right">Utilizado</th><th className="px-4 py-3 text-right">Restante</th><th className="px-4 py-3 text-right">% uso</th><th className="border-l border-border px-4 py-3 text-right">Entregado</th><th className="px-4 py-3 text-right">Utilizado</th><th className="px-4 py-3 text-right">Restante</th><th className="px-4 py-3 text-right">% uso</th></tr>
        </thead>
        <tbody className="divide-y divide-border/70">
          {data.map((item) => <tr key={item.name} onClick={() => onSelect(item.name)} className="cursor-pointer transition-colors hover:bg-primary/[0.035]">
            <td className="max-w-[240px] px-4 py-3 font-semibold">{item.name}</td>
            <td className="border-l border-border px-4 py-3 text-right font-data">{formatNumber(item.canjesEntregados)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.canjesRealizados)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.canjesRestantes)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(usage(item.canjesRealizados, item.canjesEntregados), 1)}%</td>
            <td className="border-l border-border px-4 py-3 text-right font-data">{formatNumber(item.degustacionEntregada)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.degustacionUtilizada)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.degustacionRestante)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(usage(item.degustacionUtilizada, item.degustacionEntregada), 1)}%</td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </article>;
}

function RegionalStockTable({ data }: { data: RegionalStockSummary[] }) {
  const totals = data.reduce((summary, item) => ({
    stockInicial: summary.stockInicial + item.stockInicial,
    salidasTotales: summary.salidasTotales + item.salidasTotales,
    stockFinal: summary.stockFinal + item.stockFinal,
  }), { stockInicial: 0, salidasTotales: 0, stockFinal: 0 });
  const exportRows = data.map((item) => ({ Región: item.region, Ciudad: item.ciudad, 'Stock inicial': item.stockInicial, 'Salidas totales': item.salidasTotales, 'Stock final': item.stockFinal }));
  return <article className="panel mt-6 overflow-hidden rounded-2xl" data-export-id="kardex-stock-regional">
    <div className="flex items-start justify-between gap-3 border-b border-border p-4 sm:p-5">
      <div><h3 className="font-display font-bold">Detalle de stock por región y ciudad</h3>
      <p className="mt-1 text-xs text-muted-foreground">Stock inicial, salidas de canjes y degustación, y stock final según los filtros activos</p></div>
      <ElementExportActions targetId="kardex-stock-regional" fileName="stock-regional-ciudad" rows={exportRows} />
    </div>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-xs">
        <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-3">Región</th><th className="px-4 py-3">Ciudad</th><th className="px-4 py-3 text-right">Stock inicial</th><th className="px-4 py-3 text-right">Salidas totales</th><th className="px-4 py-3 text-right">Stock final</th></tr></thead>
        <tbody className="divide-y divide-border/70">{data.map((item) => <tr key={`${item.region}-${item.ciudad}`} className="transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-3 font-semibold">{item.region}</td><td className="px-4 py-3">{item.ciudad}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.stockInicial)}</td><td className="px-4 py-3 text-right font-data">{formatNumber(item.salidasTotales)}</td><td className="px-4 py-3 text-right font-data font-semibold">{formatNumber(item.stockFinal)}</td></tr>)}</tbody>
        <tfoot className="border-t border-border bg-secondary/35"><tr><td colSpan={2} className="px-4 py-3 font-bold">Total general</td><td className="px-4 py-3 text-right font-data font-bold">{formatNumber(totals.stockInicial)}</td><td className="px-4 py-3 text-right font-data font-bold">{formatNumber(totals.salidasTotales)}</td><td className="px-4 py-3 text-right font-data font-bold">{formatNumber(totals.stockFinal)}</td></tr></tfoot>
      </table>
    </div>
  </article>;
}

function LoadingState() {
  return <div className="space-y-5"><div className="h-36 animate-pulse rounded-2xl bg-muted" /><div className="grid grid-cols-1 gap-3 sm:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl bg-muted" />)}</div><div className="h-[420px] animate-pulse rounded-2xl bg-muted" /></div>;
}

function NoDataState({ onLoad, canManageData }: { onLoad: () => void; canManageData: boolean }) {
  return <div className="flex min-h-[60vh] flex-col items-center justify-center text-center"><div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary text-primary"><FileSpreadsheet className="h-7 w-7" /></div><h2 className="font-display text-2xl font-bold">{canManageData ? 'Tu tablero está listo para una base' : 'La base todavía no está disponible'}</h2><p className="mt-2 max-w-md text-sm text-muted-foreground">{canManageData ? 'Carga un Excel con las columnas de ventas para convertirlo en señales accionables. Todo el procesamiento ocurre en este navegador.' : 'Solicita al Analista que cargue la base Excel para visualizar el reporte.'}</p>{canManageData && <button onClick={onLoad} className="mt-6 flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:-translate-y-0.5"><Upload className="h-4 w-4" /> Cargar archivo Excel</button>}</div>;
}

function LandingPage() {
  return <div className="flex min-h-[100dvh] items-center justify-center bg-background px-5 py-10">
    <div className="grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-border bg-card shadow-2xl lg:grid-cols-[1.05fr_0.95fr]">
      <div className="bg-sidebar p-8 text-sidebar-foreground sm:p-12">
        <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground"><TrendingUp className="h-5 w-5" /></div><div><p className="font-display text-xl font-bold">BELOW TRADE</p><p className="text-[10px] uppercase tracking-[0.2em] opacity-55">comercial</p></div></div>
        <p className="mt-16 text-[10px] font-bold uppercase tracking-[0.22em] text-sidebar-primary">Reporte ejecutivo</p>
        <h1 className="mt-3 max-w-lg font-display text-4xl font-bold tracking-[-0.04em] sm:text-5xl">Decisiones comerciales en una sola vista.</h1>
        <p className="mt-5 max-w-lg text-sm leading-7 text-sidebar-foreground/65">Consulta ventas, mercados, stock, tendencias y desempeño de promotoria con acceso protegido.</p>
      </div>
      <div className="flex flex-col justify-center p-8 sm:p-12">
        <h2 className="mt-2 font-display text-3xl font-bold">Ingresa al dashboard</h2>
        <div className="mt-7 flex flex-col gap-3 sm:flex-row"><Link href="/dashboard" className="rounded-xl bg-primary px-5 py-3 text-center text-sm font-bold text-primary-foreground hover:bg-primary/90">Ingreso Cliente</Link><Link href="/analista" className="rounded-xl border border-border bg-card px-5 py-3 text-center text-sm font-bold hover:border-primary hover:text-primary">Acceso Analista</Link></div>
      </div>
    </div>
  </div>;
}

function AnalystLoginPage({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [, setLocation] = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch(analystApi('login'), {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || 'No se pudo iniciar sesión.');
      }
      onAuthenticated();
      setLocation('/dashboard');
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="flex min-h-[100dvh] items-center justify-center bg-background px-4 py-10">
    <div className="w-full max-w-md rounded-[26px] border border-border bg-card p-7 shadow-2xl sm:p-9">
      <Link href="/" className="mb-8 flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"><TrendingUp className="h-5 w-5" /></div><div><p className="font-display text-lg font-bold">BELOW TRADE</p><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">comercial</p></div></Link>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary"><LockKeyhole className="h-5 w-5" /></div>
      <h1 className="mt-5 font-display text-3xl font-bold tracking-tight">Acceso Analista</h1>
      <p className="mt-2 text-sm text-muted-foreground">Ingresa tus credenciales para administrar la base Excel.</p>
      <form onSubmit={submit} className="mt-7 space-y-4">
        <label className="block"><span className="mb-1.5 block text-xs font-bold text-foreground">Usuario</span><input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" inputMode="numeric" required className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
        <label className="block"><span className="mb-1.5 block text-xs font-bold text-foreground">Contraseña</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required className="w-full rounded-xl border border-input bg-background px-3.5 py-3 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
        {error && <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2.5 text-xs font-semibold text-destructive">{error}</p>}
        <button disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60"><LockKeyhole className="h-4 w-4" />{submitting ? 'Verificando…' : 'Ingresar como Analista'}</button>
      </form>
      <Link href="/" className="mt-5 block text-center text-xs font-semibold text-muted-foreground hover:text-primary">Volver al inicio</Link>
    </div>
  </div>;
}

function AppRouter() {
  const [, setLocation] = useLocation();
  const [analystAuthenticated, setAnalystAuthenticated] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    fetch(analystApi('session'), { credentials: 'include' })
      .then((response) => response.json())
      .then((result) => setAnalystAuthenticated(result.authenticated === true))
      .catch(() => setAnalystAuthenticated(false))
      .finally(() => setSessionReady(true));
  }, []);

  const exitDashboard = async () => {
    if (analystAuthenticated) {
      await fetch(analystApi('logout'), { method: 'POST', credentials: 'include' }).catch(() => undefined);
      setAnalystAuthenticated(false);
      queryClient.clear();
    }
    setLocation('/');
  };

  return <ErrorBoundary><Switch>
    <Route path="/" component={LandingPage} />
    <Route path="/analista"><AnalystLoginPage onAuthenticated={() => setAnalystAuthenticated(true)} /></Route>
    <Route path="/dashboard">{sessionReady ? <Dashboard isAdmin={analystAuthenticated} onExit={exitDashboard} /> : <LoadingState />}</Route>
    <Route component={NotFound} />
  </Switch></ErrorBoundary>;
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={basePath}><AppRouter /></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
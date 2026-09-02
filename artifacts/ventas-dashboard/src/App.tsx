import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowDown, ArrowUp, BarChart3, CalendarDays, Check, ChevronDown, CircleAlert, Download, FileSpreadsheet, Filter, LayoutDashboard, Menu, PackageCheck, RefreshCw, Search, SlidersHorizontal, TrendingUp, Upload, Users, X } from 'lucide-react';
import { parseWorkbook, deriveDashboard, emptyFilters, filterRows, formatMoney, formatNumber, type FilterState, type SalesRow } from '@/lib/sales';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, useLocation, Router as WouterRouter } from 'wouter';

const queryClient = new QueryClient();

const colors = ['#268f7e', '#ee8062', '#4968a0', '#d5a638', '#9362a0', '#657b79'];
const fieldLabels: Record<keyof SalesRow, string> = {
  codigoVenta: 'Código venta', fecha: 'Fecha', promotor: 'Promotor', rolPromotor: 'Rol promotor', cliente: 'Cliente',
  mercado: 'Mercado', region: 'Región', departamento: 'Departamento', provincia: 'Provincia', distrito: 'Distrito',
  tipo: 'Tipo', producto: 'Marca / producto', unidadesPorMarca: 'Unidades por marca', montoUnitario: 'Monto unitario por marca (S/)',
  unidadesTotales: 'Unidades totales', peso: 'Peso (kg)', ingresoTotal: 'Ingreso total (S/)', bonificacion: 'Bonificación',
  numeroCanjes: 'Número de canjes', comentario: 'Comentario', stockDegustacionEntregado: 'Stock degustación entregado',
  degustacionUtilizada: 'Degustación utilizada', stockDegustacionRestante: 'Stock degustación restante', canjesEntregados: 'Canjes entregados',
  canjesRealizados: 'Canjes realizados', stockCanjesRestante: 'Stock canjes restante', detalleStockCanjesRestante: 'Detalle stock canjes restante',
  estado: 'Estado',
};

const numericKeys = new Set<keyof SalesRow>([
  'unidadesPorMarca', 'montoUnitario', 'unidadesTotales', 'peso', 'ingresoTotal', 'numeroCanjes',
  'stockDegustacionEntregado', 'degustacionUtilizada', 'stockDegustacionRestante', 'canjesEntregados',
  'canjesRealizados', 'stockCanjesRestante',
]);

type ChartTooltipProps = { active?: boolean; payload?: Array<{ name?: string; value?: number; color?: string; dataKey?: string }>; label?: string };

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

function MetricCard({ label, value, detail, icon, accent, className = '' }: { label: string; value: string; detail: string; icon: ReactNode; accent: string; className?: string }) {
  return (
    <article className={`panel panel-hover stagger-in rounded-2xl p-4 sm:p-5 ${className}`}>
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
    <label className="min-w-[145px] flex-1">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
      <span className="relative block">
        <select value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-input bg-background px-3 pr-8 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15">
          <option value="">Todos</option>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-muted-foreground" />
      </span>
    </label>
  );
}

function EmptyFiltered({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 p-8 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-primary"><Search className="h-5 w-5" /></div>
      <h3 className="font-display text-lg font-bold">No hay registros en esta vista</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">Prueba quitando un filtro o ampliando el rango de fechas para volver a ver señales.</p>
      <button onClick={onClear} className="mt-5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground transition-transform hover:-translate-y-0.5">Limpiar filtros</button>
    </div>
  );
}

function Dashboard() {
  const [rows, setRows] = useState<SalesRow[]>([]);
  const [fileName, setFileName] = useState('ventas-base.xlsx');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<FilterState>(emptyFilters);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<keyof SalesRow>('fecha');
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);
  const [mobileNav, setMobileNav] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadVersion = useRef(0);
  const pageSize = 12;

  const loadBuffer = async (buffer: ArrayBuffer, name: string) => {
    setLoading(true);
    setError('');
    try {
      const parsed = parseWorkbook(buffer);
      if (!parsed.length) throw new Error('La hoja no contiene registros después de sus encabezados.');
      setRows(parsed);
      setFileName(name);
      setFilters(emptyFilters);
      setSearch('');
      setPage(1);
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
  const options = useMemo(() => ({
    region: [...new Set(rows.map((row) => row.region).filter(Boolean))].sort(),
    departamento: [...new Set(rows.map((row) => row.departamento).filter(Boolean))].sort(),
    mercado: [...new Set(rows.map((row) => row.mercado).filter(Boolean))].sort(),
    promotor: [...new Set(rows.map((row) => row.promotor).filter(Boolean))].sort(),
    tipo: [...new Set(rows.map((row) => row.tipo).filter(Boolean))].sort(),
    producto: [...new Set(rows.map((row) => row.producto).filter(Boolean))].sort(),
  }), [rows]);
  const visibleRows = useMemo(() => {
    const searched = search.trim().toLowerCase();
    const result = filteredRows.filter((row) => !searched || Object.values(row).some((value) => String(value).toLowerCase().includes(searched)));
    return [...result].sort((a, b) => {
      const left = a[sortKey]; const right = b[sortKey];
      const comparison = numericKeys.has(sortKey) ? Number(left) - Number(right) : String(left).localeCompare(String(right), 'es');
      return sortAsc ? comparison : -comparison;
    });
  }, [filteredRows, search, sortAsc, sortKey]);
  const totalPages = Math.max(1, Math.ceil(visibleRows.length / pageSize));
  const pageRows = visibleRows.slice((page - 1) * pageSize, page * pageSize);
  const dateBounds = useMemo(() => {
    const dates = rows.map((row) => row.fecha).filter(Boolean).sort();
    return { min: dates[0] ?? '', max: dates[dates.length - 1] ?? '' };
  }, [rows]);
  const hasFilters = Object.values(filters).some(Boolean);

  const updateFilter = (key: keyof FilterState, value: string) => { setFilters((current) => ({ ...current, [key]: value })); setPage(1); };
  const applyChartFilter = (key: keyof FilterState, value: string) => updateFilter(key, value);
  const applyDateFilter = (date: string) => { setFilters((current) => ({ ...current, from: date, to: date })); setPage(1); };
  const clearFilters = () => { setFilters(emptyFilters); setPage(1); };
  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.(xlsx|xls)$/i.test(file.name)) { setError('Formato no compatible. Selecciona un archivo .xlsx o .xls.'); return; }
    loadVersion.current += 1;
    await loadBuffer(await file.arrayBuffer(), file.name);
  };
  const exportCsv = () => {
    const columns = Object.keys(fieldLabels) as Array<keyof SalesRow>;
    const csv = [columns.map((key) => fieldLabels[key]), ...visibleRows.map((row) => columns.map((key) => row[key]))]
      .map((line) => line.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(';')).join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
    anchor.href = url; anchor.download = `ventas-filtradas-${new Date().toISOString().slice(0, 10)}.csv`; anchor.click(); URL.revokeObjectURL(url);
  };
  const sortBy = (key: keyof SalesRow) => { if (sortKey === key) setSortAsc((current) => !current); else { setSortKey(key); setSortAsc(true); } };
  const scrollTo = (id: string) => { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); setMobileNav(false); };

  return (
    <div className="dashboard-shell min-h-[100dvh] text-foreground">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col bg-sidebar px-4 py-5 text-sidebar-foreground transition-transform duration-200 lg:translate-x-0 ${mobileNav ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 px-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground"><TrendingUp className="h-5 w-5" /><span className="absolute -bottom-1 -right-1 h-2.5 w-2.5 rounded-full border-2 border-sidebar bg-accent" /></div>
          <div><p className="font-display text-lg font-bold tracking-tight">Pulso</p><p className="text-[10px] uppercase tracking-[0.18em] text-sidebar-foreground/55">comercial</p></div>
        </div>
        <div className="mt-10 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/40">Centro de decisiones</div>
        <nav className="mt-3 space-y-1">
          <button onClick={() => scrollTo('resumen')} className="flex w-full items-center gap-3 rounded-xl bg-sidebar-accent px-3 py-2.5 text-left text-sm font-semibold text-sidebar-accent-foreground"><LayoutDashboard className="h-4 w-4 text-sidebar-primary" /> Resumen ejecutivo</button>
          <button onClick={() => scrollTo('lectura')} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"><BarChart3 className="h-4 w-4" /> Lectura comercial</button>
          <button onClick={() => scrollTo('detalle')} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"><FileSpreadsheet className="h-4 w-4" /> Base de ventas</button>
        </nav>
        <div className="mt-auto rounded-2xl border border-sidebar-border bg-sidebar-accent/70 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-sidebar-primary">Fuente activa</p>
          <p className="mt-2 truncate text-xs font-medium text-sidebar-foreground">{fileName}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-sidebar-foreground/55">Datos procesados localmente en tu navegador.</p>
          <button onClick={() => fileInputRef.current?.click()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-sidebar-border px-3 py-2 text-xs font-semibold transition-colors hover:bg-sidebar"><Upload className="h-3.5 w-3.5" /> Reemplazar base</button>
        </div>
      </aside>
      {mobileNav && <button aria-label="Cerrar menú" onClick={() => setMobileNav(false)} className="fixed inset-0 z-30 bg-foreground/30 lg:hidden" />}
      <main className="min-w-0 lg:pl-[250px]">
        <header className="sticky top-0 z-20 border-b border-border/80 bg-background/90 px-4 py-4 backdrop-blur-md sm:px-7 lg:px-10">
          <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <button aria-label="Abrir menú" onClick={() => setMobileNav(true)} className="rounded-lg p-2 hover:bg-muted lg:hidden"><Menu className="h-5 w-5" /></button>
              <div><p className="text-xs font-semibold text-muted-foreground">Reporte ejecutivo / Ventas</p><h1 className="mt-0.5 font-display text-xl font-bold tracking-tight sm:text-2xl">Señales para salir a vender</h1></div>
            </div>
            <div className="flex items-center gap-2">
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleFile} className="hidden" />
              <button onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 rounded-lg border border-input bg-card px-3 py-2 text-xs font-bold text-foreground transition-colors hover:border-primary hover:text-primary"><Upload className="h-3.5 w-3.5" /><span className="hidden sm:inline">Cargar Excel</span></button>
              <button onClick={exportCsv} disabled={!visibleRows.length} className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40"><Download className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Exportar CSV</span><span className="sm:hidden">CSV</span></button>
            </div>
          </div>
        </header>
        <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 lg:px-10 lg:py-8">
          {error && <div className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-3 text-sm text-destructive"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><div className="flex-1"><p className="font-bold">No pudimos actualizar la base</p><p className="mt-0.5 text-xs text-destructive/80">{error}</p></div><button aria-label="Cerrar error" onClick={() => setError('')}><X className="h-4 w-4" /></button></div>}
          {loading ? <LoadingState /> : rows.length === 0 ? <NoDataState onLoad={() => fileInputRef.current?.click()} /> : (
            <>
              <section id="resumen" className="stagger-in">
                <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
                  <div><p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Corte de información</p><h2 className="mt-1 font-display text-3xl font-bold tracking-[-0.04em] sm:text-4xl">El pulso del campo, <span className="text-primary">en una vista.</span></h2><p className="mt-2 max-w-2xl text-sm text-muted-foreground">Lectura operativa sobre {formatNumber(dashboard.metrics.registros)} registros. Filtra, cruza y encuentra dónde poner la siguiente visita.</p></div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-2 w-2 rounded-full bg-primary" /> {fileName} <span className="text-border">•</span> {dateBounds.min || 'sin fecha'} — {dateBounds.max || 'sin fecha'}</div>
                </div>
                <FilterBar filters={filters} options={options} dateBounds={dateBounds} updateFilter={updateFilter} clearFilters={clearFilters} hasFilters={hasFilters} />
                {hasFilters && <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground"><Filter className="h-3.5 w-3.5 text-primary" /> Filtros activos: {Object.entries(filters).filter(([, value]) => value).map(([key, value]) => <button key={key} onClick={() => updateFilter(key as keyof FilterState, '')} className="group flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 font-semibold text-primary hover:bg-primary/15">{value}<X className="h-3 w-3 opacity-60 group-hover:opacity-100" /></button>)}</div>}
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <MetricCard label="Ingreso total" value={formatMoney(dashboard.metrics.ingreso)} detail={`${formatNumber(dashboard.metrics.registros)} registros filtrados`} accent="bg-primary/12 text-primary" icon={<TrendingUp className="h-5 w-5" />} />
                  <MetricCard label="Unidades colocadas" value={formatNumber(dashboard.metrics.unidades)} detail={`${formatNumber(dashboard.metrics.peso, 1)} kg movilizados`} accent="bg-accent/15 text-accent-foreground" icon={<PackageCheck className="h-5 w-5" />} className="stagger-2" />
                  <MetricCard label="Ticket promedio" value={formatMoney(dashboard.metrics.ticket)} detail="Ingreso medio por registro" accent="bg-chart-3/12 text-chart-3" icon={<BarChart3 className="h-5 w-5" />} className="stagger-3" />
                  <MetricCard label="Uso de stock" value={`${formatNumber(dashboard.metrics.utilizacion, 1)}%`} detail={`${formatNumber(dashboard.metrics.stockUtilizado)} de ${formatNumber(dashboard.metrics.stockEntregado)} unidades`} accent="bg-chart-4/15 text-chart-4" icon={<Check className="h-5 w-5" />} className="stagger-4" />
                </div>
              </section>
              {filteredRows.length === 0 ? <div className="mt-6"><EmptyFiltered onClear={clearFilters} /></div> : <DashboardCharts dashboard={dashboard} applyChartFilter={applyChartFilter} applyDateFilter={applyDateFilter} />}
              <DetailTable rows={pageRows} total={visibleRows.length} search={search} setSearch={(value) => { setSearch(value); setPage(1); }} sortKey={sortKey} sortAsc={sortAsc} sortBy={sortBy} page={page} totalPages={totalPages} setPage={setPage} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}

function FilterBar({ filters, options, dateBounds, updateFilter, clearFilters, hasFilters }: { filters: FilterState; options: Record<string, string[]>; dateBounds: { min: string; max: string }; updateFilter: (key: keyof FilterState, value: string) => void; clearFilters: () => void; hasFilters: boolean }) {
  return (
    <div className="panel rounded-2xl p-4">
      <div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2 text-sm font-bold"><SlidersHorizontal className="h-4 w-4 text-primary" /> Explorar base</div>{hasFilters && <button onClick={clearFilters} className="flex items-center gap-1 text-xs font-bold text-primary hover:underline"><RefreshCw className="h-3 w-3" /> Limpiar todo</button>}</div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
        <label><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Desde</span><input type="date" min={dateBounds.min} max={dateBounds.max} value={filters.from} onChange={(event) => updateFilter('from', event.target.value)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
        <label><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Hasta</span><input type="date" min={dateBounds.min} max={dateBounds.max} value={filters.to} onChange={(event) => updateFilter('to', event.target.value)} className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
        <SelectFilter label="Región" value={filters.region} options={options.region} onChange={(value) => updateFilter('region', value)} />
        <SelectFilter label="Departamento" value={filters.departamento} options={options.departamento} onChange={(value) => updateFilter('departamento', value)} />
        <SelectFilter label="Mercado" value={filters.mercado} options={options.mercado} onChange={(value) => updateFilter('mercado', value)} />
        <SelectFilter label="Promotor" value={filters.promotor} options={options.promotor} onChange={(value) => updateFilter('promotor', value)} />
        <SelectFilter label="Tipo" value={filters.tipo} options={options.tipo} onChange={(value) => updateFilter('tipo', value)} />
        <SelectFilter label="Producto" value={filters.producto} options={options.producto} onChange={(value) => updateFilter('producto', value)} />
      </div>
    </div>
  );
}

function DashboardCharts({ dashboard, applyChartFilter, applyDateFilter }: { dashboard: ReturnType<typeof deriveDashboard>; applyChartFilter: (key: keyof FilterState, value: string) => void; applyDateFilter: (date: string) => void }) {
  const topPromoters = dashboard.promoters.slice(0, 7);
  const topRegions = dashboard.regions.slice(0, 7);
  const productMix = dashboard.products.slice(0, 6);
  return (
    <section id="lectura" className="mt-8">
      <SectionTitle eyebrow="Lectura comercial" title="Dónde está ocurriendo el negocio" aside={<span className="text-xs text-muted-foreground">Haz clic en una barra o segmento para filtrar todo el reporte</span>} />
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="panel rounded-2xl p-4 sm:p-5 xl:col-span-3"><div className="mb-4 flex items-start justify-between"><div><h3 className="font-display font-bold">Evolución de ingresos</h3><p className="mt-1 text-xs text-muted-foreground">Ritmo de facturación por fecha</p></div><span className="rounded-lg bg-primary/10 px-2 py-1 text-[10px] font-bold text-primary">{dashboard.timeline.length} periodos</span></div><div className="h-[260px] w-full"><ResponsiveContainer width="100%" height="100%"><LineChart data={dashboard.timeline} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} onClick={(event: any) => { const date = event?.activePayload?.[0]?.payload?.date; if (date && date !== 'Sin fecha') applyDateFilter(date); }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} minTickGap={28} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(value) => `S/${Math.round(value / 1000)}k`} /><Tooltip content={<ChartTooltip />} /><Line type="monotone" dataKey="ingreso" name="Ingreso" stroke="#268f7e" strokeWidth={3} dot={{ r: 3, fill: '#268f7e', strokeWidth: 0, cursor: 'pointer' }} activeDot={{ r: 6, fill: '#ee8062', stroke: '#f8f4ea', strokeWidth: 2 }} /></LineChart></ResponsiveContainer></div></div>
        <div className="panel rounded-2xl p-4 sm:p-5 xl:col-span-2"><div className="mb-4"><h3 className="font-display font-bold">Mezcla de producto</h3><p className="mt-1 text-xs text-muted-foreground">Ingreso por marca / producto</p></div><div className="h-[260px] w-full"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={productMix} dataKey="ingreso" nameKey="name" innerRadius={62} outerRadius={92} paddingAngle={3} onClick={(data: any) => data?.name && applyChartFilter('producto', data.name)}>{productMix.map((item, index) => <Cell key={item.name} fill={colors[index % colors.length]} cursor="pointer" />)}</Pie><Tooltip content={<ChartTooltip />} /><Legend iconType="circle" iconSize={7} formatter={(value) => <span className="text-[11px] text-muted-foreground">{String(value).slice(0, 18)}</span>} /></PieChart></ResponsiveContainer></div></div>
        <div className="panel rounded-2xl p-4 sm:p-5 xl:col-span-3"><div className="mb-4"><h3 className="font-display font-bold">Rendimiento por promotor</h3><p className="mt-1 text-xs text-muted-foreground">Top promotores por ingreso · click para explorar</p></div><div className="h-[280px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={topPromoters} layout="vertical" margin={{ top: 0, right: 12, left: 12, bottom: 0 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) applyChartFilter('promotor', name); }}><CartesianGrid className="chart-grid" horizontal={false} /><XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(value) => `S/${Math.round(value / 1000)}k`} /><YAxis type="category" dataKey="name" width={92} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="ingreso" name="Ingreso" fill="#4968a0" radius={[0, 5, 5, 0]} barSize={17} cursor="pointer" /></BarChart></ResponsiveContainer></div></div>
        <div className="panel rounded-2xl p-4 sm:p-5 xl:col-span-2"><div className="mb-4"><h3 className="font-display font-bold">Región y departamento</h3><p className="mt-1 text-xs text-muted-foreground">Concentración del ingreso</p></div><div className="h-[280px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={topRegions} margin={{ top: 0, right: 8, left: -18, bottom: 0 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) applyChartFilter('region', name); }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} interval={0} angle={-22} textAnchor="end" height={48} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(value) => `${Math.round(value / 1000)}k`} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="ingreso" name="Ingreso" fill="#ee8062" radius={[5, 5, 0, 0]} barSize={24} cursor="pointer" /></BarChart></ResponsiveContainer></div></div>
        <div className="panel rounded-2xl p-4 sm:p-5 xl:col-span-2"><div className="mb-4"><h3 className="font-display font-bold">Canjes y stock</h3><p className="mt-1 text-xs text-muted-foreground">Entregado frente a utilizado y remanente</p></div><div className="h-[260px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={dashboard.stock} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: 'hsl(var(--foreground))' }} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} /><Tooltip content={<ChartTooltip />} /><Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '11px' }} /><Bar dataKey="entregado" name="Entregado" fill="#4968a0" radius={[4, 4, 0, 0]} /><Bar dataKey="utilizado" name="Utilizado" fill="#268f7e" radius={[4, 4, 0, 0]} /><Bar dataKey="restante" name="Restante" fill="#d5a638" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
        <div className="panel rounded-2xl p-4 sm:p-5 xl:col-span-3"><div className="mb-4 flex items-start justify-between"><div><h3 className="font-display font-bold">Tipo de activación</h3><p className="mt-1 text-xs text-muted-foreground">Peso del ingreso y número de registros</p></div><span className="font-data text-xs text-muted-foreground">{formatNumber(dashboard.metrics.canjes)} canjes</span></div><div className="h-[260px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={dashboard.types} margin={{ top: 8, right: 8, left: -18, bottom: 0 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) applyChartFilter('tipo', name); }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }} tickFormatter={(value) => `${Math.round(value / 1000)}k`} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="ingreso" name="Ingreso" fill="#9362a0" radius={[5, 5, 0, 0]} barSize={32} cursor="pointer" /></BarChart></ResponsiveContainer></div></div>
      </div>
    </section>
  );
}

function DetailTable({ rows, total, search, setSearch, sortKey, sortAsc, sortBy, page, totalPages, setPage }: { rows: SalesRow[]; total: number; search: string; setSearch: (value: string) => void; sortKey: keyof SalesRow; sortAsc: boolean; sortBy: (key: keyof SalesRow) => void; page: number; totalPages: number; setPage: (value: number) => void }) {
  const columns = Object.keys(fieldLabels) as Array<keyof SalesRow>;
  const renderCell = (row: SalesRow, column: keyof SalesRow) => {
    const value = row[column];
    if (numericKeys.has(column)) return column === 'ingresoTotal' || column === 'montoUnitario' ? formatMoney(Number(value)) : formatNumber(Number(value), column === 'peso' ? 1 : 0);
    return String(value || '—');
  };
  return (
    <section id="detalle" className="mt-8">
      <SectionTitle eyebrow="Base completa" title="Detalle de ventas" aside={<span className="text-xs text-muted-foreground">{formatNumber(total)} registros en vista</span>} />
      <div className="panel overflow-hidden rounded-2xl">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"><div><h3 className="font-display font-bold">Registro a registro</h3><p className="mt-1 text-xs text-muted-foreground">Todas las columnas clave de la primera hoja.</p></div><label className="relative block sm:w-64"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar en la base..." className="h-9 w-full rounded-lg border border-input bg-background pl-9 pr-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15" /></label></div>
        <div className="scrollbar-thin overflow-x-auto"><table className="w-full min-w-[2100px] text-left text-xs"><thead className="bg-secondary/65 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr>{columns.map((column) => <th key={column} className="whitespace-nowrap px-4 py-3 font-bold"><button onClick={() => sortBy(column)} className="inline-flex items-center gap-1 hover:text-primary">{fieldLabels[column]} {sortKey === column && (sortAsc ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}</button></th>)}</tr></thead><tbody className="divide-y divide-border/70">{rows.map((row, index) => <tr key={`${row.codigoVenta}-${index}`} className="transition-colors hover:bg-primary/[0.035]">{columns.map((column) => <td key={column} className={`max-w-[175px] truncate px-4 py-3 ${numericKeys.has(column) ? 'font-data text-right' : ''} ${column === 'codigoVenta' ? 'font-data font-semibold text-primary' : ''} ${column === 'ingresoTotal' ? 'font-semibold' : ''}`}>{column === 'estado' ? <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-bold ${row.estado.toLowerCase().includes('real') || row.estado.toLowerCase().includes('complet') ? 'bg-primary/12 text-primary' : 'bg-secondary text-muted-foreground'}`}>{row.estado || 'Sin estado'}</span> : renderCell(row, column)}</td>)}</tr>)}</tbody></table>{!rows.length && <div className="px-6 py-12 text-center text-sm text-muted-foreground">No hay filas que coincidan con tu búsqueda.</div>}</div>
        <div className="flex flex-col gap-3 border-t border-border px-4 py-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between"><span>Mostrando {rows.length ? (page - 1) * 12 + 1 : 0}–{Math.min(page * 12, total)} de {formatNumber(total)}</span><div className="flex items-center gap-2"><button onClick={() => setPage(Math.max(1, page - 1))} disabled={page <= 1} className="rounded-lg border border-input px-3 py-1.5 font-semibold text-foreground disabled:opacity-35">Anterior</button><span className="font-data">{page} / {totalPages}</span><button onClick={() => setPage(Math.min(totalPages, page + 1))} disabled={page >= totalPages} className="rounded-lg border border-input px-3 py-1.5 font-semibold text-foreground disabled:opacity-35">Siguiente</button></div></div>
      </div>
    </section>
  );
}

function LoadingState() {
  return <div className="space-y-5"><div className="h-36 animate-pulse rounded-2xl bg-muted" /><div className="grid grid-cols-1 gap-3 sm:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-2xl bg-muted" />)}</div><div className="h-[420px] animate-pulse rounded-2xl bg-muted" /></div>;
}

function NoDataState({ onLoad }: { onLoad: () => void }) {
  return <div className="flex min-h-[60vh] flex-col items-center justify-center text-center"><div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary text-primary"><FileSpreadsheet className="h-7 w-7" /></div><h2 className="font-display text-2xl font-bold">Tu tablero está listo para una base</h2><p className="mt-2 max-w-md text-sm text-muted-foreground">Carga un Excel con las columnas de ventas para convertirlo en señales accionables. Todo el procesamiento ocurre en este navegador.</p><button onClick={onLoad} className="mt-6 flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:-translate-y-0.5"><Upload className="h-4 w-4" /> Cargar archivo Excel</button></div>;
}

function Router() {
  return <Switch><Route path="/" component={Dashboard} /><Route component={NotFound} /></Switch>;
}

function App() {
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><ErrorBoundary><Router /></ErrorBoundary></WouterRouter><Toaster /></TooltipProvider></QueryClientProvider>;
}

export default App;
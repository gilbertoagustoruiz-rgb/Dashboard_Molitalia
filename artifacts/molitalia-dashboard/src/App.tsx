import { type ReactNode, Children, cloneElement, createContext, isValidElement, useContext, useEffect, useMemo, useRef, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Bell,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  Download,
  FileSpreadsheet,
  Filter,
  LayoutDashboard,
  MapPinned,
  Menu,
  Moon,
  Package,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Sun,
  Target,
  Upload,
  Users,
  X,
} from "lucide-react";
import Papa from "papaparse";
import { CSVLink } from "react-csv";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import * as XLSX from "xlsx";
import { Toaster } from "@/components/ui/toaster";
import NotFound from "@/pages/not-found";
import { Route, Switch, Router as WouterRouter } from "wouter";

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 5 * 60 * 1000, refetchOnWindowFocus: false } },
});

const CHART_COLORS = {
  teal: "#A91E28",
  ochre: "#E0B400",
  coral: "#D13B35",
  sage: "#6C7A24",
  slate: "#6B4F3A",
};
const CHART_COLOR_LIST = [CHART_COLORS.teal, CHART_COLORS.ochre, CHART_COLORS.coral, CHART_COLORS.sage, CHART_COLORS.slate];

type Row = {
  id: string;
  date: string;
  city: string;
  commerce: string;
  market: string;
  point: string;
  action: string;
  startPhoto: string;
  exchangeType: string;
  mechanics: string;
  exchanges: number;
  receipt: string;
  client: string;
  dni: string;
  receiptPhoto: string;
  prizePhoto: string;
  dateTime: string;
  ambassador: string;
  category: string;
  product: string;
  kilos: number;
  amount: number;
  units: number;
  unitPrice: number;
};

type FilterKey = "city" | "commerce" | "market" | "action" | "product" | "ambassador" | "category" | "mechanics" | "point";
type Filters = Record<FilterKey, string[]> & { from: string; to: string };
type ChartFilterKey = FilterKey | "week";
type ChartInteraction = { filterKey?: ChartFilterKey; onFilter?: (key: ChartFilterKey, value: string) => void };

const ChartInteractionContext = createContext<ChartInteraction>({});

function chartFilterKey(title: string): ChartFilterKey | undefined {
  const normalized = title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (normalized.includes("ritmo de activaciones") || normalized.includes("evolucion de cobertura") || normalized.includes("semana")) return "week";
  if (normalized.includes("ciudad")) return "city";
  if (normalized.includes("mercado")) return "market";
  if (normalized.includes("embajador") || normalized.includes("equipo")) return "ambassador";
  if (normalized.includes("producto") || normalized.includes("presentacion") || normalized.includes("kilos")) return "product";
  if (normalized.includes("accion")) return "action";
  return undefined;
}

function chartClickValue(event: any, key?: ChartFilterKey): string {
  if (!key) return "";
  const payload = event?.activePayload?.[0]?.payload ?? event?.payload?.payload ?? event?.payload ?? event;
  const field: Record<ChartFilterKey, string> = {
    week: "week",
    city: "ciudad",
    commerce: "commerce",
    market: "mercado",
    action: "name",
    product: "producto",
    ambassador: "equipo",
    category: "category",
    mechanics: "mechanics",
    point: "point",
  };
  return String(event?.activeLabel ?? payload?.[field[key]] ?? "").trim();
}

function enhanceChart(node: ReactNode, interaction: ChartInteraction): ReactNode {
  if (Array.isArray(node)) return Children.map(node, (child) => enhanceChart(child, interaction));
  if (!isValidElement(node)) return node;
  const props = node.props as Record<string, any>;
  const nextProps: Record<string, any> = {};
  const componentName = typeof node.type === "string" ? node.type : ((node.type as any).displayName ?? (node.type as any).name ?? "");
  const isCartesianSeries = ["Bar", "Area", "Line"].includes(componentName);
  const isPieSeries = componentName === "Pie";
  const isChart = ["BarChart", "AreaChart", "LineChart", "PieChart"].includes(componentName);

  if ((isCartesianSeries || isPieSeries) && interaction.filterKey) {
    nextProps.onClick = (event: any) => {
      props.onClick?.(event);
      const value = chartClickValue(event, interaction.filterKey);
      if (value && interaction.filterKey) interaction.onFilter?.(interaction.filterKey, value);
    };
  }
  if (isChart && interaction.filterKey) {
    nextProps.className = `${props.className ?? ""} chart-clickable`;
  }
  const enhancedChildren = Children.toArray(props.children).map((child) => enhanceChart(child, interaction));
  if (isCartesianSeries || isPieSeries) {
    nextProps.children = [
      ...enhancedChildren,
      <LabelList key="visible-labels" dataKey={props.dataKey} position={isPieSeries ? "outside" : "top"} fill="hsl(var(--foreground))" stroke="none" fontSize={9} fontWeight={700} />,
    ];
  } else if (props.children) {
    nextProps.children = enhancedChildren;
  }
  return cloneElement(node, nextProps);
}

const emptyFilters: Filters = { from: "", to: "", city: [], commerce: [], market: [], action: [], product: [], ambassador: [], category: [], mechanics: [], point: [] };
const NAV = [
  { id: "resumen", label: "Resumen Ejecutivo", icon: LayoutDashboard, group: "Lectura rápida" },
  { id: "actividad", label: "Actividad y Cobertura", icon: Activity, group: "Lectura rápida" },
  { id: "comercial", label: "Resultados Comerciales", icon: Target, group: "Resultados" },
  { id: "ciudades", label: "Ciudades y Mercados", icon: MapPinned, group: "Resultados" },
  { id: "productos", label: "Productos y Presentaciones", icon: Package, group: "Resultados" },
  { id: "productividad", label: "Productividad de Campo", icon: Users, group: "Ejecución" },
  { id: "detalle", label: "Detalle de Registros", icon: ClipboardCheck, group: "Ejecución" },
];
const REMOTE_BASE_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vSrhnNWID9FeGxGytcSTwO9knHlsj2B9im9srB1zsrb9ujrQWFcB5J0e0GOj6ZY41wOa_6tjC9sbQNR/pub?output=xlsx";

function excelDate(value: string): string {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return value || "Sin fecha";
  const date = new Date(Date.UTC(1899, 11, 30) + numeric * 86400000);
  return date.toISOString().slice(0, 10);
}

function isoWeek(value: string): { key: string; label: string } {
  if (!value || value === "Sin fecha") return { key: "9999-99", label: "Sin fecha" };
  const [year, month, day] = value.split("-").map(Number);
  if (![year, month, day].every(Number.isFinite)) return { key: "9999-99", label: "Sin fecha" };
  const date = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayOfWeek);
  const isoYear = date.getUTCFullYear();
  const firstDayOfYear = new Date(Date.UTC(isoYear, 0, 1));
  const week = Math.ceil((((date.getTime() - firstDayOfYear.getTime()) / 86400000) + 1) / 7);
  return { key: `${isoYear}-${String(week).padStart(2, "0")}`, label: `Sem ${String(week).padStart(2, "0")}` };
}

function isoWeekRange(value: string): { from: string; to: string } | null {
  const [year, month, day] = value.split("-").map(Number);
  if (![year, month, day].every(Number.isFinite)) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = date.getUTCDay() || 7;
  const from = new Date(date);
  from.setUTCDate(date.getUTCDate() - dayOfWeek + 1);
  const to = new Date(from);
  to.setUTCDate(from.getUTCDate() + 6);
  return { from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) };
}

function normalizeAction(value: string): string {
  const action = value.trim().toLowerCase().replace(/\s+/g, " ");
  if (action.includes("venta") && action.includes("canje")) return "Venta + Canje";
  if (action.includes("canje")) return "Canje";
  if (action.includes("venta")) return "Venta";
  return "Otros";
}

function parseRows(input: Record<string, unknown>[]): Row[] {
  return input.map((r, index) => ({
    id: String(r["Nro. de Formulario"] || index + 1),
    date: excelDate(String(r.Fecha || "")),
    city: String(r.Ciudad || "").trim() || "Sin ciudad",
    commerce: String(r["Tipo Comercio"] || "").trim() || "Sin tipo",
    market: String(r.Mercado || "").trim() || "Sin mercado",
    point: String(r["Punto de Venta / Cliente"] || "").trim() || "Sin punto de venta",
    action: normalizeAction(String(r["Tipo de Acción Denominación"] || "")),
    startPhoto: String(r["Foto de Inicio"] || "").trim(),
    exchangeType: String(r["Tipo de Canje Denominación"] || "").trim() || "Sin tipo",
    mechanics: String(r["Mecánica Denominación"] || "").trim(),
    exchanges: Number(r["Cantidad de Canjes"]) || 0,
    receipt: String(r["Nro. de Boleta"] || "").trim(),
    client: String(r["Nombre del Cliente"] || "").trim(),
    dni: String(r["Nro. DNI/CE"] || "").trim(),
    receiptPhoto: String(r["Foto de Comprobante"] || "").trim(),
    prizePhoto: String(r["Foto de Premiación"] || "").trim(),
    dateTime: excelDate(String(r["Fecha y Hora"] || "")),
    ambassador: String(r["Nombre_Usuario (Embajador)"] || "").trim(),
    category: String(r["Categoría"] || "").trim() || "Sin categoría",
    product: String(r["Producto (SKU)"] || "").trim() || "Sin producto",
    kilos: Number(r["Total Kilos"]) || 0,
    amount: Number(r["Monto Total (Soles)"]) || 0,
    units: Number(r.Und) || 0,
    unitPrice: Number(r["Pre-Uni"]) || 0,
  }));
}

function parseCsv(text: string): Row[] {
  const result = Papa.parse<Record<string, unknown>>(text, { header: true, skipEmptyLines: true });
  return parseRows(result.data);
}

function parseWorkbook(buffer: ArrayBuffer): Row[] {
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) throw new Error("El archivo Excel no contiene hojas");
  return parseRows(XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" }));
}

function formatMoney(value: number) {
  return `S/ ${value.toLocaleString("es-PE", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}
function compact(value: number) {
  return new Intl.NumberFormat("es-PE", { notation: "compact", maximumFractionDigits: 1 }).format(value);
}
function pct(value: number) {
  return `${value.toLocaleString("es-PE", { maximumFractionDigits: 1 })}%`;
}
function safeDate(value: string) {
  if (!value || value === "Sin fecha") return "Sin fecha";
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${y}`;
}
function downloadCsv(name: string, data: Record<string, unknown>[]) {
  const keys = data.length ? Object.keys(data[0]) : [];
  const csv = [keys.join(","), ...data.map((row) => keys.map((key) => `"${String(row[key] ?? "").replaceAll('"', '""')}"`).join(","))].join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

function FilterMenu({ label, values, selected, onToggle }: { label: string; values: string[]; selected: string[]; onToggle: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const shown = values.filter((value) => value.toLowerCase().includes(query.toLowerCase())).slice(0, 30);
  return (
    <div className="relative min-w-[150px]">
      <button onClick={() => setOpen((v) => !v)} className={`flex h-9 w-full items-center justify-between gap-2 rounded-lg border bg-card px-3 text-left text-[12px] transition ${selected.length ? "border-primary/60 text-primary" : "border-border text-muted-foreground"} hover:bg-muted`} aria-expanded={open}>
        <span className="truncate">{label}{selected.length ? ` · ${selected.length}` : ""}</span><ChevronDown className="h-3.5 w-3.5 shrink-0" />
      </button>
      {open && (
        <div className="absolute left-0 top-11 z-30 w-[220px] rounded-xl border border-border bg-popover p-2 shadow-xl">
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-muted px-2">
            <Search className="h-3.5 w-3.5 text-muted-foreground" />
            <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar..." className="h-8 min-w-0 flex-1 bg-transparent text-xs outline-none" />
          </div>
          <div className="scrollbar-thin max-h-48 overflow-auto">
            {shown.map((value) => (
              <label key={value} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs hover:bg-muted">
                <input type="checkbox" checked={selected.includes(value)} onChange={() => onToggle(value)} className="accent-[hsl(var(--primary))]" />
                <span className="truncate">{value}</span>
              </label>
            ))}
            {!shown.length && <p className="p-2 text-xs text-muted-foreground">Sin coincidencias</p>}
          </div>
          <button onClick={() => { selected.forEach(onToggle); setOpen(false); }} className="mt-2 w-full border-t border-border pt-2 text-left text-[11px] text-primary">Limpiar selección</button>
        </div>
      )}
    </div>
  );
}

function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-muted ${className}`} />;
}

function Kpi({ label, value, note, accent = CHART_COLORS.teal, icon: Icon }: { label: string; value: string; note: string; accent?: string; icon: typeof Activity }) {
  return (
    <div className="panel group relative overflow-hidden p-4">
      <div className="absolute right-0 top-0 h-20 w-20 translate-x-7 -translate-y-7 rounded-full opacity-10" style={{ background: accent }} />
      <div className="mb-4 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-[.12em] text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4" style={{ color: accent }} />
      </div>
      <div className="font-mono-custom text-[28px] font-bold tracking-tight" style={{ color: accent }}>{value}</div>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

function ChartCard({ title, eyebrow, data, filename, children, className = "" }: { title: string; eyebrow?: string; data: Record<string, unknown>[]; filename: string; children: ReactNode; className?: string }) {
  const parentInteraction = useContext(ChartInteractionContext);
  const filterKey = chartFilterKey(title);
  const interaction = { ...parentInteraction, filterKey };
  return (
    <div className={`panel print-break overflow-hidden ${className}`}>
      <div className="flex items-start justify-between gap-3 border-b border-border/70 px-5 pb-3 pt-4">
        <div>
          {eyebrow && <p className="mb-1 font-mono-custom text-[9px] uppercase tracking-[.18em] text-primary">{eyebrow}</p>}
          <h3 className="text-sm font-bold tracking-tight">{title}</h3>
          {filterKey && <p className="mt-1 text-[9px] font-medium text-muted-foreground">Haz clic en un dato para filtrar</p>}
        </div>
        <CSVLink data={data} filename={filename} className="print-hidden flex h-7 w-7 items-center justify-center rounded-md bg-muted text-muted-foreground transition hover:bg-primary hover:text-primary-foreground" aria-label={`Exportar ${title} a CSV`}><Download className="h-3.5 w-3.5" /></CSVLink>
      </div>
      <div className="p-4">{data.length ? enhanceChart(children, interaction) : <div className="flex h-[245px] flex-col items-center justify-center text-center"><BarChart3 className="mb-3 h-8 w-8 text-muted-foreground/40" /><p className="text-sm font-medium">Sin datos para esta selección</p><p className="mt-1 max-w-[220px] text-xs text-muted-foreground">Prueba quitando algún filtro global.</p></div>}</div>
    </div>
  );
}

function ChartTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name?: string; value?: number; color?: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-lg"><p className="mb-1 font-bold">{label}</p>{payload.map((item, i) => <p key={i} className="flex items-center gap-2"><span className="h-2 w-2 rounded-full" style={{ background: item.color }} />{item.name}: <b>{typeof item.value === "number" ? item.value.toLocaleString("es-PE") : item.value}</b></p>)}</div>;
}

function EmptyData({ onUpload }: { onUpload: () => void }) {
  return <div className="mx-auto flex min-h-[60dvh] max-w-lg flex-col items-center justify-center text-center"><div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary"><FileSpreadsheet className="h-8 w-8" /></div><h2 className="text-xl font-bold">Carga una base para comenzar</h2><p className="mt-2 text-sm leading-6 text-muted-foreground">El tablero calcula cobertura, canjes y ejecución directamente en tu archivo. No se envía información a ningún servidor.</p><button onClick={onUpload} className="mt-6 flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:opacity-90"><Upload className="h-4 w-4" />Cargar base</button></div>;
}

function Dashboard() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState("resumen");
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [search, setSearch] = useState("");
  const [dark, setDark] = useState(false);
  const [gerencia, setGerencia] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  async function loadDemo() {
    setLoading(true); setError("");
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}molitalia-demo.csv`);
      if (!response.ok) throw new Error("No se pudo leer la base demo");
      setRows(parseCsv(await response.text())); setLastUpdate(new Date());
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo leer la base"); }
    finally { setLoading(false); }
  }
  useEffect(() => { void loadDemo(); }, []);
  useEffect(() => { document.documentElement.classList.toggle("dark", dark); }, [dark]);

  async function loadRemoteBase() {
    setLoading(true); setError("");
    try {
      const response = await fetch(REMOTE_BASE_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`La base publicada respondió con ${response.status}`);
      const nextRows = parseWorkbook(await response.arrayBuffer());
      if (!nextRows.length) throw new Error("La base publicada no contiene registros");
      setRows(nextRows); setLastUpdate(new Date()); setFilters(emptyFilters); setSearch("");
    } catch (e) {
      setError(e instanceof Error ? `No se pudo actualizar desde Google Sheets: ${e.message}` : "No se pudo actualizar desde Google Sheets.");
    } finally { setLoading(false); }
  }

  async function handleFile(file?: File) {
    if (!file) return;
    setLoading(true); setError("");
    try {
      if (file.name.toLowerCase().endsWith(".csv")) {
        setRows(parseCsv(await file.text()));
      } else {
        setRows(parseWorkbook(await file.arrayBuffer()));
      }
      setLastUpdate(new Date()); setFilters(emptyFilters); setSearch("");
    } catch { setError("El archivo no tiene un formato compatible. Usa CSV o Excel."); }
    finally { setLoading(false); }
  }
  function toggleFilter(key: FilterKey, value: string) {
    setFilters((old) => ({ ...old, [key]: old[key].includes(value) ? old[key].filter((v) => v !== value) : [...old[key], value] }));
  }
  function applyChartFilter(key: ChartFilterKey, value: string) {
    if (key === "week") {
      const sample = rows.find((row) => isoWeek(row.date).label === value);
      const range = sample ? isoWeekRange(sample.date) : null;
      if (!range) return;
      setFilters((old) => old.from === range.from && old.to === range.to
        ? { ...old, from: "", to: "" }
        : { ...old, from: range.from, to: range.to });
    } else {
      setFilters((old) => {
        const isSameSelection = old[key].length === 1 && old[key][0] === value;
        return { ...old, [key]: isSameSelection ? [] : [value] };
      });
    }
    setSearch("");
  }
  const values = useMemo(() => ({
    city: [...new Set(rows.map((r) => r.city))].sort(),
    commerce: [...new Set(rows.map((r) => r.commerce))].sort(),
    market: [...new Set(rows.map((r) => r.market))].sort(),
    action: [...new Set(rows.map((r) => r.action))].sort(),
    product: [...new Set(rows.map((r) => r.product))].sort(),
    ambassador: [...new Set(rows.map((r) => r.ambassador).filter(Boolean))].sort(),
    category: [...new Set(rows.map((r) => r.category).filter(Boolean))].sort(),
    mechanics: [...new Set(rows.map((r) => r.mechanics).filter(Boolean))].sort(),
    point: [...new Set(rows.map((r) => r.point).filter(Boolean))].sort(),
  }), [rows]);
  const filtered = useMemo(() => rows.filter((r) => {
    const haystack = `${r.city} ${r.market} ${r.product} ${r.action} ${r.commerce} ${r.ambassador} ${r.category} ${r.mechanics} ${r.point}`.toLowerCase();
    return (!search || haystack.includes(search.toLowerCase()))
      && (!filters.from || r.date >= filters.from)
      && (!filters.to || r.date <= filters.to)
      && (!filters.city.length || filters.city.includes(r.city))
      && (!filters.commerce.length || filters.commerce.includes(r.commerce))
      && (!filters.market.length || filters.market.includes(r.market))
      && (!filters.action.length || filters.action.includes(r.action))
      && (!filters.product.length || filters.product.includes(r.product))
      && (!filters.ambassador.length || filters.ambassador.includes(r.ambassador))
      && (!filters.category.length || filters.category.includes(r.category))
      && (!filters.mechanics.length || filters.mechanics.includes(r.mechanics))
      && (!filters.point.length || filters.point.includes(r.point));
  }), [rows, filters, search]);
  const metrics = useMemo(() => {
    const revenue = filtered.reduce((a, r) => a + r.amount, 0);
    const exchanges = filtered.reduce((a, r) => a + r.exchanges, 0);
    const kilos = filtered.reduce((a, r) => a + r.kilos, 0);
    const units = filtered.reduce((a, r) => a + r.units, 0);
    const activities = new Set(filtered.map((r) => r.id)).size;
    const cities = new Set(filtered.map((r) => r.city)).size;
    const markets = new Set(filtered.map((r) => r.market)).size;
    const points = new Set(filtered.map((r) => r.point)).size;
    const ambassadors = new Set(filtered.map((r) => r.ambassador).filter(Boolean)).size;
    const products = new Set(filtered.map((r) => r.product)).size;
    const days = new Set(filtered.map((r) => r.date).filter((value) => value && value !== "Sin fecha")).size;
    const canjeRows = activities;
    return { revenue, exchanges, kilos, units, activities, cities, markets, points, ambassadors, products, days, canjeRows, avg: activities ? revenue / activities : 0, avgUnits: activities ? units / activities : 0, avgKilos: activities ? kilos / activities : 0, avgDay: days ? activities / days : 0 };
  }, [filtered]);
  const monthly = useMemo(() => {
    const map = new Map<string, { month: string; activaciones: number; canjes: number; soles: number }>();
    filtered.forEach((r) => { const key = r.date.slice(0, 7); const current = map.get(key) || { month: key, activaciones: 0, canjes: 0, soles: 0 }; current.activaciones += 1; current.canjes += r.exchanges; current.soles += r.amount; map.set(key, current); });
    return [...map.values()].sort((a, b) => a.month.localeCompare(b.month)).map((r) => ({ ...r, month: r.month === "Sin fe" ? r.month : r.month.split("-").reverse().join("/") }));
  }, [filtered]);
  const weekly = useMemo(() => {
    const map = new Map<string, { week: string; activaciones: number; canjes: number; soles: number }>();
    filtered.forEach((r) => {
      const period = isoWeek(r.date);
      const current = map.get(period.key) || { week: period.label, activaciones: 0, canjes: 0, soles: 0 };
      current.activaciones += 1;
      current.canjes += r.exchanges;
      current.soles += r.amount;
      map.set(period.key, current);
    });
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, value]) => value);
  }, [filtered]);
  const byAction = useMemo(() => {
    const map = new Map<string, number>(); filtered.forEach((r) => map.set(r.action, (map.get(r.action) || 0) + 1)); return [...map].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [filtered]);
  const byCity = useMemo(() => {
    const map = new Map<string, { ciudad: string; activaciones: number; canjes: number; soles: number }>(); filtered.forEach((r) => { const c = map.get(r.city) || { ciudad: r.city, activaciones: 0, canjes: 0, soles: 0 }; c.activaciones += 1; c.canjes += r.exchanges; c.soles += r.amount; map.set(r.city, c); }); return [...map.values()].sort((a, b) => b.activaciones - a.activaciones);
  }, [filtered]);
  const byMarket = useMemo(() => {
    const map = new Map<string, { mercado: string; activaciones: number; canjes: number; soles: number }>(); filtered.forEach((r) => { const item = map.get(r.market) || { mercado: r.market, activaciones: 0, canjes: 0, soles: 0 }; item.activaciones += 1; item.canjes += r.exchanges; item.soles += r.amount; map.set(r.market, item); }); return [...map.values()].sort((a, b) => b.activaciones - a.activaciones).slice(0, 10);
  }, [filtered]);
  const byProduct = useMemo(() => {
    const map = new Map<string, { producto: string; unidades: number; kilos: number; soles: number }>(); filtered.forEach((r) => { const p = map.get(r.product) || { producto: r.product, unidades: 0, kilos: 0, soles: 0 }; p.unidades += r.units; p.kilos += r.kilos; p.soles += r.amount; map.set(r.product, p); }); return [...map.values()].sort((a, b) => b.unidades - a.unidades);
  }, [filtered]);
  const byAgent = useMemo(() => {
    const map = new Map<string, { equipo: string; registros: number; canjes: number; soles: number }>(); filtered.forEach((r) => { const key = r.ambassador || "Sin embajador asignado"; const c = map.get(key) || { equipo: key, registros: 0, canjes: 0, soles: 0 }; c.registros += 1; c.canjes += r.exchanges; c.soles += r.amount; map.set(key, c); }); return [...map.values()].sort((a, b) => b.soles - a.soles);
  }, [filtered]);
  const quality = useMemo(() => {
    const complete = filtered.filter((r) => r.receiptPhoto && r.prizePhoto && r.receipt).length;
    const missing = Math.max(0, filtered.length - complete);
    const photos = filtered.filter((r) => r.receiptPhoto && r.prizePhoto).length;
    return { complete, missing, photos, rate: filtered.length ? complete / filtered.length * 100 : 0, photoRate: filtered.length ? photos / filtered.length * 100 : 0 };
  }, [filtered]);

  const sectionIndex = NAV.findIndex((item) => item.id === activeSection);
  function stepSection(direction: number) { setActiveSection(NAV[(sectionIndex + direction + NAV.length) % NAV.length].id); }
  const activeLabel = NAV.find((item) => item.id === activeSection)?.label || "Resumen Ejecutivo";
  const activeFiltersCount = Object.values(filters).reduce((total, value) => total + (Array.isArray(value) ? value.length : value ? 1 : 0), 0) + (search ? 1 : 0);
  const globalExport = () => downloadCsv("molitalia-registros-completos.csv", filtered.map((r) => ({ formulario: r.id, fecha: r.date, fecha_hora: r.dateTime, ciudad: r.city, tipo_comercio: r.commerce, mercado: r.market, punto_de_venta: r.point, accion: r.action, tipo_canje: r.exchangeType, mecanica: r.mechanics, producto: r.product, categoria: r.category, kilos: r.kilos, monto_soles: r.amount, unidades: r.units, precio_unitario: r.unitPrice, cantidad_canjes: r.exchanges, cliente: r.client, dni: r.dni, boleta: r.receipt, embajador: r.ambassador, foto_inicio: r.startPhoto, foto_comprobante: r.receiptPhoto, foto_premiacion: r.prizePhoto })));

  if (!loading && !rows.length) return <EmptyData onUpload={() => fileRef.current?.click()} />;

  return (
    <div className={`grain dashboard-shell${gerencia ? " gerencia-mode" : ""}`}>
      <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={(e) => void handleFile(e.target.files?.[0])} />
      <aside className={`side-rail fixed inset-y-0 left-0 z-40 w-[250px] transform px-4 py-5 transition-transform lg:translate-x-0 ${mobileNav ? "translate-x-0" : "-translate-x-full"}`}>
         <div className="flex items-center justify-between px-2"><div className="flex flex-col gap-3"><div className="todinno-brand-lockup"><img src="/todinno-logo.png" alt="Todinno" /><span className="brand-tagline">DASHBOARD GERENCIAL</span></div><div className="below-wordmark"><span className="below-mark">B</span><span>BELOW GROUP</span></div></div><button className="lg:hidden" onClick={() => setMobileNav(false)} aria-label="Cerrar navegación"><X className="h-4 w-4" /></button></div>
        <div className="mt-9 px-2"><p className="font-mono-custom text-[9px] uppercase tracking-[.18em] opacity-45">Command center</p><p className="mt-2 text-xs leading-5 opacity-60">Decisiones de campo con una sola lectura.</p></div>
        <nav className="mt-8 space-y-5">{["Lectura rápida", "Resultados", "Ejecución"].map((group) => <div key={group}><p className="mb-2 px-2 font-mono-custom text-[9px] uppercase tracking-[.16em] opacity-40">{group}</p><div className="space-y-1">{NAV.filter((n) => n.group === group).map((item) => { const Icon = item.icon; return <button key={item.id} onClick={() => { setActiveSection(item.id); setMobileNav(false); }} className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left text-[12px] transition ${activeSection === item.id ? "bg-[hsl(var(--secondary))] font-bold text-[hsl(var(--foreground))]" : "opacity-65 hover:bg-white/10 hover:opacity-100"}`}><Icon className="h-4 w-4 shrink-0" />{item.label}</button>; })}</div></div>)}</nav>
        <div className="absolute bottom-5 left-6 right-6 border-t border-white/10 pt-4"><p className="font-mono-custom text-[9px] uppercase tracking-[.14em] opacity-40">Datos locales</p><p className="mt-1 text-[11px] opacity-60">{rows.length ? `${rows.length} registros cargados` : "Esperando base"}</p></div>
      </aside>
      <main className="dashboard-main min-h-[100dvh] lg:ml-[250px]">
        <header className="top-controls sticky top-0 z-20 border-b border-border/70 bg-background/90 px-4 py-3 backdrop-blur-md sm:px-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
             <div className="flex items-center gap-3"><button className="rounded-lg p-2 hover:bg-muted lg:hidden" onClick={() => setMobileNav(true)} aria-label="Abrir navegación"><Menu className="h-5 w-5" /></button><div><p className="font-mono-custom text-[9px] uppercase tracking-[.18em] text-primary">TODINNO / Dashboard Gerencial</p><h1 className="mt-0.5 text-lg font-bold tracking-tight sm:text-xl">{activeLabel}</h1></div></div>
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="hidden items-center gap-1.5 rounded-full bg-[hsl(var(--chart-4)/.12)] px-2.5 py-1 text-[10px] font-bold text-[hsl(var(--chart-4))] sm:flex"><span className="pulse-dot h-1.5 w-1.5 rounded-full bg-[hsl(var(--chart-4))]" />Base local</span>
              <button onClick={() => void loadRemoteBase()} className="flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium hover:bg-muted" title="Actualizar desde Google Sheets"><RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /><span className="hidden sm:inline">Actualizar</span></button>
              <button onClick={() => fileRef.current?.click()} className="flex h-8 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-bold text-primary-foreground hover:opacity-90"><Upload className="h-3.5 w-3.5" /><span className="hidden sm:inline">Cargar base</span></button>
              <button onClick={globalExport} disabled={!filtered.length} className="hidden h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-xs font-medium hover:bg-muted disabled:opacity-40 sm:flex"><Download className="h-3.5 w-3.5" />Exportar</button>
              <button onClick={() => window.print()} className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card hover:bg-muted" aria-label="Imprimir o guardar como PDF"><Printer className="h-3.5 w-3.5" /></button>
              <button onClick={() => setDark((v) => !v)} className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-card hover:bg-muted" aria-label="Cambiar tema">{dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}</button>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-muted-foreground"><span>{lastUpdate ? `Última actualización: ${lastUpdate.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })}` : "Cargando base..."}</span><button onClick={() => { setGerencia((v) => !v); setActiveSection("resumen"); }} className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 font-bold transition ${gerencia ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:bg-primary/10 hover:text-primary"}`}><Sparkles className="h-3 w-3" />Modo Gerencia {gerencia ? "activo" : ""}</button></div>
        </header>
        <div className="px-4 py-5 sm:px-7 sm:py-7">
           <div className="mb-4 flex justify-end">
             <button onClick={() => setFiltersOpen(true)} className="flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs font-bold text-primary shadow-sm hover:bg-muted"><Filter className="h-4 w-4" />Filtros{activeFiltersCount > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">{activeFiltersCount}</span>}</button>
           </div>
           {filtersOpen && <><button className="fixed inset-0 z-40 cursor-default bg-black/25 backdrop-blur-[1px]" onClick={() => setFiltersOpen(false)} aria-label="Cerrar filtros" /><aside className="filters-drawer fixed inset-y-0 right-0 z-50 w-[330px] max-w-[92vw] overflow-y-auto border-l border-border bg-background p-5 shadow-2xl">
             <div className="mb-5 flex items-start justify-between"><div><p className="font-mono-custom text-[9px] uppercase tracking-[.18em] text-primary">Panel contextual</p><h2 className="mt-1 text-lg font-bold">Filtros</h2><p className="mt-1 text-xs text-muted-foreground">Se aplican a la vista activa y al resto del dashboard.</p></div><button onClick={() => setFiltersOpen(false)} className="rounded-lg border border-border p-2 hover:bg-muted" aria-label="Cerrar filtros"><X className="h-4 w-4" /></button></div>
             <div className="space-y-3">
               <label className="block"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Búsqueda</span><div className="flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3"><Search className="h-3.5 w-3.5 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ciudad, mercado, producto..." className="min-w-0 flex-1 bg-transparent text-xs outline-none" />{search && <button onClick={() => setSearch("")} aria-label="Limpiar búsqueda"><X className="h-3.5 w-3.5" /></button>}</div></label>
               <div className="grid grid-cols-2 gap-2"><label><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Desde</span><input type="date" value={filters.from} onChange={(event) => setFilters((old) => ({ ...old, from: event.target.value }))} className="h-10 w-full rounded-lg border border-border bg-card px-2 text-xs outline-none" /></label><label><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Hasta</span><input type="date" value={filters.to} onChange={(event) => setFilters((old) => ({ ...old, to: event.target.value }))} className="h-10 w-full rounded-lg border border-border bg-card px-2 text-xs outline-none" /></label></div>
               <FilterMenu label="Ciudad" values={values.city} selected={filters.city} onToggle={(v) => toggleFilter("city", v)} /><FilterMenu label="Tipo de comercio" values={values.commerce} selected={filters.commerce} onToggle={(v) => toggleFilter("commerce", v)} /><FilterMenu label="Mercado" values={values.market} selected={filters.market} onToggle={(v) => toggleFilter("market", v)} /><FilterMenu label="Acción" values={values.action} selected={filters.action} onToggle={(v) => toggleFilter("action", v)} /><FilterMenu label="Producto" values={values.product} selected={filters.product} onToggle={(v) => toggleFilter("product", v)} /><FilterMenu label="Embajador" values={values.ambassador} selected={filters.ambassador} onToggle={(v) => toggleFilter("ambassador", v)} /><FilterMenu label="Categoría" values={values.category} selected={filters.category} onToggle={(v) => toggleFilter("category", v)} /><FilterMenu label="Mecánica" values={values.mechanics} selected={filters.mechanics} onToggle={(v) => toggleFilter("mechanics", v)} /><FilterMenu label="Punto de venta" values={values.point} selected={filters.point} onToggle={(v) => toggleFilter("point", v)} />
             </div>
             <div className="sticky bottom-0 mt-6 grid grid-cols-2 gap-2 border-t border-border bg-background pt-4"><button onClick={() => { setFilters(emptyFilters); setSearch(""); }} className="rounded-lg border border-border px-3 py-2 text-xs font-bold hover:bg-muted">Limpiar</button><button onClick={() => setFiltersOpen(false)} className="rounded-lg bg-primary px-3 py-2 text-xs font-bold text-primary-foreground hover:opacity-90">Aplicar filtros</button></div>
             <p className="mt-3 text-center text-[10px] text-muted-foreground">{filtered.length.toLocaleString("es-PE")} de {rows.length.toLocaleString("es-PE")} registros visibles</p>
           </aside></>}
           <div className="filter-bar panel mb-6 p-3">
            <div className="flex flex-wrap items-center gap-2"><div className="flex h-9 min-w-[210px] flex-1 items-center gap-2 rounded-lg border border-border bg-background px-3 sm:max-w-[280px]"><Search className="h-3.5 w-3.5 text-muted-foreground" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar ciudad, mercado, producto..." className="min-w-0 flex-1 bg-transparent text-xs outline-none" />{search && <button onClick={() => setSearch("")} aria-label="Limpiar búsqueda"><X className="h-3.5 w-3.5 text-muted-foreground" /></button>}</div><FilterMenu label="Ciudad" values={values.city} selected={filters.city} onToggle={(v) => toggleFilter("city", v)} /><FilterMenu label="Tipo comercio" values={values.commerce} selected={filters.commerce} onToggle={(v) => toggleFilter("commerce", v)} /><FilterMenu label="Mercado" values={values.market} selected={filters.market} onToggle={(v) => toggleFilter("market", v)} /><FilterMenu label="Acción" values={values.action} selected={filters.action} onToggle={(v) => toggleFilter("action", v)} /><FilterMenu label="Producto" values={values.product} selected={filters.product} onToggle={(v) => toggleFilter("product", v)} /><button onClick={() => { setFilters(emptyFilters); setSearch(""); }} className="flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"><Filter className="h-3.5 w-3.5" />Limpiar</button></div>
             <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/60 pt-2">
               <label className="flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-2 text-[11px] text-muted-foreground">
                 Desde
                 <input type="date" value={filters.from} onChange={(event) => setFilters((old) => ({ ...old, from: event.target.value }))} className="min-w-0 bg-transparent text-xs text-foreground outline-none" />
               </label>
               <label className="flex h-9 items-center gap-2 rounded-lg border border-border bg-background px-2 text-[11px] text-muted-foreground">
                 Hasta
                 <input type="date" value={filters.to} onChange={(event) => setFilters((old) => ({ ...old, to: event.target.value }))} className="min-w-0 bg-transparent text-xs text-foreground outline-none" />
               </label>
               <FilterMenu label="Embajador" values={values.ambassador} selected={filters.ambassador} onToggle={(v) => toggleFilter("ambassador", v)} />
               <FilterMenu label="Categoría" values={values.category} selected={filters.category} onToggle={(v) => toggleFilter("category", v)} />
               <FilterMenu label="Mecánica" values={values.mechanics} selected={filters.mechanics} onToggle={(v) => toggleFilter("mechanics", v)} />
               <FilterMenu label="Punto de venta" values={values.point} selected={filters.point} onToggle={(v) => toggleFilter("point", v)} />
             </div>
             <div className="mt-2 flex items-center gap-2 text-[10px] text-muted-foreground"><span className="font-mono-custom font-bold text-primary">{filtered.length.toLocaleString("es-PE")}</span> de {rows.length.toLocaleString("es-PE")} registros visibles <span className="h-1 w-1 rounded-full bg-border" />Los filtros aplican a todas las vistas</div>
          </div>
          {error && <div className="mb-5 flex items-center justify-between rounded-lg border border-[hsl(var(--destructive)/.3)] bg-[hsl(var(--destructive)/.08)] px-4 py-3 text-sm text-[hsl(var(--destructive))]"><span>{error}</span><button onClick={() => void loadDemo()} className="font-bold underline">Reintentar</button></div>}
           {loading ? <div className="space-y-5"><div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{[1, 2, 3, 4].map((i) => <SkeletonBlock key={i} className="h-[132px]" />)}</div><SkeletonBlock className="h-[320px]" /></div> : <ChartInteractionContext.Provider value={{ onFilter: applyChartFilter }}><SectionContent active={activeSection} rows={filtered} metrics={metrics} monthly={monthly} weekly={weekly} byAction={byAction} byCity={byCity} byMarket={byMarket} byProduct={byProduct} byAgent={byAgent} quality={quality} onExport={globalExport} /></ChartInteractionContext.Provider>}
           <div className="mt-8 flex items-center justify-between border-t border-border/70 pt-4 text-[10px] text-muted-foreground"><span>Fuente: archivo local · datos demo Todinno</span><span className="flex items-center gap-1"><CircleHelp className="h-3 w-3" />Datos originales visibles</span></div>
        </div>
        {gerencia && <div className="fixed bottom-5 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-border bg-card/95 p-2 shadow-2xl backdrop-blur"><button onClick={() => stepSection(-1)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted hover:bg-primary hover:text-primary-foreground" aria-label="Sección anterior"><ChevronLeft className="h-4 w-4" /></button><span className="px-2 text-xs font-bold">{sectionIndex + 1} / {NAV.length}</span><button onClick={() => stepSection(1)} className="flex h-8 w-8 items-center justify-center rounded-lg bg-muted hover:bg-primary hover:text-primary-foreground" aria-label="Siguiente sección"><ChevronRight className="h-4 w-4" /></button></div>}
      </main>
    </div>
  );
}

type SectionProps = { active: string; rows: Row[]; metrics: { revenue: number; exchanges: number; kilos: number; units: number; activities: number; cities: number; markets: number; points: number; ambassadors: number; products: number; days: number; canjeRows: number; avg: number; avgUnits: number; avgKilos: number; avgDay: number }; monthly: Array<{ month: string; activaciones: number; canjes: number; soles: number }>; weekly: Array<{ week: string; activaciones: number; canjes: number; soles: number }>; byAction: Array<{ name: string; value: number }>; byCity: Array<{ ciudad: string; activaciones: number; canjes: number; soles: number }>; byMarket: Array<{ mercado: string; activaciones: number; canjes: number; soles: number }>; byProduct: Array<{ producto: string; unidades: number; kilos: number; soles: number }>; byAgent: Array<{ equipo: string; registros: number; canjes: number; soles: number }>; quality: { complete: number; missing: number; photos: number; rate: number; photoRate: number }; onExport: () => void };

function SectionContent(props: SectionProps) {
  const { active, rows, metrics, monthly, weekly, byAction, byCity, byMarket, byProduct, byAgent, quality, onExport } = props;
  const axis = { tick: { fontSize: 10, fill: "hsl(var(--muted-foreground))" }, stroke: "hsl(var(--border))" };
  const chartProps = { margin: { top: 8, right: 8, left: -18, bottom: 0 } };
  if (active === "detalle") return <DetailSectionFull rows={rows} onExport={onExport} />;
  if (active === "calidad") return <QualitySection rows={rows} />;
  if (active === "productividad") return <ProductivitySection rows={rows} metrics={metrics} byCity={byCity} byMarket={byMarket} byAgent={byAgent} />;
  if (active === "resumen") return <><div className="mb-5 flex items-end justify-between"><div><p className="mb-1 font-mono-custom text-[10px] uppercase tracking-[.18em] text-primary">Vista de decisión</p><h2 className="text-2xl font-bold tracking-tight sm:text-3xl">La operación, en una mirada.</h2><p className="mt-1 text-sm text-muted-foreground">Cobertura y resultado comercial derivados de la base seleccionada.</p></div><div className="hidden rounded-lg border border-border bg-card px-3 py-2 text-right sm:block"><p className="font-mono-custom text-[9px] uppercase tracking-widest text-muted-foreground">Estado de lectura</p><p className="mt-1 text-xs font-bold text-[hsl(var(--chart-4))]">Listo para decisión</p></div></div><div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"><Kpi label="Activaciones" value={metrics.canjeRows.toLocaleString("es-PE")} note={`${rows.length.toLocaleString("es-PE")} registros en base`} icon={Activity} /><Kpi label="Venta registrada" value={formatMoney(metrics.revenue)} note={`${formatMoney(metrics.avg)} promedio por registro`} accent={CHART_COLORS.ochre} icon={Target} /><Kpi label="Canjes entregados" value={metrics.exchanges.toLocaleString("es-PE")} note={`${pct(rows.length ? metrics.canjeRows / rows.length * 100 : 0)} de registros con canje`} accent={CHART_COLORS.coral} icon={Package} /><Kpi label="Cobertura" value={`${metrics.cities} ciudades`} note={`${metrics.markets} mercados identificados`} accent={CHART_COLORS.sage} icon={MapPinned} /></div><div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.7fr_1fr]"><ChartCard title="Ritmo de activaciones" eyebrow="Tendencia semanal · ISO.NUM.SEMANA" data={weekly} filename="ritmo-activaciones-semanal.csv"><ResponsiveContainer width="100%" height={250}><AreaChart data={weekly} {...chartProps}><defs><linearGradient id="fillTeal" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={CHART_COLORS.teal} stopOpacity={.35} /><stop offset="100%" stopColor={CHART_COLORS.teal} stopOpacity={.02} /></linearGradient></defs><CartesianGrid vertical={false} strokeDasharray="3 3" className="chart-grid" /><XAxis dataKey="week" {...axis} /><YAxis {...axis} /><Tooltip content={<ChartTooltip />} /><Area type="monotone" dataKey="activaciones" name="Activaciones" stroke={CHART_COLORS.teal} fill="url(#fillTeal)" strokeWidth={2} isAnimationActive={false} /><Line type="monotone" dataKey="canjes" name="Canjes" stroke={CHART_COLORS.coral} strokeWidth={2} dot={false} isAnimationActive={false} /></AreaChart></ResponsiveContainer><div className="mt-1 flex justify-center gap-5 text-[10px] text-muted-foreground"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#176B78]" />Activaciones</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#C95B48]" />Canjes</span></div></ChartCard><ChartCard title="Mezcla de acciones" eyebrow="Composición de ejecución" data={byAction} filename="mezcla-acciones.csv"><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={byAction} dataKey="value" nameKey="name" cx="50%" cy="45%" outerRadius={78} innerRadius={48} paddingAngle={2} cornerRadius={2} stroke="none" isAnimationActive={false}>{byAction.map((entry, i) => <Cell key={entry.name} fill={CHART_COLOR_LIST[i % CHART_COLOR_LIST.length]} />)}</Pie><Tooltip content={<ChartTooltip />} /></PieChart></ResponsiveContainer><div className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-[10px] text-muted-foreground">{byAction.map((entry, i) => <span key={entry.name} className="flex items-center gap-1"><i className="h-2 w-2 rounded-full" style={{ background: CHART_COLOR_LIST[i % CHART_COLOR_LIST.length] }} />{entry.name} · {entry.value}</span>)}</div></ChartCard></div><div className="mt-4 panel flex flex-col gap-4 border-l-4 border-l-[hsl(var(--secondary))] p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-mono-custom text-[9px] uppercase tracking-widest text-muted-foreground">Señal para gerencia</p><p className="mt-1 text-sm font-bold">La cobertura actual está concentrada en {byCity[0]?.ciudad || "la selección"}.</p><p className="mt-1 text-xs text-muted-foreground">Revisa mercados secundarios para detectar espacio de crecimiento y balancear el despliegue.</p></div><button onClick={() => window.print()} className="flex shrink-0 items-center justify-center gap-2 rounded-lg bg-foreground px-3 py-2 text-xs font-bold text-background hover:opacity-90"><Printer className="h-3.5 w-3.5" />Compartir lectura</button></div></>;
  if (active === "actividad") return <><SectionIntro eyebrow="01 / Cobertura" title="Dónde está ocurriendo la actividad." copy="Una lectura de presencia territorial: volumen, mercados y cadencia de activaciones." /><div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]"><ChartCard title="Activaciones por ciudad" data={byCity} filename="activaciones-por-ciudad.csv"><ResponsiveContainer width="100%" height={300}><BarChart data={byCity} layout="vertical" {...chartProps}><CartesianGrid horizontal={false} className="chart-grid" /><XAxis type="number" {...axis} /><YAxis dataKey="ciudad" type="category" width={75} {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="activaciones" name="Activaciones" fill={CHART_COLORS.teal} fillOpacity={.85} radius={[0, 4, 4, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard><ChartCard title="Evolución de cobertura" data={weekly} filename="evolucion-cobertura-semanal.csv"><ResponsiveContainer width="100%" height={300}><BarChart data={weekly} {...chartProps}><CartesianGrid vertical={false} className="chart-grid" /><XAxis dataKey="week" {...axis} /><YAxis {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="activaciones" name="Activaciones" fill={CHART_COLORS.ochre} fillOpacity={.85} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard></div><ChartCard title="Mercados con mayor actividad" data={byMarket} filename="mercados-actividad.csv" className="mt-4"><ResponsiveContainer width="100%" height={250}><BarChart data={byMarket} {...chartProps}><CartesianGrid vertical={false} className="chart-grid" /><XAxis dataKey="mercado" angle={-25} textAnchor="end" height={62} {...axis} /><YAxis {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="activaciones" name="Activaciones" fill={CHART_COLORS.sage} fillOpacity={.85} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard></>;
  if (active === "comercial") return <><SectionIntro eyebrow="02 / Resultado comercial" title="La actividad que sí mueve producto." copy="Venta registrada, canjes y valor medio por intervención en el periodo seleccionado." /><div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3"><Kpi label="Venta total" value={formatMoney(metrics.revenue)} note="Monto registrado en soles" accent={CHART_COLORS.ochre} icon={Target} /><Kpi label="Total kilos" value={metrics.kilos.toLocaleString("es-PE", { maximumFractionDigits: 1 })} note="Volumen reportado" accent={CHART_COLORS.teal} icon={Package} /><Kpi label="Ticket medio" value={formatMoney(metrics.avg)} note="Por registro filtrado" accent={CHART_COLORS.coral} icon={BarChart3} /></div><div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]"><ChartCard title="Venta por ciudad" data={byCity} filename="venta-por-ciudad.csv"><ResponsiveContainer width="100%" height={280}><BarChart data={byCity} {...chartProps}><CartesianGrid vertical={false} className="chart-grid" /><XAxis dataKey="ciudad" {...axis} /><YAxis tickFormatter={(v) => `S/${compact(v)}`} {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="soles" name="Venta soles" fill={CHART_COLORS.ochre} fillOpacity={.85} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard><ChartCard title="Cadencia comercial por embajador" eyebrow="Venta registrada por embajador" data={byAgent} filename="cadencia-comercial-por-embajador.csv"><ResponsiveContainer width="100%" height={Math.max(300, Math.min(520, byAgent.length * 38))}><BarChart data={byAgent} layout="vertical" {...chartProps}><CartesianGrid horizontal={false} className="chart-grid" /><XAxis type="number" tickFormatter={(v) => `S/${compact(v)}`} {...axis} /><YAxis dataKey="equipo" type="category" width={126} {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="soles" name="Venta soles" fill={CHART_COLORS.ochre} fillOpacity={.85} radius={[0, 4, 4, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard></div></>;
  if (active === "ciudades") return <><SectionIntro eyebrow="03 / Territorio" title="Ciudades y mercados, lado a lado." copy="Compara intensidad de ejecución y resultado para priorizar la siguiente conversación comercial." /><div className="grid grid-cols-1 gap-4 xl:grid-cols-2"><ChartCard title="Huella por ciudad" data={byCity} filename="huella-ciudades.csv"><ResponsiveContainer width="100%" height={290}><BarChart data={byCity} {...chartProps}><CartesianGrid vertical={false} className="chart-grid" /><XAxis dataKey="ciudad" {...axis} /><YAxis {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="activaciones" name="Activaciones" fill={CHART_COLORS.teal} fillOpacity={.85} radius={[4, 4, 0, 0]} isAnimationActive={false} /><Bar dataKey="canjes" name="Canjes" fill={CHART_COLORS.coral} fillOpacity={.85} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard><ChartCard title="Mercados prioritarios" data={byMarket} filename="mercados-prioritarios.csv"><ResponsiveContainer width="100%" height={290}><BarChart data={byMarket} layout="vertical" {...chartProps}><CartesianGrid horizontal={false} className="chart-grid" /><XAxis type="number" {...axis} /><YAxis dataKey="mercado" type="category" width={105} {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="activaciones" name="Activaciones" fill={CHART_COLORS.sage} fillOpacity={.85} radius={[0, 4, 4, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard></div><div className="panel mt-4 overflow-auto"><table className="w-full min-w-[580px] text-left text-sm"><thead className="border-b border-border bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3">Ciudad</th><th className="px-4 py-3">Activaciones</th><th className="px-4 py-3">Canjes</th><th className="px-4 py-3">Venta</th><th className="px-4 py-3">Venta / activación</th></tr></thead><tbody>{byCity.map((c) => <tr key={c.ciudad} className="border-b border-border/60 last:border-0"><td className="px-4 py-3 font-bold">{c.ciudad}</td><td className="px-4 py-3">{c.activaciones}</td><td className="px-4 py-3">{c.canjes}</td><td className="px-4 py-3 font-mono-custom text-xs">{formatMoney(c.soles)}</td><td className="px-4 py-3 text-muted-foreground">{formatMoney(c.activaciones ? c.soles / c.activaciones : 0)}</td></tr>)}</tbody></table></div></>;
  if (active === "productos") return <><SectionIntro eyebrow="04 / Portafolio" title="Qué presentaciones están traccionando." copy="Lectura de unidades, kilos y valor por SKU. La base contiene una sola categoría: Panetones." /><div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.25fr_1fr]"><ChartCard title="Unidades por presentación" data={byProduct} filename="unidades-por-producto.csv"><ResponsiveContainer width="100%" height={310}><BarChart data={byProduct} layout="vertical" {...chartProps}><CartesianGrid horizontal={false} className="chart-grid" /><XAxis type="number" {...axis} /><YAxis dataKey="producto" type="category" width={140} {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="unidades" name="Unidades" fill={CHART_COLORS.teal} fillOpacity={.85} radius={[0, 4, 4, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard><ChartCard title="Mix de kilos" data={byProduct} filename="mix-kilos.csv"><ResponsiveContainer width="100%" height={310}><PieChart><Pie data={byProduct} dataKey="kilos" nameKey="producto" cx="50%" cy="44%" outerRadius={90} innerRadius={55} paddingAngle={2} cornerRadius={2} stroke="none" isAnimationActive={false}>{byProduct.map((p, i) => <Cell key={p.producto} fill={CHART_COLOR_LIST[i % CHART_COLOR_LIST.length]} />)}</Pie><Tooltip content={<ChartTooltip />} /></PieChart></ResponsiveContainer><div className="space-y-1">{byProduct.map((p, i) => <div key={p.producto} className="flex items-center justify-between text-[11px]"><span className="flex min-w-0 items-center gap-2"><i className="h-2 w-2 shrink-0 rounded-full" style={{ background: CHART_COLOR_LIST[i % CHART_COLOR_LIST.length] }} /><span className="truncate">{p.producto}</span></span><span className="font-mono-custom text-muted-foreground">{p.kilos.toLocaleString("es-PE", { maximumFractionDigits: 1 })} kg</span></div>)}</div></ChartCard></div><div className="panel mt-4 overflow-auto"><table className="w-full min-w-[600px] text-left text-sm"><thead className="border-b border-border bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3">Producto / SKU</th><th className="px-4 py-3">Unidades</th><th className="px-4 py-3">Kilos</th><th className="px-4 py-3">Venta</th></tr></thead><tbody>{byProduct.map((p) => <tr key={p.producto} className="border-b border-border/60 last:border-0"><td className="px-4 py-3 font-bold">{p.producto}</td><td className="px-4 py-3">{p.unidades}</td><td className="px-4 py-3">{p.kilos.toLocaleString("es-PE", { maximumFractionDigits: 2 })}</td><td className="px-4 py-3 font-mono-custom text-xs">{formatMoney(p.soles)}</td></tr>)}</tbody></table></div></>;
  if (active === "productividad") return <><SectionIntro eyebrow="05 / Fuerza de campo" title="Productividad sin exponer identidades." copy="El equipo aparece anonimizado; el objetivo es entender carga y capacidad, no vigilar personas." /><div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3"><Kpi label="Equipo activo" value={byAgent.length.toString()} note="Embajadores con registros" accent={CHART_COLORS.teal} icon={Users} /><Kpi label="Promedio por equipo" value={byAgent.length ? (rows.length / byAgent.length).toFixed(1) : "0"} note="Registros por equipo" accent={CHART_COLORS.ochre} icon={Activity} /><Kpi label="Canjes / registro" value={rows.length ? (metrics.exchanges / rows.length).toFixed(1) : "0"} note="Intensidad de canje" accent={CHART_COLORS.coral} icon={Package} /></div><ChartCard title="Registros por equipo anonimizado" data={byAgent} filename="productividad-equipo.csv"><ResponsiveContainer width="100%" height={340}><BarChart data={byAgent} {...chartProps}><CartesianGrid vertical={false} className="chart-grid" /><XAxis dataKey="equipo" {...axis} /><YAxis {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="registros" name="Registros" fill={CHART_COLORS.teal} fillOpacity={.85} radius={[4, 4, 0, 0]} isAnimationActive={false} /><Bar dataKey="canjes" name="Canjes" fill={CHART_COLORS.ochre} fillOpacity={.85} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard></>;
  return <><SectionIntro eyebrow="06 / Control de ejecución" title="Calidad que sostiene la lectura." copy="La base es accionable cuando cada intervención cuenta con comprobante y evidencia de premiación." /><div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3"><Kpi label="Registros completos" value={pct(quality.rate)} note={`${quality.complete} con evidencia completa`} accent={CHART_COLORS.sage} icon={ShieldCheck} /><Kpi label="Fotos de evidencia" value={pct(quality.photoRate)} note={`${quality.photos} con ambas fotos`} accent={CHART_COLORS.teal} icon={ClipboardCheck} /><Kpi label="Revisión pendiente" value={quality.missing.toString()} note="Registros con algún faltante" accent={quality.missing ? CHART_COLORS.coral : CHART_COLORS.sage} icon={Bell} /></div><div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.5fr]"><ChartCard title="Integridad de registros" data={[{ estado: "Completo", registros: quality.complete }, { estado: "Revisar", registros: quality.missing }]} filename="integridad-registros.csv"><ResponsiveContainer width="100%" height={250}><PieChart><Pie data={[{ estado: "Completo", registros: quality.complete }, { estado: "Revisar", registros: quality.missing }]} dataKey="registros" nameKey="estado" cx="50%" cy="47%" outerRadius={84} innerRadius={56} paddingAngle={3} cornerRadius={2} stroke="none" isAnimationActive={false}><Cell fill={CHART_COLORS.sage} /><Cell fill={CHART_COLORS.coral} /></Pie><Tooltip content={<ChartTooltip />} /></PieChart></ResponsiveContainer><div className="flex justify-center gap-5 text-[10px] text-muted-foreground"><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#53836D]" />Completo {quality.complete}</span><span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#C95B48]" />Revisar {quality.missing}</span></div></ChartCard><ChartCard title="Chequeos de evidencia" data={[{ chequeo: "Comprobante", cobertura: rows.length ? rows.filter((r) => r.receiptPhoto).length : 0 }, { chequeo: "Premiación", cobertura: rows.length ? rows.filter((r) => r.prizePhoto).length : 0 }, { chequeo: "Boleta", cobertura: rows.length ? rows.filter((r) => r.receipt).length : 0 }]} filename="chequeos-evidencia.csv"><ResponsiveContainer width="100%" height={250}><BarChart data={[{ chequeo: "Comprobante", cobertura: rows.length ? rows.filter((r) => r.receiptPhoto).length : 0 }, { chequeo: "Premiación", cobertura: rows.length ? rows.filter((r) => r.prizePhoto).length : 0 }, { chequeo: "Boleta", cobertura: rows.length ? rows.filter((r) => r.receipt).length : 0 }]} {...chartProps}><CartesianGrid vertical={false} className="chart-grid" /><XAxis dataKey="chequeo" {...axis} /><YAxis domain={[0, "auto"]} {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="cobertura" name="Registros" fill={CHART_COLORS.slate} fillOpacity={.85} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard></div></>;
}

function ProductivitySection({ rows, metrics, byCity, byMarket, byAgent }: { rows: Row[]; metrics: SectionProps["metrics"]; byCity: SectionProps["byCity"]; byMarket: SectionProps["byMarket"]; byAgent: SectionProps["byAgent"] }) {
  const axis = { tick: { fontSize: 10, fill: "hsl(var(--muted-foreground))" }, stroke: "hsl(var(--border))" };
  const chartProps = { margin: { top: 8, right: 36, left: 2, bottom: 0 } };
  return <><SectionIntro eyebrow="05 / Fuerza de campo" title="Productividad en el campo." copy="Compara activaciones y canjes por ciudad, mercado y embajador usando los nombres originales de la base." />
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi label="Ciudades activas" value={metrics.cities.toString()} note={`${rows.length} registros`} accent={CHART_COLORS.teal} icon={MapPinned} />
      <Kpi label="Mercados activos" value={metrics.markets.toString()} note="Cobertura del periodo" accent={CHART_COLORS.ochre} icon={Target} />
      <Kpi label="Embajadores" value={byAgent.length.toString()} note="Con actividad registrada" accent={CHART_COLORS.coral} icon={Users} />
      <Kpi label="Promedio por embajador" value={byAgent.length ? (rows.length / byAgent.length).toFixed(1) : "0"} note="Registros por persona" accent={CHART_COLORS.sage} icon={Activity} />
    </div>
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <ChartCard title="Productividad por ciudad" eyebrow="Activaciones y canjes" data={byCity} filename="productividad-por-ciudad.csv"><ResponsiveContainer width="100%" height={330}><BarChart data={byCity} layout="vertical" {...chartProps}><CartesianGrid horizontal={false} className="chart-grid" /><XAxis type="number" {...axis} /><YAxis dataKey="ciudad" type="category" width={86} {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="activaciones" name="Activaciones" fill={CHART_COLORS.teal} fillOpacity={.9} radius={[0, 4, 4, 0]} isAnimationActive={false} /><Bar dataKey="canjes" name="Canjes" fill={CHART_COLORS.ochre} fillOpacity={.9} radius={[0, 4, 4, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard>
      <ChartCard title="Productividad por mercado" eyebrow="Top 10 por actividad" data={byMarket} filename="productividad-por-mercado.csv"><ResponsiveContainer width="100%" height={330}><BarChart data={byMarket} layout="vertical" {...chartProps}><CartesianGrid horizontal={false} className="chart-grid" /><XAxis type="number" {...axis} /><YAxis dataKey="mercado" type="category" width={118} {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="activaciones" name="Activaciones" fill={CHART_COLORS.sage} fillOpacity={.9} radius={[0, 4, 4, 0]} isAnimationActive={false} /><Bar dataKey="canjes" name="Canjes" fill={CHART_COLORS.coral} fillOpacity={.88} radius={[0, 4, 4, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard>
    </div>
    <ChartCard title="Productividad por embajador" eyebrow="Nombres originales de la base" data={byAgent} filename="productividad-por-embajador.csv" className="mt-4"><ResponsiveContainer width="100%" height={Math.max(340, byAgent.length * 46)}><BarChart data={byAgent} layout="vertical" {...chartProps}><CartesianGrid horizontal={false} className="chart-grid" /><XAxis type="number" {...axis} /><YAxis dataKey="equipo" type="category" width={190} {...axis} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="registros" name="Registros" fill={CHART_COLORS.teal} fillOpacity={.9} radius={[0, 4, 4, 0]} isAnimationActive={false} /><Bar dataKey="canjes" name="Canjes" fill={CHART_COLORS.ochre} fillOpacity={.9} radius={[0, 4, 4, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard>
  </>;
}

function QualitySection({ rows }: { rows: Row[] }) {
  const audit = useMemo(() => {
    const formCounts = new Map<string, number>();
    const receiptCounts = new Map<string, number>();
    rows.forEach((row) => {
      if (row.id) formCounts.set(row.id, (formCounts.get(row.id) || 0) + 1);
      if (row.receipt) receiptCounts.set(row.receipt, (receiptCounts.get(row.receipt) || 0) + 1);
    });
    const duplicateForms = rows.filter((row) => (formCounts.get(row.id) || 0) > 1);
    const duplicateReceipts = rows.filter((row) => row.receipt && (receiptCounts.get(row.receipt) || 0) > 1);
    const future = rows.filter((row) => row.date && row.date > new Date().toISOString().slice(0, 10));
    const missingCommerce = rows.filter((row) => row.commerce === "Sin tipo");
    const missingStartPhoto = rows.filter((row) => !row.startPhoto);
    const missingEvidence = rows.filter((row) => !row.receiptPhoto || !row.prizePhoto);
    const inconsistentAmounts = rows.filter((row) => row.units > 0 && row.unitPrice > 0 && Math.abs(row.amount - row.units * row.unitPrice) > 1);
    const dateMismatch = rows.filter((row) => row.date && row.dateTime && row.date !== row.dateTime);
    const otherActions = rows.filter((row) => row.action === "Otros");
    const total = rows.length || 1;
    const integrity = 1 - (missingCommerce.length / total);
    const evidence = ((rows.length - missingStartPhoto.length) + (rows.length - missingEvidence.length * 0.5)) / (total * 2);
    const duplicateRate = 1 - new Set([...duplicateForms, ...duplicateReceipts]).size / total;
    const calculation = 1 - inconsistentAmounts.length / total;
    const dateConsistency = 1 - (future.length + dateMismatch.length) / (total * 2);
    const index = Math.max(0, Math.min(100, (integrity * 25 + evidence * 25 + duplicateRate * 20 + calculation * 20 + dateConsistency * 10) * 100));
    return { duplicateForms, duplicateReceipts, future, missingCommerce, missingStartPhoto, missingEvidence, inconsistentAmounts, dateMismatch, otherActions, index };
  }, [rows]);

  const checks = [
    { label: "Foto de inicio", value: rows.length - audit.missingStartPhoto.length },
    { label: "Comprobante", value: rows.filter((row) => row.receiptPhoto).length },
    { label: "Premiación", value: rows.filter((row) => row.prizePhoto).length },
    { label: "Tipo comercio", value: rows.length - audit.missingCommerce.length },
    { label: "Boleta", value: rows.filter((row) => row.receipt).length },
    { label: "DNI registrado", value: rows.filter((row) => row.dni).length },
  ];
  const observed = [...new Set([...audit.duplicateForms, ...audit.duplicateReceipts, ...audit.future, ...audit.missingCommerce, ...audit.missingStartPhoto, ...audit.missingEvidence, ...audit.inconsistentAmounts, ...audit.dateMismatch, ...audit.otherActions])].slice(0, 12);
  const indexColor = audit.index >= 85 ? CHART_COLORS.sage : audit.index >= 65 ? CHART_COLORS.ochre : CHART_COLORS.coral;

  return <><SectionIntro eyebrow="06 / Control de ejecución" title="Calidad que sostiene la lectura." copy="Indicadores transparentes de integridad, evidencia y consistencia sobre la base filtrada." />
    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <Kpi label="Índice de calidad" value={audit.index.toFixed(0)} note="Escala de 0 a 100" accent={indexColor} icon={ShieldCheck} />
      <Kpi label="Registros observados" value={observed.length.toString()} note="En la selección actual" accent={observed.length ? CHART_COLORS.coral : CHART_COLORS.sage} icon={Bell} />
      <Kpi label="Duplicados" value={new Set([...audit.duplicateForms, ...audit.duplicateReceipts]).size.toString()} note="Formulario o boleta repetidos" accent={CHART_COLORS.ochre} icon={ClipboardCheck} />
      <Kpi label="Datos futuros" value={audit.future.length.toString()} note="Según la fecha actual" accent={audit.future.length ? CHART_COLORS.coral : CHART_COLORS.sage} icon={Activity} />
    </div>
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.25fr_1fr]">
      <ChartCard title="Cobertura de campos críticos" data={checks} filename="cobertura-campos-criticos.csv"><ResponsiveContainer width="100%" height={280}><BarChart data={checks} {...{ margin: { top: 8, right: 8, left: -18, bottom: 0 } }}><CartesianGrid vertical={false} className="chart-grid" /><XAxis dataKey="label" angle={-22} textAnchor="end" height={74} tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} /><YAxis tick={{ fontSize: 10, fill: "hsl(var(--muted-foreground))" }} /><Tooltip content={<ChartTooltip />} /><Bar dataKey="value" name="Registros" fill={CHART_COLORS.teal} fillOpacity={.85} radius={[4, 4, 0, 0]} isAnimationActive={false} /></BarChart></ResponsiveContainer></ChartCard>
      <div className="panel p-5"><p className="font-mono-custom text-[9px] uppercase tracking-[.18em] text-primary">Fórmula del índice</p><h3 className="mt-1 text-sm font-bold">Calidad de información</h3><p className="mt-2 text-xs leading-5 text-muted-foreground">25% integridad de campos + 25% evidencia fotográfica + 20% ausencia de duplicados + 20% consistencia de cálculos + 10% consistencia de fechas.</p><div className="mt-4 space-y-2 text-xs"><p><b>{audit.missingCommerce.length}</b> sin tipo de comercio</p><p><b>{audit.missingStartPhoto.length}</b> sin foto de inicio</p><p><b>{audit.missingEvidence.length}</b> sin evidencia de canje completa</p><p><b>{audit.inconsistentAmounts.length}</b> con monto distinto de Und × Pre-Uni</p><p><b>{audit.dateMismatch.length}</b> con fecha distinta de Fecha y Hora</p><p><b>{audit.otherActions.length}</b> con tipo de acción fuera de catálogo</p></div></div>
    </div>
    <div className="panel mt-4 overflow-auto"><div className="border-b border-border/70 px-4 py-3"><p className="text-sm font-bold">Registros observados</p><p className="mt-0.5 text-xs text-muted-foreground">Revisa los identificadores para corregir la fuente, sin exponer nombres ni DNI.</p></div><table className="w-full min-w-[720px] text-left text-sm"><thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3">Formulario</th><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Ciudad</th><th className="px-4 py-3">Observación</th></tr></thead><tbody>{observed.length ? observed.map((row) => <tr key={`${row.id}-${row.receipt}`} className="border-t border-border/60"><td className="px-4 py-3 font-mono-custom text-xs text-primary">{row.id}</td><td className="px-4 py-3 text-xs">{safeDate(row.date)}</td><td className="px-4 py-3">{row.city}</td><td className="px-4 py-3 text-xs text-muted-foreground">{[(audit.missingStartPhoto.includes(row) && "Sin foto de inicio"), (audit.missingEvidence.includes(row) && "Evidencia incompleta"), (audit.missingCommerce.includes(row) && "Sin tipo de comercio"), (audit.future.includes(row) && "Fecha futura"), (audit.inconsistentAmounts.includes(row) && "Monto inconsistente"), (audit.dateMismatch.includes(row) && "Fecha no coincide"), (audit.otherActions.includes(row) && "Acción fuera de catálogo"), (audit.duplicateForms.includes(row) && "Formulario duplicado"), (audit.duplicateReceipts.includes(row) && "Boleta duplicada")].filter(Boolean).join(" · ")}</td></tr>) : <tr><td colSpan={4} className="h-28 text-center text-sm text-muted-foreground">No hay observaciones con los filtros actuales.</td></tr>}</tbody></table></div>
  </>;
}

function SectionIntro({ eyebrow, title, copy }: { eyebrow: string; title: string; copy: string }) {
  return <div className="mb-5"><p className="mb-1 font-mono-custom text-[10px] uppercase tracking-[.18em] text-primary">{eyebrow}</p><h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2><p className="mt-1 max-w-2xl text-sm text-muted-foreground">{copy}</p></div>;
}

function DetailSection({ rows, onExport }: { rows: Row[]; onExport: () => void }) {
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const shown = rows.slice(page * pageSize, page * pageSize + pageSize);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  return <><SectionIntro eyebrow="07 / Auditoría" title="Detalle de registros." copy="Vista operativa con la información original. Exporta todos los campos cargados sin enmascaramiento." /><div className="panel overflow-hidden"><div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3"><div><p className="text-sm font-bold">Registros filtrados</p><p className="mt-0.5 text-xs text-muted-foreground">{rows.length} filas · datos originales visibles</p></div><button onClick={onExport} className="flex items-center gap-1.5 rounded-lg bg-muted px-3 py-2 text-xs font-bold hover:bg-primary hover:text-primary-foreground"><Download className="h-3.5 w-3.5" />Exportar CSV completo</button></div><div className="scrollbar-thin overflow-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3">Formulario</th><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Ciudad</th><th className="px-4 py-3">Mercado</th><th className="px-4 py-3">Acción</th><th className="px-4 py-3">Producto</th><th className="px-4 py-3">Venta</th><th className="px-4 py-3">Cliente</th><th className="px-4 py-3">Evidencia</th></tr></thead><tbody>{shown.length ? shown.map((r) => <tr key={r.id} className="border-t border-border/60 hover:bg-muted/40"><td className="px-4 py-3 font-mono-custom text-xs text-primary">{r.id}</td><td className="whitespace-nowrap px-4 py-3 text-xs">{safeDate(r.date)}</td><td className="px-4 py-3 font-medium">{r.city}</td><td className="max-w-[150px] truncate px-4 py-3 text-xs">{r.market}</td><td className="px-4 py-3 text-xs">{r.action}</td><td className="max-w-[190px] truncate px-4 py-3 text-xs">{r.product}</td><td className="px-4 py-3 font-mono-custom text-xs">{formatMoney(r.amount)}</td><td className="px-4 py-3">{r.client || "Sin nombre"}</td><td className="px-4 py-3 text-xs">{r.receiptPhoto && r.prizePhoto ? <span className="rounded-full bg-[hsl(var(--chart-4)/.12)] px-2 py-1 text-[10px] font-bold text-[hsl(var(--chart-4))]">Completa</span> : <span className="rounded-full bg-[hsl(var(--chart-2)/.16)] px-2 py-1 text-[10px] font-bold text-[hsl(var(--chart-2))]">Revisar</span>}</td></tr>) : <tr><td colSpan={9} className="h-48 text-center text-sm text-muted-foreground">No hay registros que coincidan con los filtros.</td></tr>}</tbody></table></div><div className="flex items-center justify-between border-t border-border/70 px-4 py-3 text-xs text-muted-foreground"><span>{rows.length ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, rows.length)} de ${rows.length}` : "0 registros"}</span><div className="flex items-center gap-2"><button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40" aria-label="Página anterior"><ChevronLeft className="h-3.5 w-3.5" /></button><span className="font-mono-custom">{page + 1} / {pages}</span><button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40" aria-label="Página siguiente"><ChevronRight className="h-3.5 w-3.5" /></button></div></div></div></>;
}

function DetailSectionFull({ rows, onExport }: { rows: Row[]; onExport: () => void }) {
  const [page, setPage] = useState(0);
  const pageSize = 10;
  useEffect(() => setPage(0), [rows]);
  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const shown = rows.slice(page * pageSize, page * pageSize + pageSize);

  return <><SectionIntro eyebrow="07 / Auditoría" title="Detalle de registros." copy="Vista operativa con la información original de cada activación. Los nombres, documentos y responsables se muestran tal como fueron cargados." />
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-3">
        <div><p className="text-sm font-bold">Registros filtrados</p><p className="mt-0.5 text-xs text-muted-foreground">{rows.length} filas · datos originales visibles</p></div>
        <button onClick={onExport} className="flex items-center gap-1.5 rounded-lg bg-muted px-3 py-2 text-xs font-bold hover:bg-primary hover:text-primary-foreground"><Download className="h-3.5 w-3.5" />Exportar CSV completo</button>
      </div>
      <div className="scrollbar-thin overflow-auto">
        <table className="w-full min-w-[1700px] text-left text-sm">
          <thead className="bg-muted/50 text-[10px] uppercase tracking-wider text-muted-foreground"><tr><th className="px-4 py-3">Formulario</th><th className="px-4 py-3">Fecha</th><th className="px-4 py-3">Cliente</th><th className="px-4 py-3">DNI / CE</th><th className="px-4 py-3">Ciudad</th><th className="px-4 py-3">Mercado</th><th className="px-4 py-3">Punto de venta</th><th className="px-4 py-3">Acción</th><th className="px-4 py-3">Producto</th><th className="px-4 py-3">Unid.</th><th className="px-4 py-3">Canjes</th><th className="px-4 py-3">Venta</th><th className="px-4 py-3">Embajador</th><th className="px-4 py-3">Evidencia</th></tr></thead>
          <tbody>{shown.length ? shown.map((r) => <tr key={`${r.id}-${r.receipt}`} className="border-t border-border/60 hover:bg-muted/40">
            <td className="px-4 py-3 font-mono-custom text-xs text-primary">{r.id}</td><td className="whitespace-nowrap px-4 py-3 text-xs">{safeDate(r.date)}</td><td className="max-w-[220px] px-4 py-3 font-medium">{r.client || "Sin nombre"}</td><td className="px-4 py-3 font-mono-custom text-xs">{r.dni || "Sin DNI"}</td><td className="px-4 py-3">{r.city}</td><td className="max-w-[150px] truncate px-4 py-3 text-xs">{r.market}</td><td className="max-w-[220px] truncate px-4 py-3 text-xs">{r.point}</td><td className="px-4 py-3 text-xs">{r.action}</td><td className="max-w-[220px] truncate px-4 py-3 text-xs">{r.product}</td><td className="px-4 py-3 font-mono-custom text-xs">{r.units}</td><td className="px-4 py-3 font-mono-custom text-xs">{r.exchanges}</td><td className="px-4 py-3 font-mono-custom text-xs">{formatMoney(r.amount)}</td><td className="max-w-[220px] px-4 py-3 text-xs">{r.ambassador || "Sin asignar"}</td><td className="px-4 py-3 text-xs">{r.receiptPhoto && r.prizePhoto ? <span className="rounded-full bg-[hsl(var(--chart-4)/.12)] px-2 py-1 text-[10px] font-bold text-[hsl(var(--chart-4))]">Completa</span> : <span className="rounded-full bg-[hsl(var(--chart-2)/.16)] px-2 py-1 text-[10px] font-bold text-[hsl(var(--chart-2))]">Revisar</span>}</td>
          </tr>) : <tr><td colSpan={14} className="h-48 text-center text-sm text-muted-foreground">No hay registros que coincidan con los filtros.</td></tr>}</tbody>
        </table>
      </div>
      <div className="flex items-center justify-between border-t border-border/70 px-4 py-3 text-xs text-muted-foreground"><span>{rows.length ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, rows.length)} de ${rows.length}` : "0 registros"}</span><div className="flex items-center gap-2"><button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40" aria-label="Página anterior"><ChevronLeft className="h-3.5 w-3.5" /></button><span className="font-mono-custom">{page + 1} / {pages}</span><button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} className="rounded-md border border-border p-1.5 hover:bg-muted disabled:opacity-40" aria-label="Página siguiente"><ChevronRight className="h-3.5 w-3.5" /></button></div></div>
    </div>
  </>;
}

function App() {
  return <QueryClientProvider client={queryClient}><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}><Switch><Route path="/" component={Dashboard} /><Route component={NotFound} /></Switch></WouterRouter><Toaster /></QueryClientProvider>;
}

export default App;
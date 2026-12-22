import { Fragment, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from 'react';
import * as XLSX from 'xlsx';
import ExcelJS from 'exceljs';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { BarChart3, CalendarDays, ChevronDown, CircleAlert, FileSpreadsheet, FileText, Filter, LayoutDashboard, LockKeyhole, LogOut, Menu, PackageCheck, RefreshCw, Search, SlidersHorizontal, Tags, TrendingUp, Upload, Users, X } from 'lucide-react';
import { applyProductBrandCatalog, contactsPerPaneton, TASTING_CONTACTS_FORMULA, tastingContactsForRow, tastingStockUsed, parseWorkbook, deriveBrandManagement, deriveCascadingFilterOptions, deriveDashboard, deriveMechanicSalesByLocation, deriveMechanicsByCity, deriveStockSnapshots, emptyFilters, filterMarketTastingRows, filterPromoterRoster, filterRows, hasLimaCategoryFilter, isLimaCategoryLabel, isPartialStockScope, scopeWarehouseStockRows, filterWarehouseStockRows, formatMoney, formatNumber, getMechanicName, isExcludedPromoterRow, setCascadingFilter, cityDisplayName, regionDisplayName, warehouseDisplayName, weekStart, type CommercialSummary, type FilterState, type KardexRow, type MarketDetailSummary, type MarketTastingRow, type MechanicsSummary, type ProductBrandCatalogEntry, type PromoterRosterEntry, type PromotoriaData, type SalesRow, type TrendChartPoint, type TrendPhoto, type TrendTableRow } from '@/lib/sales';
import { categoryBreakdown, categoryColor, categoryName, orderCategories, UNATTRIBUTED_CATEGORY, type CategoryPoint } from '@/lib/category-breakdown';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Link, Route, Switch, useLocation, Router as WouterRouter } from 'wouter';
import belowTradeLogo from '@assets/image_1789345811585.png';
import { WarehouseCardex } from '@/components/warehouse-cardex';
import { CanjeStockMatrix } from '@/components/canje-stock-matrix';
import BrandManagementView from '@/components/brand-management-view';

const queryClient = new QueryClient();
const basePath = import.meta.env.BASE_URL.replace(/\/$/, '');
const analystApi = (path: string) => `${import.meta.env.BASE_URL}api/analyst/${path}`;
const dashboardDataApi = `${import.meta.env.BASE_URL}api/dashboard/data`;
const dashboardEventsApi = `${import.meta.env.BASE_URL}api/dashboard/events`;

type ExportRow = Record<string, unknown>;

function downloadElementExcel(rows: ExportRow[], fileName: string, sheetName = 'Datos') {
  const worksheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Estado: 'Sin datos para los filtros activos' }]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, `${fileName}.xlsx`, { compression: true });
}

function resolvePhotoUrl(url: string) {
  const path = url.startsWith('/api/dashboard/photo/')
    ? `${import.meta.env.BASE_URL.replace(/\/$/, '')}${url}`
    : url;
  return new URL(path, window.location.origin).href;
}

async function imageToBase64(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error('No se pudo cargar el logo para el Excel.');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return `data:image/png;base64,${btoa(binary)}`;
}

async function downloadTrendComparisonExcel(rows: TrendTableRow[]) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Below Trade';
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.title = 'Reporte Comparativo semanal de canjes';
  workbook.subject = 'Comparativo semanal de canjes';

  const worksheet = workbook.addWorksheet('Comparativo semanal', {
    views: [{ state: 'frozen', ySplit: 5 }],
    properties: { defaultRowHeight: 20 },
  });
  worksheet.columns = [
    { key: 'fecha', width: 14 },
    { key: 'semana', width: 19 },
    { key: 'fotoBoleta', width: 54 },
    { key: 'fotoCanje', width: 54 },
    { key: 'region', width: 16 },
    { key: 'ciudad', width: 16 },
    { key: 'mercado', width: 20 },
    { key: 'cliente', width: 28 },
    { key: 'comentario', width: 50 },
    { key: 'promotor', width: 24 },
    { key: 'almacen', width: 24 },
  ];

  worksheet.mergeCells('A1:C2');
  worksheet.mergeCells('D1:K2');
  worksheet.mergeCells('A3:K3');
  worksheet.mergeCells('A4:K4');
  worksheet.getRow(1).height = 25;
  worksheet.getRow(2).height = 25;
  worksheet.getRow(3).height = 20;
  worksheet.getRow(4).height = 10;
  worksheet.getCell('D1').value = 'Reporte Comparativo semanal de canjes';
  worksheet.getCell('D1').font = { name: 'Arial', size: 18, bold: true, color: { argb: 'FFFFFFFF' } };
  worksheet.getCell('D1').alignment = { vertical: 'middle', horizontal: 'left' };
  worksheet.getCell('D1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF183C4E' } };
  worksheet.getCell('A3').value = 'Una fila por venta con fecha, fotos, mercado, cliente y promotor';
  worksheet.getCell('A3').font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF64748B' } };
  worksheet.getCell('A3').alignment = { vertical: 'middle' };
  worksheet.getCell('A4').value = `Generado: ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`;
  worksheet.getCell('A4').font = { name: 'Arial', size: 9, color: { argb: 'FF64748B' } };

  const logoBase64 = await imageToBase64(belowTradeLogo);
  const logoId = workbook.addImage({ base64: logoBase64, extension: 'png' });
  worksheet.addImage(logoId, { tl: { col: 0.12, row: 0.12 }, ext: { width: 170, height: 48 } });

  const headerRow = worksheet.getRow(5);
  headerRow.values = ['Fecha', 'Semana', 'URL foto boleta', 'URL foto canje', 'Región', 'Ciudad', 'Mercado', 'Cliente', 'Comentario de\nventa', 'Promotor', 'Almacén'];
  headerRow.height = 30;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF183C4E' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = { bottom: { style: 'medium', color: { argb: 'FF42B9AB' } } };
  });

  rows.forEach((item, index) => {
    const photoByLabel = (label: TrendPhoto['label']) => item.fotos.find((photo) => photo.label === label)?.url;
    const boletaUrl = photoByLabel('Boleta');
    const canjeUrl = photoByLabel('Canje');
    const row = worksheet.addRow({
      fecha: item.fecha,
      semana: item.semana,
      fotoBoleta: boletaUrl ? { text: resolvePhotoUrl(boletaUrl), hyperlink: resolvePhotoUrl(boletaUrl) } : 'Sin foto',
      fotoCanje: canjeUrl ? { text: resolvePhotoUrl(canjeUrl), hyperlink: resolvePhotoUrl(canjeUrl) } : 'Sin foto',
      region: item.region,
      ciudad: item.ciudad,
      mercado: item.mercado,
      cliente: item.cliente,
      comentario: item.comentario,
      promotor: item.promotor,
      almacen: item.detalleVenta.almacen || 'Sin almacén',
    });
    row.height = Math.min(90, Math.max(30, Math.ceil(item.comentario.length / 50) * 15));
    row.eachCell((cell, columnNumber) => {
      cell.font = { name: 'Arial', size: 9, color: { argb: 'FF233142' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      if (index % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4FAF9' } };
    });
    [3, 4].forEach((columnNumber) => {
      const cell = row.getCell(columnNumber);
      if (cell.hyperlink) cell.font = { name: 'Arial', size: 9, underline: true, color: { argb: 'FF147D78' } };
    });
    row.getCell(7).font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FF147D78' } };
  });

  const completeRows = salesExportRows(rows.map((item) => item.detalleVenta));
  if (completeRows.length) {
    const detailsWorksheet = workbook.addWorksheet('Detalle completo', { views: [{ state: 'frozen', ySplit: 1 }] });
    const detailHeaders = Object.keys(completeRows[0]);
    detailsWorksheet.columns = detailHeaders.map((header) => ({
      header,
      key: header,
      width: /foto|url/i.test(header) ? 42 : /comentario|detalle stock/i.test(header) ? 38 : /producto|unidades por marca|mecánica/i.test(header) ? 26 : 19,
    }));
    detailsWorksheet.getRow(1).height = 34;
    detailsWorksheet.getRow(1).eachCell((cell) => {
      cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF183C4E' } };
      cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    });
    completeRows.forEach((record, index) => {
      const row = detailsWorksheet.addRow(record);
      row.height = 32;
      row.eachCell((cell) => {
        cell.font = { name: 'Arial', size: 9, color: { argb: 'FF233142' } };
        cell.alignment = { vertical: 'middle', wrapText: true };
        if (index % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4FAF9' } };
      });
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = 'comparativo-semanal-canjes.xlsx';
  anchor.click();
  URL.revokeObjectURL(downloadUrl);
}

async function downloadSalesExcel(rows: SalesRow[]) {
  const rawRows = salesExportRows(rows);
  const exportRows = rawRows.map((item) => {
    const row = { ...item };
    (['URL foto boleta', 'URL foto canje'] as const).forEach((key) => {
      const value = typeof row[key] === 'string' ? row[key] as string : '';
      if (value) {
        const url = resolvePhotoUrl(value);
        row[key] = { text: url, hyperlink: url };
      }
    });
    return row;
  });
  const keys = Object.keys(exportRows[0] ?? { Estado: 'Sin datos para los filtros activos' });
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Below Trade';
  workbook.created = new Date();
  workbook.modified = new Date();
  workbook.title = 'Reporte completo de ventas';
  workbook.subject = 'Ventas, canjes y degustación';

  const worksheet = workbook.addWorksheet('Ventas', {
    views: [{ state: 'frozen', ySplit: 5 }],
    properties: { defaultRowHeight: 20 },
  });
  worksheet.columns = keys.map((key) => ({
    key,
    width: key.startsWith('URL foto') ? 54 : key.length > 24 ? 28 : Math.max(14, Math.min(24, key.length + 3)),
  }));
  const lastColumn = keys.length;
  worksheet.mergeCells(1, 1, 2, 3);
  worksheet.mergeCells(1, 4, 2, lastColumn);
  worksheet.mergeCells(3, 1, 3, lastColumn);
  worksheet.mergeCells(4, 1, 4, lastColumn);
  worksheet.getRow(1).height = 25;
  worksheet.getRow(2).height = 25;
  worksheet.getRow(3).height = 20;
  worksheet.getRow(4).height = 10;
  worksheet.getCell('D1').value = 'Reporte completo de ventas';
  worksheet.getCell('D1').font = { name: 'Arial', size: 18, bold: true, color: { argb: 'FFFFFFFF' } };
  worksheet.getCell('D1').alignment = { vertical: 'middle', horizontal: 'left' };
  worksheet.getCell('D1').fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF183C4E' } };
  worksheet.getCell('A3').value = 'Ventas, unidades, canjes, degustación, promotoría y enlaces de evidencia fotográfica';
  worksheet.getCell('A3').font = { name: 'Arial', size: 10, italic: true, color: { argb: 'FF64748B' } };
  worksheet.getCell('A3').alignment = { vertical: 'middle' };
  worksheet.getCell('A4').value = `Generado: ${new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date())}`;
  worksheet.getCell('A4').font = { name: 'Arial', size: 9, color: { argb: 'FF64748B' } };

  const logoBase64 = await imageToBase64(belowTradeLogo);
  const logoId = workbook.addImage({ base64: logoBase64, extension: 'png' });
  worksheet.addImage(logoId, { tl: { col: 0.12, row: 0.12 }, ext: { width: 170, height: 48 } });

  const headerRow = worksheet.getRow(5);
  headerRow.values = keys;
  headerRow.height = 36;
  headerRow.eachCell((cell) => {
    cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF183C4E' } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = { bottom: { style: 'medium', color: { argb: 'FF42B9AB' } } };
  });

  exportRows.forEach((item, index) => {
    const row = worksheet.addRow(item);
    row.height = 30;
    row.eachCell((cell, columnNumber) => {
      cell.font = { name: 'Arial', size: 9, color: { argb: 'FF233142' } };
      cell.alignment = { vertical: 'middle', horizontal: typeof cell.value === 'number' ? 'right' : 'left', wrapText: true };
      cell.border = { bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } } };
      if (index % 2 === 1) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF4FAF9' } };
      if ([keys.indexOf('URL foto boleta') + 1, keys.indexOf('URL foto canje') + 1].includes(columnNumber) && cell.hyperlink) {
        cell.font = { name: 'Arial', size: 9, underline: true, color: { argb: 'FF147D78' } };
      }
    });
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const downloadUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = downloadUrl;
  anchor.download = 'ventas-completas.xlsx';
  anchor.click();
  URL.revokeObjectURL(downloadUrl);
}

function salesExportRows(rows: SalesRow[]): ExportRow[] {
  return rows.map((row) => ({
    'Código de venta': row.codigoVenta,
    Fecha: row.fecha,
    Promotor: row.promotor,
    'Rol del promotor': row.rolPromotor,
    Cliente: row.cliente,
    'Categoría del cliente': row.categoriaCliente,
    Mercado: row.mercado,
    Almacén: row.almacen || 'Sin almacén',
    'Código almacén': row.almacenId || '',
    Región: regionDisplayName(row),
    Departamento: row.departamento,
    Provincia: cityDisplayName(row),
    Distrito: row.distrito,
    Tipo: row.tipo,
    Producto: row.producto,
    'Unidades por producto': row.unidadesPorMarca,
    'Unidades por marca': Object.entries(row.brandUnits ?? {}).map(([brand, units]) => `${brand}: ${units}`).join(' · '),
    'Monto unitario (S/)': row.montoUnitario,
    Unidades: row.unidadesTotales,
    'Peso (kg)': row.peso,
    Soles: row.ingresoTotal,
    Bonificación: row.bonificacion,
    'Número de canjes': row.numeroCanjes,
    Comentario: row.comentario,
    'Stock degustación entregado': row.almacen ? '' : row.stockDegustacionEntregado,
    Contactos: tastingContactsForRow(row),
    'Stock degustación restante': row.almacen ? '' : row.stockDegustacionRestante,
    'Canjes entregados': row.almacen ? '' : row.canjesEntregados,
    'Canjes realizados': row.canjesRealizados,
    'Unidades de productos entregadas en canje': row.unidadesCanjeEntregadas ?? '',
    'Detalle de productos entregados en canje': row.detalleCanjesRealizados ?? '',
    'Unidades degustación descontadas del stock': row.stockDegustacionUtilizada ?? '',
    'Faltante de stock de canjes': row.faltanteCanjes ?? '',
    'Stock canjes restante': row.almacen ? '' : row.stockCanjesRestante,
    'Detalle stock canjes restante': row.almacen ? 'Consultar saldo central en CARDEX' : row.detalleStockCanjesRestante,
    Estado: row.estado,
    'URL foto boleta': row.fotoBoleta ?? '',
    'URL foto canje': row.fotoCanje ?? '',
  }));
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

function ElementExportActions({ targetId, fileName, rows, onExcel }: { targetId: string; fileName: string; rows: ExportRow[]; onExcel?: () => void | Promise<void> }) {
  return <div className="no-print flex shrink-0 items-center gap-1.5">
    <button type="button" onClick={() => void (onExcel ? onExcel() : downloadElementExcel(rows, fileName))} className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1.5 text-[10px] font-bold text-muted-foreground transition-colors hover:border-primary hover:text-primary" title="Descargar este elemento en Excel"><FileSpreadsheet className="h-3.5 w-3.5" /> Excel</button>
    <button type="button" onClick={() => printElementAsPdf(targetId)} className="inline-flex items-center gap-1 rounded-md border border-border bg-card px-2 py-1.5 text-[10px] font-bold text-muted-foreground transition-colors hover:border-primary hover:text-primary" title="Guardar este elemento como PDF a color"><FileText className="h-3.5 w-3.5" /> PDF</button>
  </div>;
}

type ChartTooltipProps = { active?: boolean; payload?: Array<{ name?: string; value?: number; color?: string; dataKey?: string }>; label?: string; money?: boolean; decimals?: number };
type DashboardView = 'resumen' | 'mercado' | 'marcas' | 'kardex' | 'tendencias' | 'promotoria';

function ChartTooltip({ active, payload, label, money = false, decimals = 0 }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2 shadow-xl">
      <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      {payload.filter((item) => Number(item.value ?? 0) !== 0).map((item) => (
        <p className="font-data text-xs text-foreground" key={`${item.dataKey}-${item.name}`}>
          <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
          {item.name}: {money || item.dataKey === 'ingreso' ? formatMoney(Number(item.value ?? 0)) : formatNumber(Number(item.value ?? 0), decimals)}
        </p>
      ))}
    </div>
  );
}

function CompactMetricCard({ label, value, detail, accent = 'bg-primary/10 text-primary' }: { label: string; value: string; detail?: ReactNode; accent?: string }) {
  return <article className="panel rounded-xl p-3.5 sm:p-4">
    <span className={`inline-flex rounded-lg px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] ${accent}`}>{label}</span>
    <p className="mt-2 font-display text-xl font-bold tracking-tight sm:text-[22px] leading-none">{value}</p>
    {detail && <div className="mt-1 text-[11px] text-muted-foreground">{detail}</div>}
  </article>;
}

function SectionTitle({ eyebrow, title, aside }: { eyebrow: string; title: string; aside?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="mt-1 font-display text-xl font-bold tracking-tight text-foreground">{title}</h2>
      </div>
      {aside}
    </div>
  );
}

function SheetWatermark() {
  return <div className="sheet-watermark" aria-hidden="true"><img src={`${import.meta.env.BASE_URL}logo.svg`} alt="" /></div>;
}

function SelectFilter({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <label className="group min-w-[145px] flex-1">
      <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors group-focus-within:text-primary">{label}</span>
      <span className="relative block">
        <select value={value} onChange={(event) => onChange(event.target.value)} className="h-11 w-full appearance-none rounded-xl border border-border/60 bg-background/70 px-3.5 pr-9 text-sm font-medium text-foreground shadow-sm outline-none transition-all hover:border-primary/50 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10">
          <option value="">Todos</option>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" />
      </span>
    </label>
  );
}

function MultiSelectFilter({ label, selected, options, onChange }: { label: string; selected: string[]; options: { value: string; label: string }[]; onChange: (value: string[]) => void }) {
  const allLabel = label === 'Mes' ? 'Todos los meses'
    : label === 'Ciudad' ? 'Todas las ciudades'
      : label === 'Mercado' ? 'Todos los mercados'
        : 'Todas las tiendas';
  const selectedLabel = selected.length
    ? selected.map((value) => options.find((option) => option.value === value)?.label ?? value).join(', ')
    : allLabel;
  return <details className="group relative min-w-[145px] flex-1">
    <summary aria-label={`${label}: ${selectedLabel}`} title={selectedLabel} className="flex h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-lg border border-border/60 bg-card px-3 text-xs font-medium text-foreground shadow-sm outline-none marker:hidden hover:border-primary/50 focus-visible:ring-2 focus-visible:ring-primary/20 [&::-webkit-details-marker]:hidden">
      <span className="truncate">{selectedLabel}</span><ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
    </summary>
    <div className="absolute left-0 top-full z-40 mt-1 max-h-56 w-full min-w-[190px] overflow-y-auto rounded-lg border border-border bg-card p-1.5 shadow-xl">
      {options.length ? options.map((option) => <label key={option.value} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs text-foreground hover:bg-secondary">
        <input type="checkbox" checked={selected.includes(option.value)} onChange={(event) => onChange(event.target.checked ? [...selected, option.value] : selected.filter((value) => value !== option.value))} className="h-3.5 w-3.5 accent-primary" />
        <span className="min-w-0 truncate">{option.label}</span>
      </label>) : <p className="px-2 py-2 text-xs text-muted-foreground">Sin opciones disponibles</p>}
    </div>
  </details>;
}

function EmptyFiltered({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/60 p-8 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-primary"><Search className="h-5 w-5" /></div>
      <h3 className="font-display text-[17px] font-bold">No hay unidades vendidas en esta vista</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">Prueba quitando un filtro o ampliando el rango de fechas para volver a ver señales.</p>
      <button onClick={onClear} className="mt-5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-primary-foreground transition-transform hover:-translate-y-0.5">Limpiar filtros</button>
    </div>
  );
}

function Dashboard({ isAdmin, onExit }: { isAdmin: boolean; onExit: () => void }) {
  const [rows, setRows] = useState<SalesRow[]>([]);
  const [stockRows, setStockRows] = useState<SalesRow[]>([]);
  const [productBrandCatalog, setProductBrandCatalog] = useState<ProductBrandCatalogEntry[]>([]);
  const [marketTastingRows, setMarketTastingRows] = useState<MarketTastingRow[]>([]);
  const [promoterRoster, setPromoterRoster] = useState<PromoterRosterEntry[]>([]);
  const [warehouseModel, setWarehouseModel] = useState(false);
  const [fileName, setFileName] = useState('ventas-base.xlsx');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState<FilterState>(emptyFilters);
  const [activeView, setActiveView] = useState<DashboardView>('resumen');
  const [mobileNav, setMobileNav] = useState(false);
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadVersion = useRef(0);
  const liveDatabaseEnabled = useRef(true);

  const loadBuffer = async (buffer: ArrayBuffer, name: string) => {
    setLoading(true);
    setError('');
    try {
      const parsed = parseWorkbook(buffer);
      if (!parsed.length) throw new Error('La hoja no contiene unidades vendidas después de sus encabezados.');
      setRows(applyProductBrandCatalog(parsed.filter((row) => !isExcludedPromoterRow(row)), productBrandCatalog));
      setStockRows([]);
      setMarketTastingRows([]);
      setWarehouseModel(false);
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
    const loadExcelFallback = async () => fetch(`${import.meta.env.BASE_URL}ventas-base.xlsx`)
      .then((response) => {
        if (!response.ok) throw new Error('No se encontró ventas-base.xlsx en la carpeta pública.');
        return response.arrayBuffer();
      })
      .then((buffer) => {
        const parsed = parseWorkbook(buffer);
        if (!parsed.length) throw new Error('La hoja no contiene unidades vendidas después de sus encabezados.');
        if (!cancelled && initialLoadVersion === loadVersion.current) {
          setRows(applyProductBrandCatalog(parsed.filter((row) => !isExcludedPromoterRow(row)), productBrandCatalog));
          setStockRows([]);
          setMarketTastingRows([]);
          setWarehouseModel(false);
          setFileName('ventas-base.xlsx');
          setFilters(emptyFilters);
          setActiveView('resumen');
          setLoading(false);
        }
        return parsed;
      })
      .catch((loadError) => {
        if (!cancelled && initialLoadVersion === loadVersion.current) {
          setError(loadError instanceof Error ? loadError.message : 'No se pudo cargar la base inicial.');
          setLoading(false);
        }
        return [];
      });
    const loadDatabase = async (initial = false) => {
      try {
        const response = await fetch(dashboardDataApi, { cache: 'no-store' });
        if (!response.ok) throw new Error('La base conectada no está disponible.');
        const payload = await response.json() as { rows?: SalesRow[]; stockRows?: SalesRow[]; marketTastingRows?: MarketTastingRow[]; productBrandCatalog?: ProductBrandCatalogEntry[]; promoterRoster?: PromoterRosterEntry[]; source?: string; stockModel?: string };
        if (!Array.isArray(payload.rows) || !Array.isArray(payload.stockRows) || !Array.isArray(payload.marketTastingRows) || !Array.isArray(payload.productBrandCatalog)) throw new Error('La base conectada devolvió un formato inválido.');
        if (cancelled || !liveDatabaseEnabled.current || initialLoadVersion !== loadVersion.current) return true;
        setError('');
        setProductBrandCatalog(payload.productBrandCatalog);
        setRows(applyProductBrandCatalog(payload.rows.filter((row) => !isExcludedPromoterRow(row)), payload.productBrandCatalog));
        setStockRows(applyProductBrandCatalog(payload.stockRows.filter((row) => !isExcludedPromoterRow(row)), payload.productBrandCatalog));
        setMarketTastingRows(payload.marketTastingRows);
        setPromoterRoster(Array.isArray(payload.promoterRoster) ? payload.promoterRoster : []);
        setWarehouseModel(payload.stockModel === 'warehouse');
        setFileName(payload.source || 'Below Trade Panetones');
        if (initial) {
          setFilters(emptyFilters);
          setActiveView('resumen');
          setLoading(false);
        }
        return true;
      } catch {
        return false;
      }
    };
    let streamConnected = false;
    let reconnectTimer: number | undefined;
    let eventSource: EventSource | undefined;
    const connectEventStream = () => {
      if (cancelled || !liveDatabaseEnabled.current) return;
      eventSource = new EventSource(dashboardEventsApi);
      eventSource.onopen = () => {
        streamConnected = true;
      };
      eventSource.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as { rows?: SalesRow[]; stockRows?: SalesRow[]; marketTastingRows?: MarketTastingRow[]; productBrandCatalog?: ProductBrandCatalogEntry[]; promoterRoster?: PromoterRosterEntry[]; source?: string; stockModel?: string };
          if (!Array.isArray(payload.rows) || !Array.isArray(payload.stockRows) || !Array.isArray(payload.marketTastingRows) || !Array.isArray(payload.productBrandCatalog) || cancelled || !liveDatabaseEnabled.current || initialLoadVersion !== loadVersion.current) return;
          setError('');
          setProductBrandCatalog(payload.productBrandCatalog);
          setRows(applyProductBrandCatalog(payload.rows.filter((row) => !isExcludedPromoterRow(row)), payload.productBrandCatalog));
          setStockRows(applyProductBrandCatalog(payload.stockRows.filter((row) => !isExcludedPromoterRow(row)), payload.productBrandCatalog));
          setMarketTastingRows(payload.marketTastingRows);
          setPromoterRoster(Array.isArray(payload.promoterRoster) ? payload.promoterRoster : []);
          setWarehouseModel(payload.stockModel === 'warehouse');
          setFileName(payload.source || 'Below Trade Panetones · SSE en vivo');
        } catch {
          // The regular refresh remains available if an event is malformed.
        }
      };
      eventSource.onerror = () => {
        streamConnected = false;
        eventSource?.close();
        if (!cancelled) {
          window.clearTimeout(reconnectTimer);
          reconnectTimer = window.setTimeout(connectEventStream, 5_000);
        }
      };
    };
    void loadDatabase(true).then((loaded) => {
      if (loaded) connectEventStream();
      else if (!cancelled && initialLoadVersion === loadVersion.current) void loadExcelFallback();
    });
    const interval = window.setInterval(() => {
      if (liveDatabaseEnabled.current && !streamConnected) void loadDatabase(false);
    }, 15_000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.clearTimeout(reconnectTimer);
      eventSource?.close();
    };
  }, []);

  const filteredRows = useMemo(() => filterRows(rows, filters), [rows, filters]);
  const visiblePromoterRoster = useMemo(() => filterPromoterRoster(promoterRoster, filters), [promoterRoster, filters]);
  const operationStartDate = useMemo(
    () => rows.map((row) => row.promotorCreadoDesde).filter((date): date is string => Boolean(date)).sort()[0] ?? '',
    [rows],
  );
  const filteredStockRows = useMemo(() => warehouseModel
    ? filterWarehouseStockRows(stockRows, rows, filters)
    : filterRows(stockRows, {
    ...filters,
    from: '',
    to: '',
    tipo: '',
    mecanica: '',
    marca: '',
    producto: '',
  }), [stockRows, rows, filters, warehouseModel]);
  const filteredMarketTastingRows = useMemo(() => {
    const requiresWarehouseAssociation = Boolean(filters.departamento || filters.promotor || filters.tipo || filters.mecanica || filters.marca || hasLimaCategoryFilter(filters));
    const matchingWarehouses = requiresWarehouseAssociation
      ? new Set(filteredStockRows.flatMap((row) => [row.almacenId, warehouseDisplayName(row)]).filter((key): key is string => Boolean(key)))
      : undefined;
    return filterMarketTastingRows(marketTastingRows, filters, matchingWarehouses);
  }, [marketTastingRows, filters, filteredStockRows]);
  // Con filtros más finos que el almacén (mercado, promotor, fechas, producto…), el consumo del
  // Kardex sale de las ventas filtradas; el saldo sigue siendo el del almacén completo.
  const stockSourceRows = useMemo(() => warehouseModel
    ? scopeWarehouseStockRows(filteredStockRows, filteredRows, filteredMarketTastingRows, filters)
    : stockRows.length ? filteredStockRows : deriveStockSnapshots(filteredRows),
  [warehouseModel, stockRows.length, filteredRows, filteredStockRows, filteredMarketTastingRows, filters]);
  const kardexScopeNote = useMemo(() => {
    if (!warehouseModel || !isPartialStockScope(filters)) return '';
    const what = [
      hasLimaCategoryFilter(filters) && `clientes ${[filters.region, filters.provincia].find(isLimaCategoryLabel)}`,
      filters.mercado && `mercado ${filters.mercado}`,
      filters.promotor && `promotor ${filters.promotor}`,
      (filters.from || filters.to) && `fechas ${filters.from || '…'} a ${filters.to || '…'}`,
      (filters.tipo || filters.mecanica || filters.marca || filters.producto) && 'tipo, mecánica, marca o presentación elegidos',
    ].filter(Boolean).join(', ');
    const shared = [...new Map(stockSourceRows
      .filter((row) => (row.mercadosAlmacen?.length ?? 0) > 1)
      .map((row) => [row.almacen, row.mercadosAlmacen ?? []] as const)).entries()]
      .filter(([, markets]) => !filters.mercado || markets.includes(filters.mercado));
    const sharedText = (filters.mercado || filters.promotor) && shared.length > 0 && shared.length <= 3
      ? ` ${shared.map(([warehouse, markets]) => `El saldo de ${warehouse} es compartido por: ${[...new Set(markets)].join(', ')}.`).join(' ')}`
      : '';
    const tastingText = filters.mercado && !filters.promotor && !filters.from && !filters.to
      ? ''
      : ' La degustación muestra el consumo del almacén completo.';
    return `"Utilizado" corresponde solo a ${what}. "Saldo actual" es el del almacén completo y el stock inicial no se muestra porque no se puede separar.${sharedText}${tastingText}`;
  }, [warehouseModel, filters, stockSourceRows]);
  const dashboard = useMemo(() => deriveDashboard(filteredRows, stockSourceRows, operationStartDate), [filteredRows, stockSourceRows, operationStartDate]);
  const brandManagement = useMemo(() => deriveBrandManagement(filteredRows, filters.marca), [filteredRows, filters.marca]);
  const totalUnits = useMemo(() => rows.reduce((total, row) => total + row.unidadesTotales, 0), [rows]);
  // Include central warehouse metadata as well as sales: some departments have
  // no sales rows yet, but must still be selectable and filter Kardex balances.
  const optionRows = useMemo(() => stockRows.length ? [...rows, ...stockRows] : rows, [rows, stockRows]);
  const options = useMemo(() => deriveCascadingFilterOptions(optionRows, filters), [optionRows, filters]);
  const dateBounds = useMemo(() => {
    const dates = rows.map((row) => row.fecha).filter(Boolean).sort();
    return { min: dates[0] ?? '', max: dates[dates.length - 1] ?? '' };
  }, [rows]);
  const hasFilters = Object.values(filters).some(Boolean);

  const updateFilter = (key: keyof FilterState, value: string) => setFilters((current) => setCascadingFilter(current, key, value));
  const applyChartFilter = (key: keyof FilterState, value: string) => setFilters((current) => setCascadingFilter(current, key, current[key] === value ? '' : value));
  const applyDateRangeFilter = (from: string, to: string) => setFilters((current) => current.from === from && current.to === to ? { ...current, from: '', to: '' } : { ...current, from, to });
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
    liveDatabaseEnabled.current = false;
    await loadBuffer(await file.arrayBuffer(), file.name);
  };
  const hasDashboardData = rows.length > 0 || stockRows.length > 0;
  const hasFilteredViewData = filteredRows.length > 0 || ((activeView === 'resumen' || activeView === 'kardex') && stockSourceRows.length > 0);
  return (
    <div className="dashboard-shell min-h-[100dvh] text-foreground">
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[250px] flex-col overflow-hidden bg-sidebar text-sidebar-foreground transition-transform duration-200 lg:translate-x-0 ${mobileNav ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-[76px] shrink-0 items-center justify-center border-b border-[#d9e1e6] bg-[#f8fafb]">
          <img src={belowTradeLogo} alt="below trade — Soluciones en el punto de venta" className="h-full w-full object-contain px-2 py-2" />
        </div>
        <div className="flex min-h-0 flex-1 flex-col px-4 py-5">
          <div className="px-3">
            <p className="font-display text-[14px] font-bold tracking-tight">BELOW TRADE</p>
            <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] text-sidebar-foreground/40">Comercial</p>
          </div>
          <div className="mt-7 px-3 text-[9px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/40">Centro de decisiones</div>
          <nav className="mt-3 space-y-1">
            <button onClick={() => navigateToView('resumen')} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[11px] font-semibold transition-colors ${activeView === 'resumen' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><LayoutDashboard className={`h-3.5 w-3.5 shrink-0 ${activeView === 'resumen' ? 'text-sidebar-primary' : ''}`} /> Resumen Ejecutivo</button>
            <button onClick={() => navigateToView('mercado')} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[11px] font-semibold transition-colors ${activeView === 'mercado' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><BarChart3 className={`h-3.5 w-3.5 shrink-0 ${activeView === 'mercado' ? 'text-sidebar-primary' : ''}`} /> Detalle de Acciones x Mercado</button>
            <button onClick={() => navigateToView('tendencias')} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[11px] font-semibold transition-colors ${activeView === 'tendencias' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><TrendingUp className={`h-3.5 w-3.5 shrink-0 ${activeView === 'tendencias' ? 'text-sidebar-primary' : ''}`} /> Tendencias por Métricas</button>
            <button onClick={() => navigateToView('kardex')} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[11px] font-semibold transition-colors ${activeView === 'kardex' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><PackageCheck className={`h-3.5 w-3.5 shrink-0 ${activeView === 'kardex' ? 'text-sidebar-primary' : ''}`} /> Kardex promocional</button>
            <button onClick={() => navigateToView('promotoria')} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[11px] font-semibold transition-colors ${activeView === 'promotoria' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><Users className={`h-3.5 w-3.5 shrink-0 ${activeView === 'promotoria' ? 'text-sidebar-primary' : ''}`} /> Promotoría</button>
            <button type="button" data-testid="button-nav-brand-management" aria-current={activeView === 'marcas' ? 'page' : undefined} onClick={() => navigateToView('marcas')} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[11px] font-semibold transition-colors ${activeView === 'marcas' ? 'bg-sidebar-accent text-sidebar-accent-foreground' : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'}`}><Tags className={`h-3.5 w-3.5 shrink-0 ${activeView === 'marcas' ? 'text-sidebar-primary' : ''}`} /> Gestión por Marcas</button>
          </nav>
          <div className="mt-auto rounded-xl border border-sidebar-border bg-sidebar-accent/70 p-3.5">
            <p className="text-[9px] font-bold uppercase tracking-[0.17em] text-sidebar-primary">Fuente activa</p>
            <p className="mt-2 truncate text-[11px] font-medium text-sidebar-foreground">{fileName}</p>
            <p className="mt-1 text-[10px] leading-relaxed text-sidebar-foreground/55">Datos procesados localmente en tu navegador.</p>
             <button type="button" onClick={() => void downloadSalesExcel(rows)} disabled={!rows.length} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-sidebar-primary px-3 py-2 text-[11px] font-bold text-sidebar-primary-foreground transition-colors hover:bg-sidebar-primary/90 disabled:cursor-not-allowed disabled:opacity-50" title="Descargar toda la información usada para crear el reporte"><FileSpreadsheet className="h-3.5 w-3.5" /> Descargar Ventas</button>
            {isAdmin && <button onClick={() => fileInputRef.current?.click()} className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-sidebar-border px-3 py-2 text-[11px] font-semibold transition-colors hover:bg-sidebar"><Upload className="h-3.5 w-3.5" /> Reemplazar base</button>}
          </div>
          <button type="button" onClick={onExit} className="mt-3 flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-[11px] font-semibold text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"><LogOut className="h-3.5 w-3.5" /> Salir</button>
        </div>
      </aside>
      {mobileNav && <button aria-label="Cerrar menú" onClick={() => setMobileNav(false)} className="fixed inset-0 z-30 bg-foreground/30 lg:hidden" />}
      <main className={`min-w-0 lg:pl-[250px] ${filterPanelOpen ? 'xl:pr-[310px]' : ''}`}>
        {isAdmin && <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleFile} className="hidden" />}
        <button aria-label="Abrir menú" onClick={() => setMobileNav(true)} className="fixed right-4 top-4 z-20 rounded-lg border border-border bg-card/90 p-2 shadow-sm backdrop-blur lg:hidden"><Menu className="h-5 w-5" /></button>
         <div className="mx-auto max-w-[1500px] px-4 py-2.5 sm:px-6 lg:px-8 lg:py-4">
          {error && <div className="mb-5 flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/8 px-4 py-2.5 text-sm text-destructive"><CircleAlert className="mt-0.5 h-4 w-4 shrink-0" /><div className="flex-1"><p className="font-bold">No pudimos actualizar la base</p><p className="mt-0.5 text-xs text-destructive/80">{error}</p></div><button aria-label="Cerrar error" onClick={() => setError('')}><X className="h-4 w-4" /></button></div>}
           {loading ? <LoadingState /> : !hasDashboardData ? <NoDataState canManageData={isAdmin} onLoad={() => fileInputRef.current?.click()} /> : (
            <>
              {activeView === 'resumen' ? <section id="resumen" className="report-sheet">
                <SheetWatermark />
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col justify-between gap-4">
                     <div><h2 className="font-display text-2xl font-bold tracking-[-0.04em] sm:text-[32px] sm:leading-[1.1]">Campaña Panetones <span className="text-primary">Molitalia.</span></h2></div>
                  </div>
                   <FilterBar filters={filters} options={options} dateBounds={dateBounds} updateFilter={updateFilter} clearFilters={clearFilters} hasFilters={hasFilters} visibleUnits={dashboard.metrics.unidades} totalUnits={totalUnits} isOpen={filterPanelOpen} onToggle={() => setFilterPanelOpen((current) => !current)} />
                </div>
                   <ExecutiveSummaryTabs dashboard={dashboard} applyChartFilter={applyChartFilter} />
              </section> : <section className="report-sheet">
                <SheetWatermark />
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col justify-between gap-4">
                      <div><h2 className="font-display text-2xl font-bold tracking-[-0.04em] sm:text-[32px] sm:leading-[1.1]">{activeView === 'mercado' ? 'Detalle de Acciones x Mercado' : activeView === 'marcas' ? 'Gestión por Marcas' : activeView === 'kardex' ? 'Kardex promocional' : activeView === 'tendencias' ? 'Tendencias por Métricas' : 'Promotoría'}</h2></div>
                  </div>
                   <FilterBar filters={filters} options={options} dateBounds={dateBounds} updateFilter={updateFilter} clearFilters={clearFilters} hasFilters={hasFilters} visibleUnits={dashboard.metrics.unidades} totalUnits={totalUnits} isOpen={filterPanelOpen} onToggle={() => setFilterPanelOpen((current) => !current)} />
                </div>
              </section>}
                {!hasFilteredViewData ? <div className="mt-4"><EmptyFiltered onClear={clearFilters} /></div> : activeView === 'marcas'
                  ? <>
                      <BrandManagementView {...brandManagement} onSelectBrand={(name) => applyChartFilter('marca', name)} onSelectMarket={(name) => applyChartFilter('mercado', name)} />
                      <PresentationUnitsPanel data={dashboard.presentations} />
                    </>
                  : activeView === 'mercado'
                 ? <MarketDetailView dashboard={dashboard} onSelect={(name) => applyChartFilter('mercado', name)} applyChartFilter={applyChartFilter} />
                : activeView === 'kardex'
                      ? warehouseModel ? <WarehouseCardex stockRows={stockSourceRows} globalStockRows={stockSourceRows} marketTastingRows={filteredMarketTastingRows} scopeNote={kardexScopeNote}
                        renderExport={(id, name, data) => <ElementExportActions targetId={id} fileName={name} rows={data} />} />
                      : <KardexView data={dashboard.kardex} degustacionKardex={dashboard.degustacionKardex} rows={stockSourceRows} regionalStock={dashboard.regionalStock} applyChartFilter={applyChartFilter} />
                  : activeView === 'tendencias'
                     ? <TrendsView rows={filteredRows} onSelectPeriod={applyDateRangeFilter} />
                    : activeView === 'promotoria'
                       ? <PromotoriaView dashboard={dashboard} roster={visiblePromoterRoster} onSelect={(name) => applyChartFilter('promotor', name)} applyChartFilter={applyChartFilter} onSelectDate={(date) => applyDateRangeFilter(date, date)} />
                       : null}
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
  const filterLabels: Record<keyof FilterState, string> = { almacen: 'Almacén', from: 'Desde', to: 'Hasta', region: 'Región', departamento: 'Departamento', provincia: 'Ciudad', mercado: 'Mercado', promotor: 'Promotor', tipo: 'Tipo', mecanica: 'Mecánica', marca: 'Marca', producto: 'Presentación' };
  return (
    <div className={`no-print overflow-hidden rounded-xl border border-border/60 bg-card/95 p-3 shadow-sm transition-all duration-300 sm:p-4 ${isOpen ? 'shadow-lg ring-1 ring-primary/15' : 'hover:shadow-md'} xl:fixed xl:right-0 xl:z-30 xl:flex xl:flex-col xl:border-border xl:bg-card xl:shadow-[-8px_0_24px_rgba(32,55,72,0.06)] ${isOpen ? 'xl:bottom-0 xl:top-[82px] xl:w-[310px] xl:rounded-none xl:border-y-0 xl:border-r-0 xl:border-l xl:p-5' : 'xl:top-[145px] xl:w-[58px] xl:rounded-l-2xl xl:rounded-r-none xl:p-2'}`}>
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
      {hasFilters && <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/50 pt-3">
        <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">Activos</span>
        {activeFilters.map(([key, value]) => <button key={key} onClick={() => updateFilter(key as keyof FilterState, '')} className="group inline-flex items-center gap-1.5 rounded-full border border-primary/15 bg-primary/8 px-2.5 py-1 text-[11px] font-semibold text-primary transition-colors hover:bg-primary/15"><span>{filterLabels[key as keyof FilterState]}: {value}</span><X className="h-3 w-3 opacity-60 transition-opacity group-hover:opacity-100" /></button>)}
      </div>}
      <div aria-hidden={!isOpen} className={`overflow-hidden transition-[max-height,opacity,margin] duration-300 ease-out xl:min-h-0 xl:flex-1 xl:pr-1 ${isOpen ? 'mt-3 max-h-[900px] opacity-100 xl:overflow-y-auto' : 'pointer-events-none max-h-0 opacity-0'}`}>
        <div className="border-t border-border/50 pt-4">
          <div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2 text-xs font-bold text-foreground"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-secondary text-primary"><CalendarDays className="h-3.5 w-3.5" /></span>Rango de fechas</div><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">Opcional</span></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="group"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors group-focus-within:text-primary">Desde</span><span className="relative block"><input type="date" min={dateBounds.min} max={dateBounds.max} value={filters.from} onChange={(event) => updateFilter('from', event.target.value)} className="h-11 w-full rounded-xl border border-border/60 bg-background/70 px-3.5 pr-10 text-sm font-medium text-foreground shadow-sm outline-none transition-all hover:border-primary/50 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10" /><CalendarDays className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" /></span></label>
            <label className="group"><span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors group-focus-within:text-primary">Hasta</span><span className="relative block"><input type="date" min={dateBounds.min} max={dateBounds.max} value={filters.to} onChange={(event) => updateFilter('to', event.target.value)} className="h-11 w-full rounded-xl border border-border/60 bg-background/70 px-3.5 pr-10 text-sm font-medium text-foreground shadow-sm outline-none transition-all hover:border-primary/50 focus:border-primary focus:bg-card focus:ring-4 focus:ring-primary/10" /><CalendarDays className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted-foreground transition-colors group-focus-within:text-primary" /></span></label>
          </div>
        </div>
        <div className="mt-5 border-t border-border/50 pt-4">
          <div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2 text-xs font-bold text-foreground"><span className="flex h-6 w-6 items-center justify-center rounded-lg bg-secondary text-primary"><Filter className="h-3.5 w-3.5" /></span>Segmentación comercial</div><span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">9 dimensiones</span></div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <SelectFilter label="Región" value={filters.region} options={options.region} onChange={(value) => updateFilter('region', value)} />
            <SelectFilter label="Departamento" value={filters.departamento} options={options.departamento} onChange={(value) => updateFilter('departamento', value)} />
            <SelectFilter label="Ciudad" value={filters.provincia} options={options.provincia} onChange={(value) => updateFilter('provincia', value)} />
            <SelectFilter label="Almacén" value={filters.almacen} options={options.almacen} onChange={(value) => updateFilter('almacen', value)} />
            <SelectFilter label="Mercado" value={filters.mercado} options={options.mercado} onChange={(value) => updateFilter('mercado', value)} />
            <SelectFilter label="Promotor" value={filters.promotor} options={options.promotor} onChange={(value) => updateFilter('promotor', value)} />
            <SelectFilter label="Tipo" value={filters.tipo} options={options.tipo} onChange={(value) => updateFilter('tipo', value)} />
            <SelectFilter label="Marca" value={filters.marca} options={options.marca} onChange={(value) => updateFilter('marca', value)} />
            <SelectFilter label="Presentación" value={filters.producto} options={options.producto} onChange={(value) => updateFilter('producto', value)} />
          </div>
        </div>
        {hasFilters && <button onClick={clearFilters} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-primary/20 bg-primary/8 px-3 py-2 text-xs font-bold text-primary transition-colors hover:bg-primary/15 sm:hidden"><RefreshCw className="h-3.5 w-3.5" /> Limpiar filtros activos</button>}
      </div>
    </div>
  );
}

function isMissingLocationLabel(value: string) {
  const normalized = value.trim().toLocaleLowerCase('es');
  return !normalized || normalized === 'sin dato' || normalized === 'sin datos';
}

function omitMissingLocations<T extends { name: string }>(items: T[]) {
  return items.filter((item) => !isMissingLocationLabel(item.name));
}

function ExecutiveSummaryTabs({ dashboard, applyChartFilter }: { dashboard: ReturnType<typeof deriveDashboard>; applyChartFilter: (key: keyof FilterState, value: string) => void }) {
  const expectedLeads = dashboard.degustacionKardex.reduce((total, item) => total + item.degustacionUtilizada, 0);
  const locationData = (key: 'region' | 'provincia', metric: 'canjesRealizados' | 'expectedContacts') => {
    const grouped = new Map<string, number>();
    const assignedTastingRows = dashboard.stockRows.filter((row) => row.tipo === 'ASIGNACION_DEGUSTACION');
    const sourceRows = metric === 'expectedContacts'
      ? (assignedTastingRows.length ? assignedTastingRows : dashboard.stockRows.filter((row) => ['INVENTARIO_DEGUSTACION', 'ALMACEN_DEGUSTACION'].includes(row.tipo)))
      : (dashboard.rows.length ? dashboard.rows : dashboard.stockRows);
    sourceRows.forEach((row) => {
      const name = key === 'region' ? regionDisplayName(row) : cityDisplayName(row);
      if (isMissingLocationLabel(name)) return;
      const value = metric === 'expectedContacts'
        ? tastingContactsForRow(row)
        : row.canjesRealizados;
      grouped.set(name, (grouped.get(name) ?? 0) + value);
    });
    return [...grouped.entries()].map(([name, unidades]) => ({ name, ingreso: 0, unidades, registros: 0 })).sort((a, b) => b.unidades - a.unidades);
  };
  return <section className="executive-summary-compact mt-3">
    <div>
      <SectionTitle eyebrow="Subhoja · Resumen Ejecutivo" title="Resumen de Ventas, Canjes y Degustación" />
      <div className="scrollbar-thin overflow-x-auto pb-1">
       <div className="grid min-w-[900px] grid-cols-6 gap-2">
        <CompactMetricCard label="Soles" value={formatMoney(dashboard.metrics.ingreso)} />
        <CompactMetricCard label="Unidades" value={formatNumber(dashboard.metrics.unidades)} />
        <CompactMetricCard label="Kilos vendidos" value={`${formatNumber(dashboard.metrics.peso, 1)} kg`} />
        <CompactMetricCard label="Transacciones" value={formatNumber(dashboard.metrics.registros)} />
        <CompactMetricCard label="Canjes registrados" value={formatNumber(dashboard.metrics.canjes)} accent="bg-chart-3/10 text-chart-3" />
         <CompactMetricCard label="Contactos" value={formatNumber(expectedLeads)} accent="bg-chart-2/10 text-chart-2" />
       </div>
      </div>
    </div>

    <div className="mt-4 grid grid-cols-1 gap-2 border-t border-border/70 pt-3 lg:grid-cols-3">
      <SummaryPanel title="Ventas por región" subtitle="Soles y unidades por región" data={omitMissingLocations(dashboard.regions)} metric="ingreso" categoryRows={dashboard.rows} categoryKey="region" categoryMetric="ingresoTotal" onSelect={(name) => applyChartFilter('region', name)} money scrollTable />
      <SummaryPanel title="Ventas por ciudad" subtitle="Soles y unidades por ciudad" data={omitMissingLocations(dashboard.cities)} metric="ingreso" categoryRows={dashboard.rows} categoryKey="provincia" categoryMetric="ingresoTotal" onSelect={(name) => applyChartFilter('provincia', name)} money horizontalBars scrollTable />
       <CategoryRegionCanjesPanel rows={dashboard.rows.length ? dashboard.rows : dashboard.stockRows} onSelect={(name) => applyChartFilter('region', name)} />
      <SummaryPanel title="Canjes por ciudad" subtitle="Canjes entregados por ciudad" data={locationData('provincia', 'canjesRealizados')} metric="unidades" categoryRows={dashboard.rows.length ? dashboard.rows : dashboard.stockRows} categoryKey="provincia" categoryMetric="canjesRealizados" unattributed={!dashboard.rows.length} onSelect={(name) => applyChartFilter('provincia', name)} valueLabel="Canjes" horizontalBars scrollTable />
      <SummaryPanel title="Ventas por mercado" subtitle="Soles y unidades por mercado" data={dashboard.markets} metric="ingreso" categoryRows={dashboard.rows} categoryKey="mercado" categoryMetric="ingresoTotal" onSelect={(name) => applyChartFilter('mercado', name)} money horizontalBars scrollTable />
      <BrandPiePanel data={dashboard.brands} onSelect={(name) => applyChartFilter('marca', name)} />
      <SummaryPanel title="Contactos por región" subtitle={`Panetones usados: ${TASTING_CONTACTS_FORMULA}`} data={locationData('region', 'expectedContacts')} metric="unidades" categoryRows={[]} categoryKey="region" categoryMetric="canjesRealizados" unattributed onSelect={(name) => applyChartFilter('region', name)} valueLabel="Contactos" />
       <CitySalesMetricPanel rows={dashboard.rows} onSelect={(name) => applyChartFilter('provincia', name)} />
    </div>
     <div className="mt-4">
       <MechanicSalesByLocationTable rows={dashboard.rows} />
     </div>

  </section>;
}

function MechanicSalesByLocationTable({ rows }: { rows: SalesRow[] }) {
  const data = useMemo(() => deriveMechanicSalesByLocation(rows), [rows]);
  const [selectedScale, setSelectedScale] = useState('');
  const [selectedCity, setSelectedCity] = useState('');
  const scales = [...new Set(data.map((item) => item.escala))];
  const cities = [...new Set(data.map((item) => item.ciudad))].sort((a, b) => a.localeCompare(b, 'es'));
  const visibleRows = data.filter((item) =>
    (!selectedScale || item.escala === selectedScale)
    && (!selectedCity || item.ciudad === selectedCity));
  const totals = visibleRows.reduce((total, item) => ({
    canjes: total.canjes + item.canjes,
    venta: total.venta + item.venta,
    unidades: total.unidades + item.unidades,
    kilos: total.kilos + item.kilos,
  }), { canjes: 0, venta: 0, unidades: 0, kilos: 0 });
  const exportRows: ExportRow[] = visibleRows.map((item) => ({
    Escala: item.escala,
    Ciudad: item.ciudad,
    Mercado: item.mercado,
    'Canjes registrados': item.canjes,
    'Venta (S/)': item.venta,
    Unidades: item.unidades,
    'Kilos (kg)': item.kilos,
  }));
  exportRows.push({ Escala: 'Total general', Ciudad: '', Mercado: '', 'Canjes registrados': totals.canjes, 'Venta (S/)': totals.venta, Unidades: totals.unidades, 'Kilos (kg)': totals.kilos });

  return <article className="panel overflow-hidden rounded-xl" data-export-id="resumen-ventas-por-escala-ciudad-mercado">
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
      <div><h3 className="font-display font-bold">Ventas por escala, ciudad y mercado</h3><p className="mt-1 text-[11px] text-muted-foreground">Canjes registrados, venta, unidades y kilos de los registros con mecánica identificada</p></div>
      <ElementExportActions targetId="resumen-ventas-por-escala-ciudad-mercado" fileName="ventas-por-escala-ciudad-mercado" rows={exportRows} />
      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="text-[10px] font-semibold text-muted-foreground">Escala
          <select aria-label="Filtrar tabla por escala" value={selectedScale} onChange={(event) => setSelectedScale(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">
            <option value="">Todas las escalas</option>{scales.map((scale) => <option key={scale} value={scale}>{scale}</option>)}
          </select>
        </label>
        <label className="text-[10px] font-semibold text-muted-foreground">Ciudad
          <select aria-label="Filtrar tabla por ciudad" value={selectedCity} onChange={(event) => setSelectedCity(event.target.value)} className="mt-1 h-9 w-full rounded-lg border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15">
            <option value="">Todas las ciudades</option>{cities.map((city) => <option key={city} value={city}>{city}</option>)}
          </select>
        </label>
      </div>
    </div>
    <div className="scrollbar-thin max-h-[360px] overflow-auto" role="region" aria-label="Ventas por escala, ciudad y mercado" tabIndex={0}>
      <table className="w-full min-w-[840px] text-left text-[11px]">
        <thead className="sticky top-0 z-20 bg-secondary text-[10px] uppercase tracking-[0.08em] text-muted-foreground"><tr>
          <th className="px-3 py-2.5">Escalas</th><th className="px-3 py-2.5">Ciudad</th><th className="px-3 py-2.5">Mercado</th>
          <th className="px-3 py-2.5 text-right">Canjes registrados</th>
          <th className="px-3 py-2.5 text-right">Vta. en soles</th><th className="px-3 py-2.5 text-right">Unidades</th><th className="px-3 py-2.5 text-right">Kilos</th>
        </tr></thead>
        <tbody className="divide-y divide-border/40">
          {visibleRows.map((item) => <tr key={`${item.escala}-${item.ciudad}-${item.mercado}`} className="hover:bg-secondary/35">
            <td className="px-3 py-2.5 font-semibold">{item.escala}</td><td className="px-3 py-2.5">{item.ciudad}</td><td className="px-3 py-2.5">{item.mercado}</td>
            <td className="px-3 py-2.5 text-right font-data">{formatNumber(item.canjes)}</td>
            <td className="px-3 py-2.5 text-right font-data">{formatMoney(item.venta)}</td><td className="px-3 py-2.5 text-right font-data">{formatNumber(item.unidades)}</td><td className="px-3 py-2.5 text-right font-data">{formatNumber(item.kilos, 1)}</td>
          </tr>)}
          {!visibleRows.length && <tr><td colSpan={7} className="px-3 py-8 text-center text-muted-foreground">No hay ventas para los filtros seleccionados.</td></tr>}
        </tbody>
        <tfoot className="sticky bottom-0 z-10 border-t-2 border-primary/30 bg-card"><tr>
          <td colSpan={3} className="px-3 py-2.5 font-display font-bold">Total general</td><td className="px-3 py-2.5 text-right font-data font-bold">{formatNumber(totals.canjes)}</td><td className="px-3 py-2.5 text-right font-data font-bold">{formatMoney(totals.venta)}</td><td className="px-3 py-2.5 text-right font-data font-bold">{formatNumber(totals.unidades)}</td><td className="px-3 py-2.5 text-right font-data font-bold">{formatNumber(totals.kilos, 1)}</td>
        </tr></tfoot>
      </table>
    </div>
  </article>;
}

function CategoryRegionCanjesPanel({ rows, onSelect }: { rows: SalesRow[]; onSelect: (name: string) => void }) {
  const grouped = new Map<string, Record<string, string | number>>();
  const categories = new Set<string>();
  rows.forEach((row) => {
    const region = regionDisplayName(row);
    if (isMissingLocationLabel(region)) return;
    const category = categoryName(row);
    const canjes = Math.max(0, row.canjesRealizados);
    categories.add(category);
    const current = grouped.get(region) ?? { name: region, total: 0 };
    current[category] = Number(current[category] ?? 0) + canjes;
    current.total = Number(current.total ?? 0) + canjes;
    grouped.set(region, current);
  });
  const visibleCategories = orderCategories(categories);
  const data = [...grouped.values()].sort((left, right) => Number(right.total) - Number(left.total));
  const exportRows = data.map((item) => Object.fromEntries([
    ['Región', item.name],
    ...visibleCategories.map((category) => [category, Number(item[category] ?? 0)]),
    ['Total', item.total],
  ]));
  return <article className="panel overflow-hidden rounded-xl" data-export-id="resumen-canjes-por-region-categoria">
    <div className="p-3 pb-0 sm:p-4 sm:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div><h3 className="font-display font-bold">Canjes por región</h3><p className="mt-1 text-[11px] text-muted-foreground">Canjes entregados por categoría de cliente</p></div>
        <ElementExportActions targetId="resumen-canjes-por-region-categoria" fileName="canjes-por-region-y-categoria" rows={exportRows} />
      </div>
      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
        <CategoryLegend categories={visibleCategories} />
      </div>
      <div className="h-[200px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 24, right: 10, left: 0, bottom: 0 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(String(name)); }}>
            <CartesianGrid className="chart-grid" vertical={false} />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} interval={0} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} tickFormatter={(value) => formatNumber(value)} />
            <Tooltip content={<ChartTooltip />} />
            {categoryBars(visibleCategories, { maxBarSize: 42 })}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
    <div className="scrollbar-thin max-h-[220px] overflow-auto border-t border-border" role="region" aria-label="Tabla de canjes por región" tabIndex={0}>
      <table className="w-full min-w-[720px] text-left text-[11px]">
        <thead className="sticky top-0 z-20 bg-secondary text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Región</th>{visibleCategories.map((category) => <th key={category} className="px-3 py-2.5 text-right">{category}</th>)}<th className="px-4 py-2.5 text-right">Total</th></tr></thead>
        <tbody className="divide-y divide-border/40">{data.map((item) => <tr key={String(item.name)}><td className="px-4 py-2.5 font-semibold">{item.name}</td>{visibleCategories.map((category) => <td key={category} className="px-3 py-2.5 text-right font-data">{formatNumber(Number(item[category] ?? 0))}</td>)}<td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(Number(item.total))}</td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function CategoryLegend({ categories }: { categories: string[] }) {
  return <div className="flex flex-wrap gap-x-3 gap-y-1" aria-label="Colores de las categorías">
    {categories.map((category) => <span key={category} className="inline-flex items-center gap-1.5 text-[9px] font-semibold text-muted-foreground">
      <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: categoryColor(category) }} />
      {category === UNATTRIBUTED_CATEGORY ? 'Sin categoría' : category}
    </span>)}
  </div>;
}

function categoryBars(categories: string[], options: { horizontal?: boolean; money?: boolean; decimals?: number; maxBarSize?: number; labels?: boolean } = {}) {
  return categories.map((category, index) => <Bar key={category} dataKey={category} name={category === UNATTRIBUTED_CATEGORY ? 'Sin categoría' : category} stackId="categorias" fill={categoryColor(category)} radius={index === categories.length - 1 ? options.horizontal ? [0, 5, 5, 0] : [5, 5, 0, 0] : 0} maxBarSize={options.maxBarSize ?? 36} cursor="pointer">
    {index === categories.length - 1 && options.labels !== false && <LabelList dataKey="total" position={options.horizontal ? 'right' : 'top'} formatter={(value: unknown) => options.money ? formatMoney(Number(value)) : formatNumber(Number(value), options.decimals ?? 0)} style={{ fontSize: 9, fill: 'hsl(var(--foreground))' }} />}
  </Bar>);
}

function DashboardCharts({ dashboard, applyChartFilter }: { dashboard: ReturnType<typeof deriveDashboard>; applyChartFilter: (key: keyof FilterState, value: string) => void }) {
  return (
    <section id="lectura" className="mt-4">
      <SectionTitle eyebrow="Resumen ejecutivo" title="Resultados de la campaña" aside={<span className="text-[11px] text-muted-foreground">Haz clic en una barra o segmento para filtrar todo el reporte</span>} />
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <MechanicsPanel data={dashboard.types} rows={dashboard.rows} onSelect={(name) => applyChartFilter('mecanica', name)} />
        <SummaryPanel title="Resultados por región" subtitle="Ingreso por zona comercial" data={dashboard.regions} metric="ingreso" categoryRows={dashboard.rows} categoryKey="region" categoryMetric="ingresoTotal" onSelect={(name) => applyChartFilter('region', name)} money />
        <BrandPiePanel data={dashboard.brands} onSelect={(name) => applyChartFilter('marca', name)} />
        <SummaryPanel title="Resultados por mercado" subtitle="Ingreso generado por punto de venta" data={dashboard.markets} metric="ingreso" categoryRows={dashboard.rows} categoryKey="mercado" categoryMetric="ingresoTotal" onSelect={(name) => applyChartFilter('mercado', name)} money horizontalBars />
        <SummaryPanel title="Resultados por producto" subtitle="Ingreso por presentación comercial" data={dashboard.products} metric="ingreso" categoryRows={dashboard.rows} categoryKey="producto" categoryMetric="ingresoTotal" onSelect={(name) => applyChartFilter('producto', name)} money />
        <SummaryPanel title="Resultados por ciudad" subtitle="Ingreso por provincia / ciudad" data={dashboard.cities} metric="ingreso" categoryRows={dashboard.rows} categoryKey="provincia" categoryMetric="ingresoTotal" onSelect={(name) => applyChartFilter('provincia', name)} money />
      </div>
    </section>
  );
}

function KardexView({ data, degustacionKardex, rows, regionalStock: _regionalStock, applyChartFilter }: { data: KardexRow[]; degustacionKardex: KardexRow[]; rows: SalesRow[]; regionalStock: unknown[]; applyChartFilter: (key: keyof FilterState, value: string) => void }) {
  const [canjeProduct, setCanjeProduct] = useState('');
  const degustationStockUsed = rows.reduce((total, row) => total + tastingStockUsed(row), 0);
  const expectedLeads = rows.reduce((total, row) => total + tastingContactsForRow(row), 0);
  const canjeProducts = useMemo(() => deriveCanjeProductKardex(data, rows), [data, rows]);
  const degustacionStock = rows.reduce((total, row) => total + row.stockDegustacionEntregado, 0);
  const degustacionRemaining = rows.reduce((total, row) => total + row.stockDegustacionRestante, 0);
  const handleProductSelect = (name: string) => {
    setCanjeProduct((current) => current === name ? '' : name);
  };
  const filteredCanjeProducts = canjeProduct ? canjeProducts.filter((item) => item.name === canjeProduct) : canjeProducts;
  const canjeStock = filteredCanjeProducts.reduce((total, row) => total + row.canjesEntregados, 0);
  const canjeUsed = filteredCanjeProducts.reduce((total, row) => total + row.canjesRealizados, 0);
  const productMatches = (row: SalesRow) => !canjeProduct
    || (CANJE_PRODUCTS.find((item) => item.name === canjeProduct)?.match ?? new RegExp(canjeProduct, 'i')).test(row.producto);
  const territorialCanjeRows = rows.filter(productMatches);
  const uncovered = territorialCanjeRows.reduce((total, row) => total + Math.max(0, row.canjesRealizados - row.canjesEntregados), 0);
  const warehouseAssignmentRows = territorialCanjeRows
    .filter((row) => row.tipo === 'ASIGNACION_CANJE')
    .map((row) => ({
      city: cityDisplayName(row) || 'Sin dato',
      warehouseId: row.almacenId || row.almacen || '',
      warehouse: row.almacen || row.almacenId || '',
      product: row.producto,
      initial: row.canjesEntregados,
      used: row.canjesRealizados,
      current: row.stockCanjesRestante,
    }));
  return <section className="mt-4">
      {canjeProduct && <button type="button" onClick={() => setCanjeProduct('')} className="mb-3 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-primary">Quitar filtro de canje: {canjeProduct}</button>}
      {uncovered > 0 && <p role="status" className="mb-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">Hay {formatNumber(uncovered)} unidades de canje utilizadas sin cobertura en la asignación personal registrada. Los saldos de esos promotores se muestran en cero; revisa sus asignaciones en el aplicativo fuente.</p>}
      <div className="mb-4 overflow-x-auto pb-1">
        <div className="grid min-w-[1080px] grid-cols-6 gap-2">
        <CompactMetricCard label="Stock de canjes asignado" value={formatNumber(canjeStock)} accent="bg-chart-1/10 text-chart-1" />
        <CompactMetricCard label="Unidades de canje utilizadas" value={formatNumber(canjeUsed)} accent="bg-chart-3/10 text-chart-3" />
         <CompactMetricCard label="Stock de degustación asignado" value={formatNumber(degustacionStock)} accent="bg-chart-2/10 text-chart-2" />
          <CompactMetricCard label="Contactos" value={formatNumber(expectedLeads)} accent="bg-chart-2/10 text-chart-2" />
          <CompactMetricCard label="Panetones descontados" value={formatNumber(degustationStockUsed)} accent="bg-chart-4/15 text-chart-4" />
         <CompactMetricCard label="Stock de degustación restante" value={formatNumber(degustacionRemaining)} />
      </div>
    </div>
    <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
      <KardexPanel title="Kardex de productos para canje" data={filteredCanjeProducts} kind="canjes" onSelect={handleProductSelect} />
      <KardexPanel title="Kardex de degustación" data={degustacionKardex} kind="degustacion" onSelect={() => undefined} />
    </div>
    <div className="mt-3 grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
      <div>
        <KardexProductTable data={filteredCanjeProducts} kind="canjes" onSelect={handleProductSelect} degustacionKardex={degustacionKardex} />
      </div>
      <div>
        <RegionalStockByKindTable rows={rows} kind="degustacion" />
      </div>
    </div>
    <div className="mt-3">
      <RegionalStockByKindTable rows={territorialCanjeRows} kind="canjes" />
    </div>
    {warehouseAssignmentRows.length > 0 && <CanjeStockMatrix
      title="Stock de canjes por ciudad y almacén"
      rows={warehouseAssignmentRows}
      initialLabel="Stock asignado"
      usedLabel="Unidades utilizadas"
      currentLabel="Stock actual"
      emptyTitle="Sin asignaciones de canje por almacén"
      targetId="kardex-canjes-almacenes"
      fileName="kardex-canjes-por-almacen"
      renderExport={(id, fileName, exportRows) => <ElementExportActions targetId={id} fileName={fileName} rows={exportRows} />}
    />}
  </section>;
}

// Productos de canje: los 4 base (todas las zonas) y los de zona del app
// (Leche en Cusco; Todinnito, Gorro, Polo y Chaleco en Huaraz).
const BASE_CANJE_PRODUCTS = [
  { name: 'Avena Clásica', match: /avena/i },
  { name: 'Spaguetti', match: /spag(?:hetti|uetti)/i },
  { name: 'Batea', match: /batea/i },
  { name: 'Mandil', match: /mandil/i },
];
const ZONE_CANJE_PRODUCTS = [
  { name: 'Botella de leche', match: /leche/i },
  { name: 'Todinnito (canje)', match: /todinnito[_\s-]*canje|^todinnito$/i },
  { name: 'Gorro Todinno', match: /gorro/i },
  { name: 'Polo Todinno', match: /\bpolos?\b/i },
  { name: 'Chaleco Todinno', match: /chaleco/i },
];
const CANJE_PRODUCTS = [...BASE_CANJE_PRODUCTS, ...ZONE_CANJE_PRODUCTS];
function canjeProductLabel(value: string) {
  if (/spag/i.test(value)) return 'Spaghetti';
  const product = CANJE_PRODUCTS.find((item) => item.match.test(value));
  return product ? product.name : value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

function deriveCanjeProductKardex(kardexData: KardexRow[], rows: SalesRow[]): KardexRow[] {
  // Los productos de zona solo aparecen donde hay stock o consumo (p. ej. Leche solo en Cusco).
  const zoneProducts = ZONE_CANJE_PRODUCTS.filter((product) => kardexData.some((item) => product.match.test(item.name) && (item.canjesEntregados > 0 || item.canjesRealizados > 0 || item.canjesRestantes > 0)));
  const products = [...BASE_CANJE_PRODUCTS, ...zoneProducts];
  const consolidated = products.map((product) => {
    const matches = kardexData.filter((item) => product.match.test(item.name));
    if (!matches.length) return null;
    return {
      name: product.name,
      canjes: 0,
      canjesEntregados: matches.reduce((total, item) => total + item.canjesEntregados, 0),
      canjesRealizados: matches.reduce((total, item) => total + item.canjesRealizados, 0),
      canjesRestantes: matches.reduce((total, item) => total + item.canjesRestantes, 0),
      degustacionEntregada: 0,
      degustacionUtilizada: 0,
      degustacionRestante: 0,
    };
  });
  if (consolidated.some((item) => item && (item.canjesEntregados > 0 || item.canjesRestantes > 0))) {
    return consolidated.map((item, index) => item ?? {
      name: products[index].name,
      canjes: 0,
      canjesEntregados: 0,
      canjesRealizados: 0,
      canjesRestantes: 0,
      degustacionEntregada: 0,
      degustacionUtilizada: 0,
      degustacionRestante: 0,
    });
  }
  const personalRows = rows.filter((row) => row.tipo === 'ASIGNACION_CANJE');
  const snapshots = new Map<string, SalesRow>();
  if (!personalRows.length) rows.filter((row) => row.tipo === 'INVENTARIO_CANJE').forEach((row) => {
    const key = `${regionDisplayName(row)}|${cityDisplayName(row)}|${row.mercado}`;
    const current = snapshots.get(key);
    if (!current || row.fecha >= current.fecha) snapshots.set(key, row);
  });
  const inventoryRows = personalRows.length ? personalRows : [...snapshots.values()];
  return products.map((product) => {
    const matchingRows = inventoryRows.filter((row) => product.match.test(row.producto) || product.match.test(row.detalleStockCanjesRestante));
    const assigned = matchingRows.reduce((total, row) => total + row.canjesEntregados, 0);
    const used = matchingRows.reduce((total, row) => total + row.canjesRealizados, 0);
    const remaining = matchingRows.reduce((total, row) => {
      const parts = (row.detalleStockCanjesRestante || '').split(/[·|,;]/).map((part) => part.trim());
      const detail = parts.find((part) => product.match.test(part));
      const value = detail?.match(/:\s*([\d.,]+)/)?.[1];
      return total + (value ? Number(value.replace(',', '.')) : 0);
    }, 0);
    return { name: product.name, canjes: 0, canjesEntregados: assigned, canjesRealizados: used, canjesRestantes: remaining, degustacionEntregada: 0, degustacionUtilizada: 0, degustacionRestante: 0 };
  });
}

function TrendsView({ rows, onSelectPeriod }: { rows: SalesRow[]; onSelectPeriod: (from: string, to: string) => void }) {
  const [granularity, setGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [metric, setMetric] = useState<'canjes' | 'clientes'>('canjes');
  const [market, setMarket] = useState('');
  const [region, setRegion] = useState('');
  const [city, setCity] = useState('');
  const regions = useMemo(() => [...new Set(rows.map(regionDisplayName).filter(Boolean))].sort(), [rows]);
  const cities = useMemo(() => [...new Set(rows.filter((row) => !region || regionDisplayName(row) === region).map(cityDisplayName).filter(Boolean))].sort(), [rows, region]);
  const selectedCity = cities.includes(city) ? city : '';
  const scopedRows = useMemo(() => rows.filter((row) => (!region || regionDisplayName(row) === region) && (!selectedCity || cityDisplayName(row) === selectedCity)), [rows, region, selectedCity]);
  const trends = useMemo(() => deriveDashboard(scopedRows).trends, [scopedRows]);
  const selectedMarket = trends.markets.includes(market) ? market : '';
  const chartData = useMemo(() => trends[granularity].map((point) => {
    if (!selectedMarket) return point;
    const marketPoint = point.markets.find((item) => item.name === selectedMarket);
    return { ...point, clientes: marketPoint?.clientes ?? 0, canjes: marketPoint?.canjes ?? 0 };
  }), [granularity, selectedMarket, trends]);
  const completeChartData = useMemo(() => {
    if (granularity !== 'daily' || !chartData.length) return chartData;
    const pointsByDate = new Map(chartData.map((point) => [point.key, point]));
    const firstDate = chartData[0].key;
    const lastDate = chartData[chartData.length - 1].key;
    const date = new Date(`${firstDate}T12:00:00Z`);
    const dateFormatter = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', timeZone: 'America/Lima' });
    const result: TrendChartPoint[] = [];
    while (date.toISOString().slice(0, 10) <= lastDate) {
      const key = date.toISOString().slice(0, 10);
      result.push(pointsByDate.get(key) ?? {
        key,
        label: dateFormatter.format(date),
        clientes: 0,
        canjes: 0,
        markets: [],
      });
      date.setUTCDate(date.getUTCDate() + 1);
    }
    return result;
  }, [chartData, granularity]);
  const categoryTrend = useMemo(() => {
    const marketRows = selectedMarket ? scopedRows.filter((row) => row.mercado === selectedMarket) : scopedRows;
    const keyFor = (row: SalesRow) => granularity === 'daily' ? row.fecha : granularity === 'weekly' ? weekStart(row.fecha) : row.fecha.slice(0, 7);
    const observedPeriods = new Set(marketRows.map(keyFor).filter(Boolean));
    const seenClients = new Set<string>();
    const breakdown = categoryBreakdown(completeChartData.map((point) => ({ ...point, name: point.key })), marketRows, (row) => {
      const key = keyFor(row);
      if (metric === 'canjes') return [{ name: key, value: row.canjesRealizados }];
      if (!row.cliente || row.cliente === 'Sin dato') return [];
      const clientKey = `${key}\u0000${row.cliente}`;
      if (seenClients.has(clientKey)) return [];
      seenClients.add(clientKey);
      return [{ name: key, value: 1 }];
    }, (point) => point[metric]);
    const data = breakdown.data.map((point) => ({
      ...point,
      ...Object.fromEntries(breakdown.categories.map((category) => [
        category,
        observedPeriods.has(point.key) ? Number(point[category] ?? 0) : null,
      ])),
    }));
    return { ...breakdown, data };
  }, [completeChartData, granularity, metric, scopedRows, selectedMarket]);
  const periods = [
    { key: 'daily' as const, label: 'Tendencia diaria' },
    { key: 'weekly' as const, label: 'Tendencia semanal' },
    { key: 'monthly' as const, label: 'Tendencia mensual' },
  ];
  const handlePeriodSelect = (key: string) => {
    if (granularity === 'daily') return onSelectPeriod(key, key);
    if (granularity === 'weekly') {
      const end = new Date(`${key}T00:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 6);
      return onSelectPeriod(key, end.toISOString().slice(0, 10));
    }
    const [year, month] = key.split('-').map(Number);
    const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    onSelectPeriod(`${key}-01`, end);
  };
  return <section className="mt-4">
    <article className="panel overflow-hidden rounded-xl" data-export-id="tendencias-grafico">
      <div className="border-b border-border p-3.5 sm:p-4">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Evolución comercial</p>
             <h3 className="mt-1 font-display text-xl font-bold">Tendencias por mecánicas promocionales</h3>
              <p className="mt-1 text-[11px] text-muted-foreground">Clientes o canjes por categoría, región, ciudad y mercado.</p>
          </div>
           <div className="flex flex-col items-end gap-2">
           <ElementExportActions targetId="tendencias-grafico" fileName={`tendencia-${granularity}-${metric}`} rows={categoryTrend.data.map(({ markets: _markets, name: _name, ...item }) => item)} />
           <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-3 lg:w-auto">
             <TrendSelect label="Región" value={region} options={regions} allLabel="Todas las regiones" onChange={(value) => { setRegion(value); setCity(''); setMarket(''); }} />
             <TrendSelect label="Ciudad" value={selectedCity} options={cities} allLabel="Todas las ciudades" onChange={(value) => { setCity(value); setMarket(''); }} />
             <TrendSelect label="Mercado" value={selectedMarket} options={trends.markets} allLabel="Todos los mercados" onChange={setMarket} />
           </div></div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {periods.map((period) => <button key={period.key} type="button" onClick={() => setGranularity(period.key)} className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${granularity === period.key ? 'bg-primary text-primary-foreground' : 'border border-border bg-card text-muted-foreground hover:border-primary hover:text-primary'}`}>{period.label}</button>)}
          {(['canjes', 'clientes'] as const).map((option) => <button key={option} type="button" aria-pressed={metric === option} onClick={() => setMetric(option)} className={`rounded-lg px-3 py-2 text-xs font-bold transition-colors ${metric === option ? 'bg-primary text-primary-foreground' : 'border border-border bg-card text-muted-foreground hover:border-primary hover:text-primary'}`}>{option === 'canjes' ? 'Canjes por categoría' : 'Clientes por categoría'}</button>)}
        </div>
        <div className="mt-2"><CategoryLegend categories={categoryTrend.categories} /></div>
      </div>
      <div className="h-[300px] w-full p-3 sm:p-5">
        {granularity === 'daily' && metric === 'canjes' ? <ResponsiveContainer width="100%" height="100%">
          <LineChart data={categoryTrend.data} margin={{ top: 16, right: 18, left: 0, bottom: 12 }} onClick={(event: any) => { const key = event?.activePayload?.[0]?.payload?.key; if (key) handlePeriodSelect(key); }}>
            <CartesianGrid className="chart-grid" vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} minTickGap={24} />
            <YAxis axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} />
            <Tooltip content={<ChartTooltip />} />
            {categoryTrend.categories.map((category) => <Line key={category} type="linear" dataKey={category} name={category} stroke={categoryColor(category)} strokeWidth={2} dot={{ r: 3 }} activeDot={{ r: 5, cursor: 'pointer' }} connectNulls={false} />)}
          </LineChart>
        </ResponsiveContainer> : <ResponsiveContainer width="100%" height="100%">
          <BarChart data={categoryTrend.data} margin={{ top: 16, right: 18, left: 0, bottom: 12 }} onClick={(event: any) => { const key = event?.activePayload?.[0]?.payload?.key; if (key) handlePeriodSelect(key); }}>
            <CartesianGrid className="chart-grid" vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} minTickGap={24} />
            <YAxis axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} />
            <Tooltip content={<ChartTooltip />} />
            {categoryTrend.categories.map((category) => <Bar key={category} dataKey={category} name={category} fill={categoryColor(category)} stackId={metric === 'canjes' ? 'categorias' : undefined} maxBarSize={36} radius={[3, 3, 0, 0]} />)}
          </BarChart>
        </ResponsiveContainer>}
      </div>
    </article>
    <TrendComparisonTable data={trends.table} />
  </section>;
}

function TrendSelect({ label, value, options, allLabel, onChange }: { label: string; value: string; options: string[]; allLabel: string; onChange: (value: string) => void }) {
  return <label className="min-w-[180px]">
    <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
    <span className="relative block">
      <select value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-input bg-background px-3 pr-8 text-sm text-foreground outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15">
        <option value="">{allLabel}</option>
        {options.map((item) => <option key={item} value={item}>{item}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-3 h-4 w-4 text-muted-foreground" />
    </span>
  </label>;
}

function TrendComparisonTable({ data }: { data: TrendTableRow[] }) {
  return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id="tendencias-comparativo">
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
      <div><h3 className="font-display font-bold">Comparativo semanal de canjes</h3>
        <p className="mt-1 text-[11px] text-muted-foreground">Comparativo semanal por fecha, mercado, cliente, evidencia fotográfica y promotor.</p></div>
       <ElementExportActions targetId="tendencias-comparativo" fileName="comparativo-semanal-canjes" rows={[]} onExcel={() => downloadTrendComparisonExcel(data)} />
    </div>
    <div className="scrollbar-thin max-h-[520px] overflow-auto" role="region" aria-label="Comparativo semanal de canjes" tabIndex={0}>
        <table className="min-w-[1200px] text-left text-[11px]">
          <thead className="sticky top-0 z-20 bg-secondary/95 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Fecha</th><th className="px-4 py-2.5">Semana</th><th className="px-4 py-2.5 text-center">Fotos</th><th className="px-4 py-2.5">Región</th><th className="px-4 py-2.5">Ciudad</th><th className="px-4 py-2.5">Mercado</th><th className="px-4 py-2.5">Cliente</th><th className="w-[360px] min-w-[360px] max-w-[360px] px-4 py-2.5 leading-tight"><span className="block">Comentario</span><span className="block">de venta</span></th><th className="px-4 py-2.5">Promotor</th></tr></thead>
          <tbody className="divide-y divide-border/40">{data.map((item, index) => <tr key={`${item.codigoVenta}-${item.fecha}-${index}`} className="transition-colors hover:bg-primary/[0.035]">
                <td className="whitespace-nowrap px-4 py-2.5 font-semibold">{item.fecha}</td>
                <td className="whitespace-nowrap px-4 py-2.5">{item.semana}</td>
                <td className="px-4 py-2.5"><CanjePhotoCell photos={item.fotos} /></td>
                <td className="px-4 py-2.5">{item.region}</td>
                <td className="px-4 py-2.5">{item.ciudad}</td>
                <td className="px-4 py-2.5">{item.mercado}</td>
                <td className="px-4 py-2.5" title={item.cliente}>{item.cliente}</td>
                <td className="w-[360px] min-w-[360px] max-w-[360px] whitespace-normal break-words align-top px-4 py-2.5" title={item.comentario}>{item.comentario || '—'}</td>
                <td className={`px-4 py-2.5 font-semibold ${promoterNameColor(item.detalleVenta.promotorActivo)}`} title={item.promotor}>{item.promotor}</td>
              </tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function CanjePhotoCell({ photos }: { photos: TrendPhoto[] }) {
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});
  const resolvePhoto = (photo: TrendPhoto) => photo.url.startsWith('/api/dashboard/photo/')
    ? `${import.meta.env.BASE_URL.replace(/\/$/, '')}${photo.url}`
    : photo.url;
  const visiblePhotos = (['Boleta', 'Canje'] as const).map((label) => photos.find((photo) => photo.label === label && !failedPhotos[photo.url]));
  if (!visiblePhotos.some(Boolean)) {
    return <span className="text-[10px] text-muted-foreground">Sin foto</span>;
  }
  return <div className="flex min-h-14 items-center justify-center gap-2">
    {visiblePhotos.map((photo, index) => photo
      ? <a key={`${photo.label}-${photo.url}`} href={resolvePhoto(photo)} target="_blank" rel="noreferrer" title={`Abrir foto de ${photo.label.toLowerCase()}`} className="block shrink-0 overflow-hidden rounded-md border border-border bg-muted shadow-sm transition-transform hover:scale-105">
        <div className="relative">
           <img src={resolvePhoto(photo)} alt={`Foto de ${photo.label.toLowerCase()}`} className="h-14 w-14 object-cover" loading="lazy" onError={() => setFailedPhotos((current) => ({ ...current, [photo.url]: true }))} />
           <span className="absolute inset-x-0 bottom-0 bg-foreground/75 px-0.5 py-1 text-center text-[8px] font-bold uppercase leading-none text-background">{photo.label}</span>
        </div>
      </a>
       : <span key={`missing-${index}`} className="flex h-14 w-14 flex-col items-center justify-center rounded-md border border-dashed border-border bg-secondary/35 text-[7px] font-bold uppercase leading-tight text-muted-foreground"><span>{index === 0 ? 'Boleta' : 'Canje'}</span><span>sin foto</span></span>)}
  </div>;
}

function PromotoriaView({ dashboard, roster, onSelect, applyChartFilter, onSelectDate }: { dashboard: ReturnType<typeof deriveDashboard>; roster: PromoterRosterEntry[]; onSelect: (name: string) => void; applyChartFilter: (key: keyof FilterState, value: string) => void; onSelectDate: (date: string) => void }) {
  const data = dashboard.promotoria;
  const promoterStatuses = new Map<string, boolean | undefined>();
  const promoterCreationDates = new Map<string, string>();
  const promoterInactiveDates = new Map<string, string>();
  roster.forEach((entry) => {
    if (entry.promotorActivo !== undefined) promoterStatuses.set(entry.promotor, entry.promotorActivo);
    if (entry.promotorCreadoDesde) promoterCreationDates.set(entry.promotor, entry.promotorCreadoDesde);
    if (entry.promotorInactivoDesde) promoterInactiveDates.set(entry.promotor, entry.promotorInactivoDesde);
  });
  dashboard.rows.forEach((row) => {
    if (row.promotorActivo !== undefined) promoterStatuses.set(row.promotor, row.promotorActivo);
    if (row.promotorCreadoDesde) promoterCreationDates.set(row.promotor, row.promotorCreadoDesde);
    if (row.promotorInactivoDesde) promoterInactiveDates.set(row.promotor, row.promotorInactivoDesde);
  });
  const canjeTotal = dashboard.rows.reduce((total, row) => total + row.canjesRealizados, 0);
  const byLocation = (key: 'region' | 'provincia') => {
    const grouped = new Map<string, number>();
    dashboard.rows.forEach((row) => {
      const name = key === 'region' ? regionDisplayName(row) : cityDisplayName(row);
      if (isMissingLocationLabel(name)) return;
      grouped.set(name, (grouped.get(name) ?? 0) + row.canjesRealizados);
    });
    return [...grouped.entries()].map(([name, canjes]) => ({ name, canjes })).sort((a, b) => b.canjes - a.canjes);
  };
  const evolution = [...dashboard.rows.reduce((grouped, row) => {
    grouped.set(row.fecha, (grouped.get(row.fecha) ?? 0) + row.canjesRealizados);
    return grouped;
  }, new Map<string, number>()).entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, canjes]) => ({ date, canjes }));
  return <section className="mt-4">
    <SectionTitle eyebrow="Gestión de campo" title="Promotoría y ventas con/sin canje" aside={<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px]"><span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400"><span className="h-2 w-2 rounded-full bg-emerald-500" />Activos</span><span className="inline-flex items-center gap-1.5 font-semibold text-slate-400 dark:text-slate-500"><span className="h-2 w-2 rounded-full bg-slate-400" />Inactivos</span></div>} />
    <div className="mb-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
      <CompactMetricCard label="Canjes realizados" value={formatNumber(canjeTotal)} />
      <CompactMetricCard label="Soles" value={formatMoney(dashboard.metrics.ingreso)} detail={<span>Con canje: {formatMoney(dashboard.metrics.ingresoConCanje)} · Sin canje: {formatMoney(dashboard.metrics.ingresoSinCanje)}</span>} />
      <CompactMetricCard label="Unidades" value={formatNumber(dashboard.metrics.unidades)} detail={<span>Con canje: {formatNumber(dashboard.metrics.unidadesConCanje)} · Sin canje: {formatNumber(dashboard.metrics.unidadesSinCanje)}</span>} />
      <CompactMetricCard label="Kilos movilizados" value={`${formatNumber(dashboard.metrics.peso, 1)} kg`} />
    </div>
    <div className="grid grid-cols-1 items-stretch gap-3 xl:grid-cols-3">
      <TopPromotersChart data={data.topPromoters} rows={dashboard.rows} promoterStatuses={promoterStatuses} onSelect={onSelect} />
      <PromotoriaDimensionChart title="Canjes realizados por región" data={byLocation('region')} rows={dashboard.rows} groupKey="region" onSelect={(name) => applyChartFilter('region', name)} />
      <PromotoriaDimensionChart title="Canjes realizados por ciudad" data={byLocation('provincia')} rows={dashboard.rows} groupKey="provincia" onSelect={(name) => applyChartFilter('provincia', name)} />
    </div>
    <PromotoriaEvolutionChart data={evolution} rows={dashboard.rows} onSelect={onSelectDate} />
    <PromoterMonthlyTable data={data.monthly} promoterStatuses={promoterStatuses} />
    <PromoterWeeklyTable data={data.weekly} rows={dashboard.rows} promoterStatuses={promoterStatuses} />
    <PromoterDailyTable data={data.daily} roster={roster} dates={data.dailyDates} dateRange={data.dateRange} promoterStatuses={promoterStatuses} promoterCreationDates={promoterCreationDates} promoterInactiveDates={promoterInactiveDates} />
  </section>;
}

function promoterNameColor(active: boolean | undefined) {
  if (active === true) return 'text-emerald-600 dark:text-emerald-400';
  if (active === false) return 'text-slate-400 dark:text-slate-500';
  return 'text-foreground';
}

function PromotoriaDimensionChart({ title, data, rows, groupKey, onSelect }: { title: string; data: { name: string; canjes: number }[]; rows: SalesRow[]; groupKey: 'region' | 'provincia'; onSelect: (name: string) => void }) {
  const breakdown = categoryBreakdown(data, rows, (row) => [{ name: groupKey === 'region' ? regionDisplayName(row) : cityDisplayName(row), value: row.canjesRealizados }], (item) => item.canjes);
  return <article className="panel h-full rounded-xl p-3.5 sm:p-4"><h3 className="font-display font-bold">{title}</h3><div className="mt-2"><CategoryLegend categories={breakdown.categories} /></div><div className="h-[220px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={breakdown.data} margin={{ top: 24, right: 12, left: 0, bottom: 24 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 9 }} /><YAxis tick={{ fontSize: 9 }} /><Tooltip content={<ChartTooltip />} />{categoryBars(breakdown.categories)}</BarChart></ResponsiveContainer></div></article>;
}

function PromotoriaEvolutionChart({ data, rows, onSelect }: { data: { date: string; canjes: number }[]; rows: SalesRow[]; onSelect: (date: string) => void }) {
  const breakdown = categoryBreakdown(data.map((item) => ({ ...item, name: item.date })), rows, (row) => [{ name: row.fecha, value: row.canjesRealizados }], (item) => item.canjes);
  return <article className="panel mt-4 rounded-xl p-3.5 sm:p-4"><h3 className="font-display font-bold">Evolución de canjes realizados</h3><p className="mt-1 text-[11px] text-muted-foreground">Seguimiento diario por categoría de cliente</p><div className="mt-2"><CategoryLegend categories={breakdown.categories} /></div><div className="h-[200px]"><ResponsiveContainer width="100%" height="100%"><LineChart data={breakdown.data} margin={{ top: 24, right: 16, left: 0, bottom: 12 }} onClick={(event: any) => { const date = event?.activePayload?.[0]?.payload?.date; if (date) onSelect(date); }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="date" tick={{ fontSize: 9 }} minTickGap={28} /><YAxis tick={{ fontSize: 9 }} /><Tooltip content={<ChartTooltip />} />{breakdown.categories.map((category) => <Line key={category} type="linear" dataKey={category} name={category} stroke={categoryColor(category)} strokeWidth={2} dot={{ r: 2 }} activeDot={{ r: 4, cursor: 'pointer' }} connectNulls={false} />)}</LineChart></ResponsiveContainer></div></article>;
}

function TopPromotersChart({ data, rows, promoterStatuses, onSelect }: { data: PromotoriaData['topPromoters']; rows: SalesRow[]; promoterStatuses: Map<string, boolean | undefined>; onSelect: (name: string) => void }) {
  const breakdown = categoryBreakdown(data.map((item) => ({ ...item, name: item.promotor })), rows, (row) => [{ name: row.promotor || 'Sin dato', value: row.canjesRealizados }], (item) => item.canjes);
  return <article className="panel h-full overflow-hidden rounded-xl" data-export-id="promotoria-top-promotores">
    <div className="p-3 pb-0 sm:p-4 sm:pb-0">
       <div className="flex items-start justify-between gap-3"><div><h3 className="font-display font-bold">Top 10 impulsadoras por canjes entregados</h3>
      <p className="mt-1 text-[11px] text-muted-foreground">Promotores con mayor cantidad de canjes entregados</p></div>
      <ElementExportActions targetId="promotoria-top-promotores" fileName="top-promotores-canjes" rows={breakdown.data} /></div>
      <div className="mt-2"><CategoryLegend categories={breakdown.categories} /></div>
      <div className="h-[220px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={breakdown.data} layout="vertical" margin={{ top: 18, right: 60, left: 28, bottom: 12 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.promotor; if (name) onSelect(name); }}>
            <CartesianGrid className="chart-grid" horizontal={false} />
            <XAxis type="number" axisLine={false} tickLine={false} allowDecimals={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} />
            <YAxis type="category" dataKey="promotor" axisLine={false} tickLine={false} width={105} tick={({ x, y, payload }: any) => <text x={x} y={y} dy={4} textAnchor="end" fill={promoterStatuses.get(String(payload?.value)) === false ? '#94a3b8' : promoterStatuses.get(String(payload?.value)) === true ? '#059669' : 'hsl(var(--foreground))'} fontSize={9}>{payload?.value}</text>} />
            <Tooltip content={<ChartTooltip />} />
            {categoryBars(breakdown.categories, { horizontal: true, maxBarSize: 38 })}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  </article>;
}

function PromoterMonthlyTable({ data, promoterStatuses }: { data: PromotoriaData['monthly']; promoterStatuses: Map<string, boolean | undefined> }) {
  const [selectedMonth, setSelectedMonth] = useState('all');
  const months = [...new Set(data.map((item) => item.mes))];
  const activeMonth = selectedMonth === 'all' || months.includes(selectedMonth) ? selectedMonth : 'all';
  const visibleData = activeMonth === 'all' ? data : data.filter((item) => item.mes === activeMonth);
  return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id="promotoria-mensual">
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
      <div><h3 className="font-display font-bold">Detalle mensual de cada promotor</h3>
       <p className="mt-1 text-[11px] text-muted-foreground">Ventas con y sin canje, unidades vendidas y kilos movilizados</p></div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <select aria-label="Filtrar detalle mensual por mes" value={activeMonth} onChange={(event) => setSelectedMonth(event.target.value)} className="h-8 max-w-[150px] rounded-md border border-border bg-background px-2 text-[10px] font-semibold capitalize text-foreground">
          <option value="all">Todos los meses</option>
          {months.map((month) => <option key={month} value={month}>{month}</option>)}
        </select>
        <ElementExportActions targetId="promotoria-mensual" fileName="promotores-mensual" rows={visibleData} />
      </div>
    </div>
    <div className="scrollbar-thin max-h-[360px] overflow-auto">
       <table className="w-full min-w-[1080px] text-left text-[11px]">
          <thead className="sticky top-0 z-20 bg-secondary text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Promotor</th><th className="px-4 py-2.5">Mes</th><th className="px-4 py-2.5 text-right">Venta con canje</th><th className="px-4 py-2.5 text-right">Venta sin canje</th><th className="px-4 py-2.5 text-right">Venta total</th><th className="px-4 py-2.5 text-right">Unidades con canje</th><th className="px-4 py-2.5 text-right">Unidades sin canje</th><th className="px-4 py-2.5 text-right">Unidades totales</th><th className="px-4 py-2.5 text-right">Kilos</th></tr></thead>
          <tbody className="divide-y divide-border/40">{visibleData.map((item, index) => <tr key={`${item.promotor}-${item.mes}-${index}`} className="transition-colors hover:bg-primary/[0.035]"><td className={`px-4 py-2.5 font-semibold ${promoterNameColor(promoterStatuses.get(item.promotor))}`}>{item.promotor}</td><td className="px-4 py-2.5 capitalize">{item.mes}</td><td className="px-4 py-2.5 text-right font-data font-semibold text-primary">{formatMoney(item.ventaConCanje)}</td><td className="px-4 py-2.5 text-right font-data">{formatMoney(item.ventaSinCanje)}</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatMoney(item.venta)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.unidadesConCanje)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.unidadesSinCanje)}</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(item.unidades)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.kilos, 1)}</td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function PromoterWeeklyTable({ data, rows, promoterStatuses }: { data: PromotoriaData['weekly']; rows: SalesRow[]; promoterStatuses: Map<string, boolean | undefined> }) {
  const [selectedMonth, setSelectedMonth] = useState('all');
  const months = [...new Set(rows.map((row) => row.fecha.slice(0, 7)).filter(Boolean))].sort().reverse();
  const activeMonth = selectedMonth === 'all' || months.includes(selectedMonth) ? selectedMonth : 'all';
  const monthLabel = (month: string) => new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T12:00:00Z`));
  const monthRows = activeMonth === 'all' ? rows : rows.filter((row) => row.fecha.startsWith(activeMonth));
  const monthWeekKeys = [...new Set(monthRows.map((row) => weekStart(row.fecha)).filter(Boolean))].sort();
  const selectedMonthBounds = activeMonth === 'all' ? null : {
    start: `${activeMonth}-01`,
    end: `${activeMonth}-${String(new Date(Date.UTC(Number(activeMonth.slice(0, 4)), Number(activeMonth.slice(5, 7)), 0)).getUTCDate()).padStart(2, '0')}`,
  };
  const weekRangeLabel = (week: string) => {
    if (!selectedMonthBounds) return data[0]?.weeks.find((item) => item.key === week)?.label ?? week;
    const weekStartDate = new Date(`${week}T12:00:00Z`);
    const weekEndDate = new Date(weekStartDate);
    weekEndDate.setUTCDate(weekEndDate.getUTCDate() + 6);
    const monthStartDate = new Date(`${selectedMonthBounds.start}T12:00:00Z`);
    const monthEndDate = new Date(`${selectedMonthBounds.end}T12:00:00Z`);
    const visibleStart = weekStartDate < monthStartDate ? monthStartDate : weekStartDate;
    const visibleEnd = weekEndDate > monthEndDate ? monthEndDate : weekEndDate;
    const format = (date: Date) => new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(date).replace('.', '');
    return `${format(visibleStart)} – ${format(visibleEnd)}`;
  };
  const weeklyData: PromotoriaData['weekly'] = activeMonth === 'all'
    ? data
    : [...new Set(monthRows.map((row) => row.promotor || 'Sin dato'))].sort().map((promotor) => ({
      promotor,
      weeks: monthWeekKeys.map((key) => ({
        key,
        label: weekRangeLabel(key),
        canjes: monthRows.filter((row) => (row.promotor || 'Sin dato') === promotor && weekStart(row.fecha) === key).reduce((sum, row) => sum + row.canjesRealizados, 0),
      })),
    }));
  const weeks = weeklyData[0]?.weeks ?? [];
  const breakdownFor = (item: PromotoriaData['weekly'][number]) => categoryBreakdown(item.weeks.map((week) => ({ ...week, name: week.key })), monthRows.filter((row) => (row.promotor || 'Sin dato') === item.promotor), (row) => [{ name: weekStart(row.fecha), value: row.canjesRealizados }], (week) => week.canjes);
  const exportRows = weeklyData.flatMap((item) => {
    const breakdown = breakdownFor(item);
    return breakdown.categories.map((category) => Object.fromEntries([['Promotor', item.promotor], ['Categoría', category], ...breakdown.data.map((week) => [week.label, week[category] ?? 0])]));
  });
  return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id="promotoria-semanal">
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
      <div><h3 className="font-display font-bold">Detalle semanal por promotor</h3>
       <p className="mt-1 text-[11px] text-muted-foreground">{activeMonth === 'all' ? 'Canjes entregados y tendencia lineal de las tres últimas semanas' : `Canjes entregados por semana · ${monthLabel(activeMonth)}`}</p></div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <select aria-label="Filtrar detalle semanal por mes" value={activeMonth} onChange={(event) => setSelectedMonth(event.target.value)} className="h-8 max-w-[150px] rounded-md border border-border bg-background px-2 text-[10px] font-semibold capitalize text-foreground">
          <option value="all">Todos los meses</option>
          {months.map((month) => <option key={month} value={month}>{monthLabel(month)}</option>)}
        </select>
        <ElementExportActions targetId="promotoria-semanal" fileName="promotores-semanal" rows={exportRows} />
      </div>
    </div>
     <div className="scrollbar-thin max-h-[360px] overflow-auto">
      <table className="w-full min-w-[820px] text-left text-[11px]">
          <thead className="sticky top-0 z-20 bg-secondary text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Promotor</th>{weeks.map((week) => <th key={week.key} className="px-4 py-2.5 text-right">{week.label}</th>)}<th className="px-4 py-2.5 text-center">{activeMonth === 'all' ? 'Tendencia 3 semanas' : 'Tendencia del mes'}</th></tr></thead>
         <tbody className="divide-y divide-border/40">{weeklyData.map((item) => {
          const breakdown = breakdownFor(item);
          return <tr key={item.promotor} className="transition-colors hover:bg-primary/[0.035]"><td className={`px-4 py-2.5 font-semibold ${promoterNameColor(promoterStatuses.get(item.promotor))}`}>{item.promotor}<div className="mt-1"><CategoryLegend categories={breakdown.categories} /></div></td>{item.weeks.map((week) => <td key={week.key} className="px-4 py-2.5 text-right font-data">{formatNumber(week.canjes)}</td>)}<td className="px-4 py-2"><PromoterMiniTrend data={breakdown.data} categories={breakdown.categories} /></td></tr>;
        })}</tbody>
      </table>
    </div>
  </article>;
}

function PromoterMiniTrend({ data, categories }: { data: CategoryPoint<{ name: string; key: string; label: string; canjes: number }>[]; categories: string[] }) {
  const width = 160;
  const height = 44;
  const padding = 7;
  const maximum = Math.max(1, ...data.map((item) => item.canjes));
  return <svg viewBox={`0 0 ${width} ${height}`} className="mx-auto h-11 w-40" role="img" aria-label={`Tendencia de canjes por categoría: ${categories.join(', ')}`}>
    <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="hsl(var(--border))" strokeWidth="1" />
    {categories.map((category) => {
      const points = data.map((item, index) => ({
        x: padding + index * ((width - padding * 2) / Math.max(1, data.length - 1)),
        y: height - padding - Number(item[category] ?? 0) / maximum * (height - padding * 2),
        label: item.label,
        value: Number(item[category] ?? 0),
      }));
      return <g key={category}>
        <polyline points={points.map((point) => `${point.x},${point.y}`).join(' ')} fill="none" stroke={categoryColor(category)} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point) => <circle key={point.label} cx={point.x} cy={point.y} r="3" fill={categoryColor(category)}><title>{`${category} · ${point.label}: ${formatNumber(point.value)} canjes`}</title></circle>)}
      </g>;
    })}
  </svg>;
}

function PromoterDailyTable({ data, roster, dates, dateRange, promoterStatuses, promoterCreationDates, promoterInactiveDates }: { data: PromotoriaData['daily']; roster: PromoterRosterEntry[]; dates: PromotoriaData['dailyDates']; dateRange: PromotoriaData['dateRange']; promoterStatuses: Map<string, boolean | undefined>; promoterCreationDates: Map<string, string>; promoterInactiveDates: Map<string, string> }) {
  const [metric, setMetric] = useState<'canjes' | 'soles' | 'unidades'>('canjes');
  const [selectedMonth, setSelectedMonth] = useState('all');
  const isMoney = metric === 'soles';
  const isUnits = metric === 'unidades';
  const metricLabel = isMoney ? 'Ventas en soles' : isUnits ? 'Ventas en unidades' : 'Canjes entregados';
  const months = [...new Set(data.flatMap((item) => Object.keys(item.canjesPorFecha).map((date) => date.slice(0, 7))))].sort();
  const activeMonth = selectedMonth === 'all' || months.includes(selectedMonth) ? selectedMonth : 'all';
  const monthLabel = (month: string) => new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T12:00:00Z`));
  const visibleDates = activeMonth === 'all' ? dates : dates.filter((date) => date.date.startsWith(activeMonth));
  const [search, setSearch] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [salesFilter, setSalesFilter] = useState<'all' | 'with' | 'without'>('all');
  // Une los promotores con ventas con todos los usuarios creados en el app (sin ventas = fila en cero).
  const allPromoters = useMemo(() => {
    const withSales = new Set(data.map((item) => item.promotor));
    const missing = roster
      .filter((entry) => !withSales.has(entry.promotor))
      .map((entry): PromotoriaData['daily'][number] => ({
        promotor: entry.promotor,
        ciudad: cityDisplayName({ provincia: entry.provincia, categoriaCliente: '' }) || 'Sin dato',
        categoria: entry.rolPromotor || 'Sin dato',
        mercado: entry.mercado || 'Sin dato',
        registrosPorFecha: {}, canjesPorFecha: {}, totalCanjes: 0, solesPorFecha: {}, totalSoles: 0, unidadesPorFecha: {}, totalUnidades: 0,
      }));
    return [...data, ...missing].sort((left, right) => left.ciudad.localeCompare(right.ciudad) || left.categoria.localeCompare(right.categoria) || left.mercado.localeCompare(right.mercado) || left.promotor.localeCompare(right.promotor));
  }, [data, roster]);
  const normalizeText = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const cityOptions = [...new Set(allPromoters.map((item) => item.ciudad))].sort((a, b) => a.localeCompare(b));
  const categoryOptions = [...new Set(allPromoters.map((item) => item.categoria))].sort((a, b) => a.localeCompare(b));
  const searchTerms = normalizeText(search).split(/\s+/).filter(Boolean);
  const hasLocalFilters = Boolean(search || cityFilter || categoryFilter || statusFilter !== 'all' || salesFilter !== 'all');
  const clearLocalFilters = () => { setSearch(''); setCityFilter(''); setCategoryFilter(''); setStatusFilter('all'); setSalesFilter('all'); };
  const withTotals = allPromoters.map((item) => {
    const totalCanjes = visibleDates.reduce((sum, date) => sum + (item.canjesPorFecha[date.date] ?? 0), 0);
    const totalSoles = visibleDates.reduce((sum, date) => sum + (item.solesPorFecha[date.date] ?? 0), 0);
    const totalUnidades = visibleDates.reduce((sum, date) => sum + (item.unidadesPorFecha[date.date] ?? 0), 0);
    return { ...item, totalCanjes, totalSoles, totalUnidades };
  });
  const tableData = withTotals.filter((item) => {
    const hasActivity = item.totalCanjes > 0 || item.totalSoles > 0 || item.totalUnidades > 0;
    if (salesFilter === 'with' && !hasActivity) return false;
    if (salesFilter === 'without' && hasActivity) return false;
    if (cityFilter && item.ciudad !== cityFilter) return false;
    if (categoryFilter && item.categoria !== categoryFilter) return false;
    const status = promoterStatuses.get(item.promotor);
    if (statusFilter === 'active' && status === false) return false;
    if (statusFilter === 'inactive' && status !== false) return false;
    if (searchTerms.length) {
      const haystack = normalizeText(`${item.promotor} ${item.mercado} ${item.ciudad} ${item.categoria}`);
      if (!searchTerms.every((term) => haystack.includes(term))) return false;
    }
    return true;
  });
  const valueForDate = (item: PromotoriaData['daily'][number], date: string) => isMoney ? item.solesPorFecha[date] ?? 0 : isUnits ? item.unidadesPorFecha[date] ?? 0 : item.canjesPorFecha[date] ?? 0;
  const totalForItem = (item: typeof tableData[number]) => isMoney ? item.totalSoles : isUnits ? item.totalUnidades : item.totalCanjes;
  const visibleRange = visibleDates.length
    ? { from: visibleDates[0].date, to: visibleDates[visibleDates.length - 1].date }
    : dateRange;
  const exportRows = tableData.map((item) => Object.fromEntries([
    ['Ciudad', item.ciudad],
    ['Categoría', item.categoria],
    ['Mercado', item.mercado],
    ['Promotor', item.promotor],
    ...visibleDates.map((date) => [date.date, isMoney ? formatMoney(valueForDate(item, date.date)) : valueForDate(item, date.date)]),
    ['Total', isMoney ? formatMoney(totalForItem(item)) : totalForItem(item)],
  ]));
  return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id="promotoria-diario">
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
       <div><h3 className="font-display font-bold">Resumen diario por promotor</h3>
        <p className="mt-1 text-[11px] text-muted-foreground">{metricLabel} por día, ciudad, categoría y vendedor · {visibleRange.from || 'sin fecha'} — {visibleRange.to || 'sin fecha'}</p></div>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <select aria-label="Filtrar resumen diario por mes" value={activeMonth} onChange={(event) => setSelectedMonth(event.target.value)} className="h-8 max-w-[150px] rounded-md border border-border bg-background px-2 text-[10px] font-semibold capitalize text-foreground">
          <option value="all">Todos los meses</option>
          {months.map((month) => <option key={month} value={month}>{monthLabel(month)}</option>)}
        </select>
        <div className="flex rounded-lg border border-border bg-background p-0.5" role="group" aria-label="Métrica del resumen diario">
           <button type="button" onClick={() => setMetric('canjes')} className={`rounded-md px-2.5 py-1.5 text-[10px] font-bold transition-colors ${metric === 'canjes' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>Canjes</button>
          <button type="button" onClick={() => setMetric('soles')} className={`rounded-md px-2.5 py-1.5 text-[10px] font-bold transition-colors ${isMoney ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>Ventas S/</button>
           <button type="button" onClick={() => setMetric('unidades')} className={`rounded-md px-2.5 py-1.5 text-[10px] font-bold transition-colors ${isUnits ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}>Ventas Und.</button>
        </div>
        <span className="inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[9px] font-semibold text-muted-foreground">
          <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-black" />Antes del alta / desde la baja</span>
          <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#a8d08d]" />Con venta</span>
          <span className="inline-flex items-center gap-1"><span className="h-3 w-3 rounded-sm bg-[#d9d9d9]" />Sin venta</span>
        </span>
        <ElementExportActions targetId="promotoria-diario" fileName={`promotores-diario-${metric}`} rows={exportRows} />
      </div>
    </div>
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-secondary/30 px-3.5 py-2.5 sm:px-4">
      <div className="relative min-w-[220px] flex-1 sm:max-w-[320px]">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar usuario, mercado o ciudad…" aria-label="Buscar en el resumen diario por promotor" className="h-8 w-full rounded-md border border-border bg-background pl-8 pr-2 text-[11px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40" />
      </div>
      <select aria-label="Filtrar por ciudad" value={cityFilter} onChange={(event) => setCityFilter(event.target.value)} className="h-8 max-w-[170px] rounded-md border border-border bg-background px-2 text-[10px] font-semibold text-foreground">
        <option value="">Todas las ciudades</option>
        {cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}
      </select>
      <select aria-label="Filtrar por categoría" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="h-8 max-w-[190px] rounded-md border border-border bg-background px-2 text-[10px] font-semibold text-foreground">
        <option value="">Todas las categorías</option>
        {categoryOptions.map((category) => <option key={category} value={category}>{category}</option>)}
      </select>
      <select aria-label="Filtrar por estado del usuario" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)} className="h-8 rounded-md border border-border bg-background px-2 text-[10px] font-semibold text-foreground">
        <option value="all">Activos e inactivos</option>
        <option value="active">Solo activos</option>
        <option value="inactive">Solo inactivos</option>
      </select>
      <select aria-label="Filtrar por ventas" value={salesFilter} onChange={(event) => setSalesFilter(event.target.value as typeof salesFilter)} className="h-8 rounded-md border border-border bg-background px-2 text-[10px] font-semibold text-foreground">
        <option value="all">Con y sin ventas</option>
        <option value="with">Solo con ventas</option>
        <option value="without">Solo sin ventas</option>
      </select>
      {hasLocalFilters && <button type="button" onClick={clearLocalFilters} className="h-8 rounded-md px-2.5 text-[10px] font-bold text-primary hover:bg-primary/10">Limpiar filtros</button>}
      <span className="ml-auto text-[10px] font-semibold text-muted-foreground">{formatNumber(tableData.length)} de {formatNumber(withTotals.length)} usuarios</span>
    </div>
    <div className="scrollbar-thin max-h-[620px] overflow-auto">
      <table className="w-max min-w-max border-separate border-spacing-0 text-left text-[11px]">
        <thead className="sticky top-0 z-20 bg-secondary text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
          <tr>
            <th className="sticky left-0 z-30 min-w-[120px] border-b border-r border-border bg-secondary px-3 py-2">Ciudad</th>
            <th className="sticky left-[120px] z-30 min-w-[160px] border-b border-r border-border bg-secondary px-3 py-2">Categoría</th>
            <th className="sticky left-[280px] z-30 min-w-[180px] border-b border-r border-border bg-secondary px-3 py-2">Mercado</th>
            <th className="sticky left-[460px] z-30 min-w-[240px] border-b border-r border-border bg-secondary px-3 py-2">Nombre de usuario</th>
            {visibleDates.map((date) => <th key={date.date} title={date.date} className="min-w-[46px] border-b border-r border-border px-1 py-2 text-center"><span className="block font-data text-[10px] font-bold text-foreground">{date.day}</span><span className="mt-0.5 block text-[8px] font-semibold">{date.weekday}</span></th>)}
            <th className="sticky right-0 z-30 min-w-[70px] border-b border-l border-border bg-secondary px-3 py-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody>{tableData.map((item) => <tr key={`${item.ciudad}-${item.categoria}-${item.mercado}-${item.promotor}`} className="group">
          <td className="sticky left-0 z-10 border-b border-r border-border/50 bg-card px-3 py-2 font-semibold group-hover:bg-secondary">{item.ciudad}</td>
          <td className="sticky left-[120px] z-10 border-b border-r border-border/50 bg-card px-3 py-2 group-hover:bg-secondary">{item.categoria}</td>
          <td className="sticky left-[280px] z-10 border-b border-r border-border/50 bg-card px-3 py-2 group-hover:bg-secondary">{item.mercado}</td>
          <td className={`sticky left-[460px] z-10 border-b border-r border-border/50 bg-card px-3 py-2 font-semibold group-hover:bg-secondary ${promoterNameColor(promoterStatuses.get(item.promotor))}`}>{item.promotor}</td>
          {visibleDates.map((date) => {
             const value = valueForDate(item, date.date);
            const hasSale = (item.registrosPorFecha[date.date] ?? 0) > 0;
            const createdSince = promoterCreationDates.get(item.promotor);
            const inactiveSince = promoterInactiveDates.get(item.promotor);
            const beforeCreation = createdSince != null && date.date < createdSince;
            const afterInactivation = promoterStatuses.get(item.promotor) === false && inactiveSince != null && date.date >= inactiveSince;
            const outsideEmployment = beforeCreation || afterInactivation;
            const cellState = beforeCreation ? 'Antes de la creación' : afterInactivation ? 'Desde la baja' : hasSale ? 'Con venta' : 'Sin venta';
            return <td key={date.date} title={`${date.date} · ${cellState}: ${isMoney ? formatMoney(value) : `${formatNumber(value)} ${isUnits ? 'unidades vendidas' : 'canjes entregados'}`}`} className={`border-b border-r border-border/50 px-1 py-2 text-center font-data font-bold ${outsideEmployment ? 'text-white' : 'text-slate-900'}`} style={{ backgroundColor: outsideEmployment ? '#000000' : hasSale ? '#a8d08d' : '#d9d9d9' }}>{isMoney ? formatMoney(value) : formatNumber(value)}</td>;
          })}
            <td className="sticky right-0 z-10 border-b border-l border-border/50 bg-card px-3 py-2 text-right font-data font-bold group-hover:bg-secondary">{isMoney ? formatMoney(item.totalSoles) : formatNumber(isUnits ? item.totalUnidades : item.totalCanjes)}</td>
        </tr>)}
          {!tableData.length && <tr><td colSpan={visibleDates.length + 5} className="px-4 py-8 text-center text-[11px] text-muted-foreground">No hay usuarios que coincidan con la búsqueda o los filtros.</td></tr>}</tbody>
      </table>
    </div>
  </article>;
}

function MechanicsPanel({ data, rows, onSelect }: { data: MechanicsSummary[]; rows: SalesRow[]; onSelect: (name: string) => void }) {
  const { data: chartData, categories } = categoryBreakdown(data, rows, (row) => [{ name: getMechanicName(row), value: row.numeroCanjes }], (item) => item.canjes);
  return <article className="panel overflow-hidden rounded-xl" data-export-id="resumen-mecanicas" data-chart-title="Resultados por mecánica" data-chart-data-count={data.length}>
    <div className="p-3 pb-0 sm:p-4 sm:pb-0">
      <div className="flex items-start justify-between gap-3"><div><h3 className="font-display font-bold">Resultados por mecánica</h3><p className="mt-1 text-[11px] text-muted-foreground">Canjes registrados por categoría de cliente</p></div><ElementExportActions targetId="resumen-mecanicas" fileName="resultados-mecanicas" rows={chartData.map(({ registros: _registros, ...item }) => item)} /></div>
      <div className="mt-2"><CategoryLegend categories={categories} /></div>
       <div className="h-[200px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} margin={{ top: 24, right: 10, left: 0, bottom: 0 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} interval={0} tickFormatter={(value) => String(value).split(' — ')[0]} /><YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} /><Tooltip content={<ChartTooltip />} />{categoryBars(categories)}</BarChart></ResponsiveContainer></div>
    </div>
    <div className="scrollbar-thin overflow-x-auto border-t border-border"><table className="w-full min-w-[720px] text-left text-[11px]"><thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Mecánica</th><th className="px-4 py-2.5 text-right">Canjes registrados</th>{categories.map((category) => <th key={category} className="px-3 py-2.5 text-right" style={{ color: categoryColor(category) }}>{category}</th>)}<th className="px-4 py-2.5 text-right">Canjes entregados</th><th className="px-4 py-2.5 text-right">Unidades</th></tr></thead><tbody className="divide-y divide-border/40">{chartData.map((item) => <tr key={item.name}><td className="px-4 py-2.5 font-semibold">{item.name}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.canjes)}</td>{categories.map((category) => <td key={category} className="px-3 py-2.5 text-right font-data">{formatNumber(Number(item[category] ?? 0))}</td>)}<td className="px-4 py-2.5 text-right font-data">{formatNumber(item.canjesRealizados)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.unidades)}</td></tr>)}</tbody></table></div>
  </article>;
}

function BrandPiePanel({ data, onSelect }: { data: CommercialSummary[]; onSelect: (name: string) => void }) {
  const totalIngreso = data.reduce((sum, item) => sum + item.ingreso, 0);
  const totalUnidades = data.reduce((sum, item) => sum + item.unidades, 0);
  const colors = ['#6fcfc2', '#4968a0', '#ee8062', '#d5a638', '#9362a0'];
  const renderPie = (dataKey: 'ingreso' | 'unidades', label: string, money: boolean) => (
    <div className="min-w-0">
      <p className="mb-1 text-center text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <div className="h-[145px] w-full"><ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey={dataKey} nameKey="name" name={label} outerRadius={60} paddingAngle={1} isAnimationActive={false} onClick={(item: any) => item?.name && onSelect(item.name)}>
            {data.map((item, index) => <Cell key={item.name} fill={colors[index % colors.length]} cursor="pointer" />)}
          </Pie>
          <Tooltip content={<ChartTooltip money={money} />} />
        </PieChart>
      </ResponsiveContainer></div>
    </div>
  );
  return <article className="panel overflow-hidden rounded-xl" data-export-id="resumen-marcas" data-chart-title="Marcas" data-chart-data-count={data.length}>
    <div className="p-3 pb-0 sm:p-4 sm:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div><h3 className="font-display font-bold">Marcas</h3><p className="mt-1 text-[11px] text-muted-foreground">Soles y unidades por marca</p></div>
        <ElementExportActions targetId="resumen-marcas" fileName="participacion-marcas" rows={data.map(({ registros: _registros, ...item }) => item)} />
      </div>
      <div className="grid grid-cols-2 gap-1 px-2 pt-2">{renderPie('ingreso', 'Soles', true)}{renderPie('unidades', 'Unidades', false)}</div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 border-t border-border px-3 py-2.5">
        {data.map((item, index) => (
          <button key={item.name} type="button" onClick={() => onSelect(item.name)} className="flex min-w-0 items-start gap-1.5 rounded text-left text-[9px] leading-tight text-muted-foreground hover:text-foreground">
            <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} />
            <span className="min-w-0 break-words">{item.name}</span>
          </button>
        ))}
      </div>
    </div>
    <div className="scrollbar-thin h-[220px] overflow-auto border-t border-border" role="region" aria-label="Resumen de marcas" tabIndex={0}>
      <table className="w-full min-w-[680px] text-left text-[11px]">
        <thead className="sticky top-0 z-20 bg-secondary text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Marca</th><th className="px-4 py-2.5 text-right">Soles</th><th className="px-4 py-2.5 text-right">%Soles</th><th className="px-4 py-2.5 text-right">Unidades</th><th className="px-4 py-2.5 text-right">% Und</th></tr></thead>
        <tbody className="divide-y divide-border/40">{data.map((item) => <tr key={item.name}><td className="px-4 py-2.5 font-semibold">{item.name}</td><td className="px-4 py-2.5 text-right font-data">{formatMoney(item.ingreso)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(totalIngreso ? item.ingreso / totalIngreso * 100 : 0, 1)}%</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.unidades)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(totalUnidades ? item.unidades / totalUnidades * 100 : 0, 1)}%</td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function PresentationUnitsPanel({ data }: { data: ReturnType<typeof deriveDashboard>['presentations'] }) {
  const exportRows = data.map(({ name, unidades, registros }) => ({
    Presentación: name,
    'Unidades identificables': unidades,
    'Ventas identificables': registros,
  }));

  return <article className="panel overflow-hidden rounded-xl" data-export-id="resumen-presentaciones" data-chart-title="Unidades por presentación" data-chart-data-count={data.length} data-testid="presentation-units-chart">
    <div className="p-3 pb-0 sm:p-4 sm:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div><h3 className="font-display font-bold">Unidades por presentación</h3><p className="mt-1 text-[11px] text-muted-foreground">Empaque explícito; si falta: TODINNO → CAJA · COSTA/PASQUALINO → BOLSA</p></div>
        <ElementExportActions targetId="resumen-presentaciones" fileName="unidades-por-presentacion" rows={exportRows} />
      </div>
      <div className="h-[200px] w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 18, right: 10, left: -12, bottom: 0 }}>
            <CartesianGrid className="chart-grid" vertical={false} />
            <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} />
            <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} tickFormatter={(value) => formatNumber(Number(value))} />
            <Tooltip content={<ChartTooltip />} />
            <Bar dataKey="unidades" name="Unidades vendidas" fill="hsl(var(--chart-1))" radius={[5, 5, 0, 0]} maxBarSize={50} isAnimationActive={false}>
              <LabelList dataKey="unidades" position="top" formatter={(value: unknown) => formatNumber(Number(value))} style={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
    <div className="grid grid-cols-3 divide-x divide-border border-t border-border">
      {data.map((item) => <div key={item.name} data-testid={`presentation-value-${item.name.toLowerCase()}`} className="px-2 py-2 text-center">
        <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-muted-foreground">{item.name}</p>
        <p className="mt-1 font-data text-sm font-bold">{formatNumber(item.unidades)} <span className="text-[9px] font-medium text-muted-foreground">unid.</span></p>
      </div>)}
    </div>
  </article>;
}

function BasicSummaryTable({ data, categories, money, valueLabel = 'Unidades', scrollable = false }: { data: CategoryPoint<CommercialSummary>[]; categories: string[]; money?: boolean; valueLabel?: string; scrollable?: boolean }) {
  const totalIngreso = data.reduce((sum, item) => sum + item.ingreso, 0);
  const totalUnidades = data.reduce((sum, item) => sum + item.unidades, 0);
  return <div className={`scrollbar-thin border-t border-border ${scrollable ? 'h-[220px] overflow-auto' : 'overflow-x-auto'}`} role={scrollable ? 'region' : undefined} aria-label={scrollable ? 'Detalle resumido por segmento' : undefined} tabIndex={scrollable ? 0 : undefined}><table className="w-full min-w-[720px] text-left text-[11px]"><thead className={`${scrollable ? 'sticky top-0 z-20 bg-secondary' : 'bg-secondary/55'} text-[10px] uppercase tracking-[0.1em] text-muted-foreground`}><tr><th className="px-4 py-2.5">Segmento</th>{money && <th className="px-4 py-2.5 text-right">Soles</th>}<th className="px-4 py-2.5 text-right">{valueLabel}</th>{categories.map((category) => <th key={category} className="whitespace-nowrap px-3 py-2.5 text-right" style={{ color: categoryColor(category) }}>{category === UNATTRIBUTED_CATEGORY ? 'Sin categoría' : category}</th>)}{money && <th className="px-4 py-2.5 text-right">%Soles</th>}<th className="px-4 py-2.5 text-right">% Und</th></tr></thead><tbody className="divide-y divide-border/40">{data.map((item) => <tr key={item.name}><td className="px-4 py-2.5 font-semibold">{item.name}</td>{money && <td className="px-4 py-2.5 text-right font-data">{formatMoney(item.ingreso)}</td>}<td className="px-4 py-2.5 text-right font-data">{formatNumber(item.unidades)}</td>{categories.map((category) => <td key={category} className="px-3 py-2.5 text-right font-data">{money ? formatMoney(Number(item[category] ?? 0)) : formatNumber(Number(item[category] ?? 0))}</td>)}{money && <td className="px-4 py-2.5 text-right font-data">{formatNumber(totalIngreso ? item.ingreso / totalIngreso * 100 : 0, 1)}%</td>}<td className="px-4 py-2.5 text-right font-data">{formatNumber(totalUnidades ? item.unidades / totalUnidades * 100 : 0, 1)}%</td></tr>)}</tbody></table></div>;
}

function HorizontalSummaryBars({ data, categories, metric, onSelect, money, valueLabel }: { data: CategoryPoint<CommercialSummary>[]; categories: string[]; metric: 'ingreso' | 'unidades'; onSelect: (name: string) => void; money?: boolean; valueLabel: string }) {
  const maxValue = Math.max(1, ...data.map((item) => item[metric]));
  if (!data.length) return <div className="flex h-[200px] items-center justify-center text-xs text-muted-foreground">Sin datos para mostrar</div>;
  return <div role="list" aria-label={`${valueLabel} por segmento`} style={{ height: Math.max(200, Math.min(320, data.length * 23)) }} className="flex h-[200px] flex-col justify-center gap-1 overflow-y-auto px-1 py-1">
    {data.map((item) => {
      const value = item[metric];
      return <button
        key={item.name}
        type="button"
        role="listitem"
        title={`${item.name}: ${money ? formatMoney(value) : formatNumber(value)}`}
        aria-label={`${item.name}: ${money ? formatMoney(value) : formatNumber(value)} ${valueLabel}`}
        onClick={() => onSelect(item.name)}
        className="grid min-h-[18px] min-w-0 grid-cols-[minmax(74px,104px)_minmax(0,1fr)_auto] items-center gap-2 rounded px-1 text-left hover:bg-primary/[0.04]"
      >
        <span className="truncate text-[9px] font-medium text-muted-foreground" title={item.name}>{item.name}</span>
        <span className="flex h-3 overflow-hidden rounded-full bg-secondary/75">
          {categories.map((category) => <span key={category} className="block h-full" style={{ width: `${Math.min(100, Number(item[category] ?? 0) / maxValue * 100)}%`, backgroundColor: categoryColor(category) }} title={`${category}: ${money ? formatMoney(Number(item[category] ?? 0)) : formatNumber(Number(item[category] ?? 0))}`} />)}
        </span>
        <span className="whitespace-nowrap text-right font-data text-[9px] font-semibold text-foreground">{money ? formatMoney(value) : formatNumber(value)}</span>
      </button>;
    })}
  </div>;
}

function SummaryPanel({ title, subtitle, data, metric, categoryRows, categoryKey, categoryMetric, unattributed = false, onSelect, money, valueLabel = 'Unidades', horizontalBars = false, scrollTable = false }: { title: string; subtitle: string; data: CommercialSummary[]; metric: 'ingreso' | 'unidades'; categoryRows: SalesRow[]; categoryKey: 'region' | 'provincia' | 'mercado' | 'producto'; categoryMetric: 'ingresoTotal' | 'canjesRealizados'; unattributed?: boolean; onSelect: (name: string) => void; money?: boolean; valueLabel?: string; horizontalBars?: boolean; scrollTable?: boolean }) {
  const targetId = `resumen-${title.toLowerCase().replaceAll(' ', '-').replaceAll('/', '-')}`;
  const { data: chartData, categories } = categoryBreakdown(data, categoryRows, (row) => [{ name: categoryKey === 'region' ? regionDisplayName(row) : categoryKey === 'provincia' ? cityDisplayName(row) : String(row[categoryKey] ?? '').trim(), value: row[categoryMetric] }], (item) => item[metric], unattributed);
  return <article className="panel overflow-hidden rounded-xl" data-export-id={targetId} data-chart-title={title} data-chart-data-count={data.length}>
    <div className="p-3 pb-0 sm:p-4 sm:pb-0">
      <div className="flex items-start justify-between gap-3"><div><h3 className="font-display font-bold">{title}</h3><p className="mt-1 text-[11px] text-muted-foreground">{subtitle}</p></div><ElementExportActions targetId={targetId} fileName={targetId} rows={chartData.map(({ registros: _registros, ...item }) => item)} /></div>
      <div className="mt-2"><CategoryLegend categories={categories} /></div>
      {horizontalBars
         ? <HorizontalSummaryBars data={chartData} categories={categories} metric={metric} onSelect={onSelect} money={money} valueLabel={money ? 'Soles' : valueLabel} />
        : <div className="h-[200px] w-full">
          <ResponsiveContainer width="100%" height="100%">
             <BarChart data={chartData} margin={{ top: 24, right: 10, left: 0, bottom: 0 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}>
              <CartesianGrid className="chart-grid" vertical={false} />
              <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} interval={0} />
              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} tickFormatter={(value) => money ? `S/${Math.round(value / 1000)}k` : formatNumber(value)} />
               <Tooltip content={<ChartTooltip money={money} />} />
                 {categoryBars(categories, { money })}
            </BarChart>
          </ResponsiveContainer>
        </div>}
    </div>
    <BasicSummaryTable data={chartData} categories={categories} money={money} valueLabel={valueLabel} scrollable={scrollTable} />
  </article>;
}

type CitySalesMetric = 'peso' | 'ingreso' | 'unidades';

function CitySalesMetricPanel({ rows, onSelect }: { rows: SalesRow[]; onSelect: (name: string) => void }) {
  const [metric, setMetric] = useState<CitySalesMetric>('peso');
  const metricConfig: Record<CitySalesMetric, { label: string }> = {
    peso: { label: 'KILOS' },
    ingreso: { label: 'SOLES' },
    unidades: { label: 'UNIDADES' },
  };
  const data = useMemo(() => {
    const grouped = new Map<string, { name: string; peso: number; ingreso: number; unidades: number }>();
    rows.forEach((row) => {
      const name = cityDisplayName(row);
      if (isMissingLocationLabel(name)) return;
      const current = grouped.get(name) ?? { name, peso: 0, ingreso: 0, unidades: 0 };
      current.peso += row.peso;
      current.ingreso += row.ingresoTotal;
      current.unidades += row.unidadesTotales;
      grouped.set(name, current);
    });
    return [...grouped.values()].sort((left, right) => right[metric] - left[metric]);
  }, [metric, rows]);
  const { data: categoryData, categories } = categoryBreakdown(data, rows, (row) => [{
    name: cityDisplayName(row),
    value: metric === 'peso' ? row.peso : metric === 'ingreso' ? row.ingresoTotal : row.unidadesTotales,
  }], (item) => item[metric]);
  const chartHeight = Math.max(235, data.length * 32);
  const formatAxisValue = (value: number) => metric === 'ingreso'
    ? `S/${Math.round(value / 1000)}k`
    : formatNumber(value, metric === 'peso' ? 1 : 0);
  const exportRows = categoryData.map((item) => ({
    Ciudad: item.name,
    Kilos: item.peso,
    Soles: item.ingreso,
    Unidades: item.unidades,
    ...Object.fromEntries(categories.map((category) => [category, item[category] ?? 0])),
  }));
  const targetId = 'resumen-ventas-metricas-ciudad';

  return <article className="panel overflow-hidden rounded-xl lg:col-span-2" data-export-id={targetId}>
    <div className="p-3 pb-0 sm:p-4 sm:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-bold">Ventas por ciudad</h3>
          <p className="mt-1 text-[11px] text-muted-foreground">Selecciona la métrica para comparar el desempeño por ciudad</p>
        </div>
        <ElementExportActions targetId={targetId} fileName="ventas-metricas-por-ciudad" rows={exportRows} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Métrica de ventas por ciudad">
        {(Object.keys(metricConfig) as CitySalesMetric[]).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={metric === option}
            onClick={() => setMetric(option)}
            className={`rounded-lg px-3 py-1.5 text-[10px] font-bold tracking-[0.08em] transition-colors ${metric === option ? 'bg-primary text-primary-foreground shadow-sm' : 'border border-border bg-card text-muted-foreground hover:border-primary hover:text-primary'}`}
          >
            {metricConfig[option].label}
          </button>
        ))}
      </div>
      <div className="mt-2"><CategoryLegend categories={categories} /></div>
      <div className="max-h-[420px] w-full overflow-y-auto">
        <div style={{ height: chartHeight }} className="w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categoryData} layout="vertical" margin={{ top: 8, right: 92, left: 8, bottom: 8 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}>
              <CartesianGrid className="chart-grid" horizontal={false} />
              <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 9, fill: 'hsl(var(--foreground))' }} tickFormatter={formatAxisValue} />
              <YAxis type="category" dataKey="name" axisLine={false} tickLine={false} width={132} interval={0} tick={{ fontSize: 9, fill: 'hsl(var(--foreground))' }} />
              <Tooltip content={<ChartTooltip money={metric === 'ingreso'} decimals={metric === 'peso' ? 1 : 0} />} />
              {categoryBars(categories, { horizontal: true, money: metric === 'ingreso', decimals: metric === 'peso' ? 1 : 0, maxBarSize: 22 })}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  </article>;
}

function MarketDetailView({ dashboard, onSelect, applyChartFilter }: { dashboard: ReturnType<typeof deriveDashboard>; onSelect: (name: string) => void; applyChartFilter: (key: keyof FilterState, value: string) => void }) {
  const data = dashboard.marketDetails;
  const expectedLeads = dashboard.degustacionKardex.reduce((total, item) => total + item.degustacionUtilizada, 0);
  return <section className="mt-4">
    <p className="mb-2 text-sm font-semibold text-muted-foreground">Ventas y Canjes</p>
    <div className="mb-4 overflow-x-auto pb-1">
      <div className="grid min-w-[900px] grid-cols-6 gap-2">
        <CompactMetricCard label="Soles" value={formatMoney(dashboard.metrics.ingreso)} />
        <CompactMetricCard label="Unidades" value={formatNumber(dashboard.metrics.unidades)} />
        <CompactMetricCard label="Kilos vendidos" value={`${formatNumber(dashboard.metrics.peso, 1)} kg`} />
        <CompactMetricCard label="Transacciones" value={formatNumber(dashboard.metrics.registros)} />
        <CompactMetricCard label="Canjes registrados" value={formatNumber(dashboard.metrics.canjes)} accent="bg-chart-3/10 text-chart-3" />
        <CompactMetricCard label="Contactos" value={formatNumber(expectedLeads)} accent="bg-chart-2/10 text-chart-2" />
      </div>
    </div>
    <div className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
      <MarketRegionBarChart rows={dashboard.rows} metric="ingreso" onSelect={(name) => applyChartFilter('region', name)} />
      <MarketRegionBarChart rows={dashboard.rows} metric="canjes" onSelect={(name) => applyChartFilter('region', name)} />
    </div>
    <div className="mb-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
       <MarketRankingChart title="Top 10 de Ventas por Mercado" data={[...data].sort((a, b) => b.ingreso - a.ingreso).slice(0, 10)} rows={dashboard.rows} metric="ingreso" onSelect={onSelect} />
      <MarketRankingChart title="Top 10 de canjes por mercado" data={[...data].sort((a, b) => b.canjes - a.canjes).slice(0, 10)} rows={dashboard.rows} metric="canjes" onSelect={onSelect} />
    </div>
    <div>
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-2">
         <MarketDetailPanel rows={dashboard.rows} onSelect={onSelect} />
          <MarketClientTable rows={dashboard.rows} />
      </div>
    </div>
    <div className="mt-8 border-t border-border/70 pt-4">
      <div className="grid grid-cols-1 items-stretch gap-3 lg:grid-cols-2">
        <MarketCanjeTable data={data} onSelect={onSelect} />
        <MechanicsDetailTable rows={dashboard.rows} />
      </div>
    </div>
    <div className="mt-4">
      <CityMarketClientSalesTable rows={dashboard.rows} />
    </div>
    <div className="mt-4">
      <MarketClientSalesDetailTable rows={dashboard.rows} />
    </div>
  </section>;
}

function MarketCanjeTable({ data, onSelect }: { data: MarketDetailSummary[]; onSelect: (name: string) => void }) {
  const rows = [...data].sort((a, b) => b.canjes - a.canjes);
  const total = rows.reduce((sum, item) => sum + item.canjes, 0);
  const exportRows = rows.map((item) => ({ Ciudad: item.ciudad, Mercado: item.name, Canjes: item.canjes, '% Canjes': total ? item.canjes / total * 100 : 0, Unidades: item.unidades, Soles: item.ingreso }));
  return <article className="panel overflow-hidden rounded-xl" data-export-id="mercado-detalle-canjes">
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
      <div><h3 className="font-display font-bold">Tabla detallada de canjes por mercado</h3><p className="mt-1 text-[11px] text-muted-foreground">Ciudad, mercado, canjes registrados y participación</p></div>
      <ElementExportActions targetId="mercado-detalle-canjes" fileName="detalle-canjes-mercado" rows={exportRows} />
    </div>
    <div className="scrollbar-thin max-h-[360px] overflow-auto" role="region" aria-label="Tabla detallada de canjes por mercado" tabIndex={0}>
      <table className="w-full min-w-[760px] text-left text-[11px]">
        <thead className="sticky top-0 z-20 bg-secondary text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Ciudad</th><th className="px-4 py-2.5">Mercado</th><th className="px-4 py-2.5 text-right">Canjes</th><th className="px-4 py-2.5 text-right">% Canjes</th><th className="px-4 py-2.5 text-right">Unidades</th><th className="px-4 py-2.5 text-right">Soles</th></tr></thead>
        <tbody className="divide-y divide-border/40">{rows.map((item) => <tr key={item.name} onClick={() => onSelect(item.name)} className="cursor-pointer transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-2.5">{item.ciudad}</td><td className="px-4 py-2.5 font-semibold">{item.name}</td><td className="px-4 py-2.5 text-right font-data font-semibold">{formatNumber(item.canjes)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(total ? item.canjes / total * 100 : 0, 1)}%</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.unidades)}</td><td className="px-4 py-2.5 text-right font-data">{formatMoney(item.ingreso)}</td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function CityMarketClientSalesTable({ rows }: { rows: SalesRow[] }) {
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [selectedCities, setSelectedCities] = useState<string[]>([]);
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>([]);
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [collapsedCities, setCollapsedCities] = useState<Set<string>>(() => new Set());
  const [collapsedMarkets, setCollapsedMarkets] = useState<Set<string>>(() => new Set());
  const canjeUnitsAvailable = rows.some((row) => typeof row.unidadesCanjeEntregadas === 'number');
  const monthKeys = [...new Set(rows.map((row) => row.fecha.slice(0, 7)).filter((month) => /^\d{4}-\d{2}$/.test(month)))].sort((left, right) => right.localeCompare(left));
  const monthLabel = (month: string) => new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'America/Lima' }).format(new Date(`${month}-01T12:00:00Z`));
  const cityOf = (row: SalesRow) => cityDisplayName(row) || 'Sin dato';
  const marketOf = (row: SalesRow) => row.mercado || 'Sin dato';
  const clientOf = (row: SalesRow) => row.cliente || 'Sin dato';
  const uniqueSorted = (values: string[]) => [...new Set(values)].sort((left, right) => left.localeCompare(right, 'es'));
  const monthRows = selectedMonths.length ? rows.filter((row) => selectedMonths.includes(row.fecha.slice(0, 7))) : rows;
  const cityOptions = uniqueSorted(monthRows.map(cityOf));
  const cityRows = selectedCities.length ? monthRows.filter((row) => selectedCities.includes(cityOf(row))) : monthRows;
  const marketOptions = uniqueSorted(cityRows.map(marketOf));
  const marketRows = selectedMarkets.length ? cityRows.filter((row) => selectedMarkets.includes(marketOf(row))) : cityRows;
  const clientOptions = uniqueSorted(marketRows.map(clientOf));
  const visibleRows = selectedClients.length ? marketRows.filter((row) => selectedClients.includes(clientOf(row))) : marketRows;
  const summarize = (items: SalesRow[]) => items.reduce((total, row) => ({
    canjes: total.canjes + row.numeroCanjes,
    unidadesCanje: total.unidadesCanje + (row.unidadesCanjeEntregadas ?? 0),
    unidadesVendidas: total.unidadesVendidas + row.unidadesTotales,
    soles: total.soles + row.ingresoTotal,
  }), { canjes: 0, unidadesCanje: 0, unidadesVendidas: 0, soles: 0 });
  const grouped = new Map<string, Map<string, Map<string, SalesRow[]>>>();
  visibleRows.forEach((row) => {
    const city = cityOf(row);
    const market = marketOf(row);
    const client = clientOf(row);
    const markets = grouped.get(city) ?? new Map<string, Map<string, SalesRow[]>>();
    const clients = markets.get(market) ?? new Map<string, SalesRow[]>();
    clients.set(client, [...(clients.get(client) ?? []), row]);
    markets.set(market, clients);
    grouped.set(city, markets);
  });
  const cityGroups = [...grouped.entries()].sort(([left], [right]) => left.localeCompare(right, 'es')).map(([city, markets]) => {
    const marketGroups = [...markets.entries()].sort(([left], [right]) => left.localeCompare(right, 'es')).map(([market, clients]) => {
      const clientGroups = [...clients.entries()].map(([client, items]) => ({ client, items, totals: summarize(items) }))
        .sort((left, right) => right.totals.canjes - left.totals.canjes || left.client.localeCompare(right.client, 'es'));
      return { market, clientGroups, totals: summarize(clientGroups.flatMap((item) => item.items)) };
    });
    return { city, marketGroups, totals: summarize(marketGroups.flatMap((market) => market.clientGroups.flatMap((client) => client.items))) };
  });
  const totals = summarize(visibleRows);
  const exportRows: ExportRow[] = [];
  cityGroups.forEach(({ city, marketGroups, totals: cityTotals }) => {
    exportRows.push({ Nivel: 'Ciudad', Ciudad: city, Mercado: '', 'Tienda (PDV)': '', Canjes: cityTotals.canjes, 'Unidades entregadas en canje': canjeUnitsAvailable ? cityTotals.unidadesCanje : '', 'Unidades de panetón vendidas': cityTotals.unidadesVendidas, 'Venta (S/)': cityTotals.soles });
    marketGroups.forEach(({ market, clientGroups, totals: marketTotals }) => {
      exportRows.push({ Nivel: 'Mercado', Ciudad: city, Mercado: market, 'Tienda (PDV)': '', Canjes: marketTotals.canjes, 'Unidades entregadas en canje': canjeUnitsAvailable ? marketTotals.unidadesCanje : '', 'Unidades de panetón vendidas': marketTotals.unidadesVendidas, 'Venta (S/)': marketTotals.soles });
      clientGroups.forEach(({ client, totals: clientTotals }) => exportRows.push({
        Nivel: 'Tienda (PDV)', Ciudad: city, Mercado: market, 'Tienda (PDV)': client, Canjes: clientTotals.canjes,
        'Unidades entregadas en canje': canjeUnitsAvailable ? clientTotals.unidadesCanje : '',
        'Unidades de panetón vendidas': clientTotals.unidadesVendidas, 'Venta (S/)': clientTotals.soles,
      }));
    });
  });
  exportRows.push({ Nivel: 'Total general', Ciudad: '', Mercado: '', 'Tienda (PDV)': '', Canjes: totals.canjes, 'Unidades entregadas en canje': canjeUnitsAvailable ? totals.unidadesCanje : '', 'Unidades de panetón vendidas': totals.unidadesVendidas, 'Venta (S/)': totals.soles });
  const toggleCity = (city: string) => setCollapsedCities((current) => {
    const next = new Set(current);
    next.has(city) ? next.delete(city) : next.add(city);
    return next;
  });
  const toggleMarket = (city: string, market: string) => setCollapsedMarkets((current) => {
    const next = new Set(current);
    const key = `${city}\u0000${market}`;
    next.has(key) ? next.delete(key) : next.add(key);
    return next;
  });
  const clearLocalFilters = () => {
    setSelectedMonths([]);
    setSelectedCities([]);
    setSelectedMarkets([]);
    setSelectedClients([]);
  };
  return <article className="panel overflow-hidden rounded-xl" data-export-id="mercado-ventas-por-cliente">
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
      <div><h3 className="font-display font-bold">Ventas y canjes por ciudad, mercado y tienda</h3><p className="mt-1 text-[11px] text-muted-foreground">Cada tienda o PDV dentro de su mercado, con subtotales por ciudad y mercado</p></div>
      <ElementExportActions targetId="mercado-ventas-por-cliente" fileName="ventas-canjes-por-tienda" rows={exportRows} />
    </div>
    <div className="no-print grid grid-cols-1 gap-2 border-b border-border/70 bg-secondary/20 p-3 sm:grid-cols-2 lg:grid-cols-4">
      <MultiSelectFilter label="Mes" selected={selectedMonths} options={monthKeys.map((month) => ({ value: month, label: monthLabel(month) }))} onChange={(value) => { setSelectedMonths(value); setSelectedCities([]); setSelectedMarkets([]); setSelectedClients([]); }} />
      <MultiSelectFilter label="Ciudad" selected={selectedCities} options={cityOptions.map((value) => ({ value, label: value }))} onChange={(value) => { setSelectedCities(value); setSelectedMarkets([]); setSelectedClients([]); }} />
      <MultiSelectFilter label="Mercado" selected={selectedMarkets} options={marketOptions.map((value) => ({ value, label: value }))} onChange={(value) => { setSelectedMarkets(value); setSelectedClients([]); }} />
      <MultiSelectFilter label="Tienda (PDV)" selected={selectedClients} options={clientOptions.map((value) => ({ value, label: value }))} onChange={setSelectedClients} />
      {(selectedMonths.length > 0 || selectedCities.length > 0 || selectedMarkets.length > 0 || selectedClients.length > 0) && <button type="button" onClick={clearLocalFilters} className="justify-self-start rounded-lg px-2 py-1 text-[10px] font-bold text-primary hover:bg-primary/10 sm:col-span-2 lg:col-span-4">Limpiar filtros de este cuadro</button>}
    </div>
    {!canjeUnitsAvailable && <p className="border-b border-border/70 px-4 py-2 text-[10px] text-muted-foreground">Las unidades entregadas en canje no están incluidas en la base cargada.</p>}
    <div className="scrollbar-thin max-h-[520px] overflow-auto" role="region" aria-label="Ventas y canjes por ciudad, mercado y tienda" tabIndex={0}>
      <table className="w-full min-w-[960px] text-left text-[11px]">
        <thead className="sticky top-0 z-20 bg-secondary text-[9px] uppercase tracking-[0.08em] text-muted-foreground"><tr><th className="px-3 py-2.5">Ciudad</th><th className="px-3 py-2.5">Mercado</th><th className="px-3 py-2.5">Tienda (PDV)</th><th className="px-3 py-2.5 text-right">Canjes</th><th className="px-3 py-2.5 text-right">Unid. entregadas en canje</th><th className="px-3 py-2.5 text-right">Unid. panetón vendidas</th><th className="px-3 py-2.5 text-right">Venta (S/)</th></tr></thead>
        <tbody className="divide-y divide-border/40">
          {cityGroups.map(({ city, marketGroups, totals: cityTotals }) => {
            const cityCollapsed = collapsedCities.has(city);
            return <Fragment key={city}>
              <tr className="bg-secondary/70 font-bold">
                <td className="px-3 py-2"><button type="button" aria-expanded={!cityCollapsed} onClick={() => toggleCity(city)} className="inline-flex items-center gap-1.5 text-left text-primary"><ChevronDown className={`h-3.5 w-3.5 transition-transform ${cityCollapsed ? '-rotate-90' : ''}`} />{city}</button></td>
                <td colSpan={2} className="px-3 py-2 text-muted-foreground">Subtotal ciudad</td>
                <td className="px-3 py-2 text-right font-data">{formatNumber(cityTotals.canjes)}</td>
                <td className="px-3 py-2 text-right font-data">{canjeUnitsAvailable ? formatNumber(cityTotals.unidadesCanje) : '—'}</td>
                <td className="px-3 py-2 text-right font-data">{formatNumber(cityTotals.unidadesVendidas)}</td>
                <td className="px-3 py-2 text-right font-data">{formatMoney(cityTotals.soles)}</td>
              </tr>
              {!cityCollapsed && marketGroups.map(({ market, clientGroups, totals: marketTotals }) => {
                const marketKey = `${city}\u0000${market}`;
                const marketCollapsed = collapsedMarkets.has(marketKey);
                return <Fragment key={marketKey}>
                  <tr className="bg-card font-semibold">
                    <td className="px-3 py-2" />
                    <td className="px-3 py-2"><button type="button" aria-expanded={!marketCollapsed} onClick={() => toggleMarket(city, market)} className="inline-flex items-center gap-1.5 text-left text-foreground"><ChevronDown className={`h-3 w-3 text-primary transition-transform ${marketCollapsed ? '-rotate-90' : ''}`} />{market}</button></td>
                    <td className="px-3 py-2 text-muted-foreground">Subtotal mercado</td>
                    <td className="px-3 py-2 text-right font-data">{formatNumber(marketTotals.canjes)}</td>
                    <td className="px-3 py-2 text-right font-data">{canjeUnitsAvailable ? formatNumber(marketTotals.unidadesCanje) : '—'}</td>
                    <td className="px-3 py-2 text-right font-data">{formatNumber(marketTotals.unidadesVendidas)}</td>
                    <td className="px-3 py-2 text-right font-data">{formatMoney(marketTotals.soles)}</td>
                  </tr>
                  {!marketCollapsed && clientGroups.map(({ client, totals: clientTotals }) => <tr key={`${marketKey}-${client}`}>
                    <td className="px-3 py-2" /><td className="px-3 py-2" /><td className="px-3 py-2 pl-6 font-medium">{client}</td>
                    <td className="px-3 py-2 text-right font-data">{formatNumber(clientTotals.canjes)}</td>
                    <td className="px-3 py-2 text-right font-data">{canjeUnitsAvailable ? formatNumber(clientTotals.unidadesCanje) : '—'}</td>
                    <td className="px-3 py-2 text-right font-data">{formatNumber(clientTotals.unidadesVendidas)}</td>
                    <td className="px-3 py-2 text-right font-data">{formatMoney(clientTotals.soles)}</td>
                  </tr>)}
                </Fragment>;
              })}
            </Fragment>;
          })}
          {!visibleRows.length && <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-muted-foreground">No hay registros con estos filtros.</td></tr>}
        </tbody>
        <tfoot className="sticky bottom-0 z-10 bg-card"><tr className="border-t-2 border-primary/30 font-bold"><td colSpan={3} className="px-3 py-2.5">Total general</td><td className="px-3 py-2.5 text-right font-data">{formatNumber(totals.canjes)}</td><td className="px-3 py-2.5 text-right font-data">{canjeUnitsAvailable ? formatNumber(totals.unidadesCanje) : '—'}</td><td className="px-3 py-2.5 text-right font-data">{formatNumber(totals.unidadesVendidas)}</td><td className="px-3 py-2.5 text-right font-data">{formatMoney(totals.soles)}</td></tr></tfoot>
      </table>
    </div>
  </article>;
}

function MarketClientSalesDetailTable({ rows }: { rows: SalesRow[] }) {
  const [selectedMonths, setSelectedMonths] = useState<string[]>([]);
  const [selectedClients, setSelectedClients] = useState<string[]>([]);
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBonus, setSelectedBonus] = useState('');
  const monthKeys = [...new Set(rows.map((row) => row.fecha.slice(0, 7)).filter((month) => /^\d{4}-\d{2}$/.test(month)))].sort((left, right) => right.localeCompare(left));
  const monthLabel = (month: string) => new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric', timeZone: 'America/Lima' }).format(new Date(`${month}-01T12:00:00Z`));
  const monthRows = selectedMonths.length ? rows.filter((row) => selectedMonths.includes(row.fecha.slice(0, 7))) : rows;
  const clientOptions = [...new Set(monthRows.map((row) => row.cliente || 'Sin dato'))].sort((left, right) => left.localeCompare(right, 'es'));
  const clientRows = selectedClients.length ? monthRows.filter((row) => selectedClients.includes(row.cliente || 'Sin dato')) : monthRows;
  const marketOptions = [...new Set(clientRows.map((row) => row.mercado || 'Sin dato'))].sort((left, right) => left.localeCompare(right, 'es'));
  const marketRows = selectedMarkets.length ? clientRows.filter((row) => selectedMarkets.includes(row.mercado || 'Sin dato')) : clientRows;
  const categoryOptions = [...new Set(marketRows.map((row) => row.categoriaCliente || 'Sin categoría'))].sort((left, right) => left.localeCompare(right, 'es'));
  const categoryRows = selectedCategory ? marketRows.filter((row) => (row.categoriaCliente || 'Sin categoría') === selectedCategory) : marketRows;
  const bonusOptions = [...new Set(categoryRows.map((row) => row.bonificacion || '—'))].sort((left, right) => left.localeCompare(right, 'es'));
  const visibleRows = selectedBonus ? categoryRows.filter((row) => (row.bonificacion || '—') === selectedBonus) : categoryRows;
  const totals = visibleRows.reduce((total, row) => ({
    unidades: total.unidades + row.unidadesTotales,
    peso: total.peso + row.peso,
    soles: total.soles + row.ingresoTotal,
  }), { unidades: 0, peso: 0, soles: 0 });
  const exportRows = visibleRows.map((row) => ({
    Cliente: row.cliente || 'Sin dato',
    'Categoría del cliente': row.categoriaCliente || 'Sin categoría',
    Mercado: row.mercado || 'Sin dato',
    'Monto unitario (S/)': row.montoUnitario,
    Unidades: row.unidadesTotales,
    'Peso (kg)': row.peso,
    Soles: row.ingresoTotal,
    Bonificación: row.bonificacion,
  }));

  return <article className="panel overflow-hidden rounded-xl" data-export-id="mercado-detalle-ventas-cliente">
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
      <div><h3 className="font-display font-bold">Detalle de ventas por cliente</h3><p className="mt-1 text-[11px] text-muted-foreground">Cliente, categoría, mercado, unidades, peso, soles y bonificación por registro</p></div>
      <ElementExportActions targetId="mercado-detalle-ventas-cliente" fileName="detalle-ventas-por-cliente" rows={exportRows} />
    </div>
    <div className="no-print grid grid-cols-1 gap-2 border-b border-border/70 bg-secondary/20 p-3 sm:grid-cols-2 lg:grid-cols-5">
      <MultiSelectFilter label="Mes" selected={selectedMonths} options={monthKeys.map((month) => ({ value: month, label: monthLabel(month) }))} onChange={(value) => { setSelectedMonths(value); setSelectedClients([]); setSelectedMarkets([]); setSelectedCategory(''); setSelectedBonus(''); }} />
      <MultiSelectFilter label="Cliente" selected={selectedClients} options={clientOptions.map((client) => ({ value: client, label: client }))} onChange={(value) => { setSelectedClients(value); setSelectedMarkets([]); setSelectedCategory(''); setSelectedBonus(''); }} />
      <MultiSelectFilter label="Mercado" selected={selectedMarkets} options={marketOptions.map((market) => ({ value: market, label: market }))} onChange={(value) => { setSelectedMarkets(value); setSelectedCategory(''); setSelectedBonus(''); }} />
      <SelectFilter label="Categoría" value={selectedCategory} options={categoryOptions} onChange={(value) => { setSelectedCategory(value); setSelectedBonus(''); }} />
      <SelectFilter label="Bonificación" value={selectedBonus} options={bonusOptions} onChange={setSelectedBonus} />
      {(selectedMonths.length > 0 || selectedClients.length > 0 || selectedMarkets.length > 0 || selectedCategory || selectedBonus) && <button type="button" onClick={() => { setSelectedMonths([]); setSelectedClients([]); setSelectedMarkets([]); setSelectedCategory(''); setSelectedBonus(''); }} className="justify-self-start rounded-lg px-2 py-1 text-[10px] font-bold text-primary hover:bg-primary/10 sm:col-span-2 lg:col-span-5">Limpiar filtros de este cuadro</button>}
    </div>
    <div className="scrollbar-thin max-h-[520px] overflow-auto" role="region" aria-label="Detalle de ventas por cliente" tabIndex={0}>
      <table className="w-full min-w-[1100px] text-left text-[11px]">
        <thead className="sticky top-0 z-20 bg-secondary text-[9px] uppercase tracking-[0.08em] text-muted-foreground">
          <tr>
            <th className="px-3 py-2.5">Cliente</th>
            <th className="px-3 py-2.5">Categoría del cliente</th>
            <th className="px-3 py-2.5">Mercado</th>
            <th className="px-3 py-2.5 text-right">Monto unitario (S/)</th>
            <th className="px-3 py-2.5 text-right">Unidades</th>
            <th className="px-3 py-2.5 text-right">Peso (kg)</th>
            <th className="px-3 py-2.5 text-right">Soles</th>
            <th className="px-3 py-2.5">Bonificación</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {visibleRows.map((row, index) => <tr key={`${row.codigoVenta || 'venta'}-${index}`} className="transition-colors even:bg-secondary/20 hover:bg-primary/[0.035]">
            <td className="max-w-[220px] px-3 py-2.5 font-medium" title={row.cliente}>{row.cliente || 'Sin dato'}</td>
            <td className="px-3 py-2.5">{row.categoriaCliente || 'Sin categoría'}</td>
            <td className="px-3 py-2.5">{row.mercado || 'Sin dato'}</td>
            <td className="px-3 py-2.5 text-right font-data">{formatMoney(row.montoUnitario)}</td>
            <td className="px-3 py-2.5 text-right font-data">{formatNumber(row.unidadesTotales)}</td>
            <td className="px-3 py-2.5 text-right font-data">{formatNumber(row.peso, 1)}</td>
            <td className="px-3 py-2.5 text-right font-data font-semibold">{formatMoney(row.ingresoTotal)}</td>
            <td className="max-w-[320px] whitespace-normal px-3 py-2.5">{row.bonificacion || '—'}</td>
          </tr>)}
          {!visibleRows.length && <tr><td colSpan={8} className="px-4 py-8 text-center text-sm text-muted-foreground">No hay registros con los filtros activos.</td></tr>}
        </tbody>
        <tfoot className="sticky bottom-0 z-10 bg-card">
          <tr className="border-t-2 border-primary/30 font-bold">
            <td colSpan={4} className="px-3 py-2.5">Total general</td>
            <td className="px-3 py-2.5 text-right font-data">{formatNumber(totals.unidades)}</td>
            <td className="px-3 py-2.5 text-right font-data">{formatNumber(totals.peso, 1)}</td>
            <td className="px-3 py-2.5 text-right font-data">{formatMoney(totals.soles)}</td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
  </article>;
}

function MarketRankingChart({ title, data, rows, metric, onSelect }: { title: string; data: MarketDetailSummary[]; rows: SalesRow[]; metric: 'ingreso' | 'canjes'; onSelect: (name: string) => void }) {
  const { data: chartData, categories } = categoryBreakdown(data, rows, (row) => [{ name: row.mercado, value: metric === 'ingreso' ? row.ingresoTotal : row.numeroCanjes }], (item) => item[metric]);
  const chartHeight = Math.max(220, data.length * 24);
  return <article className="market-detail-chart panel h-full rounded-xl p-3 sm:p-3.5">
    <h3 className="font-display font-bold">{title}</h3>
    <p className="mt-1 text-[11px] text-muted-foreground">Región, ciudad y mercado según los filtros activos</p>
    <div className="mt-2"><CategoryLegend categories={categories} /></div>
    <div style={{ height: chartHeight }}>
      <ResponsiveContainer width="100%" height="100%"><BarChart data={chartData} layout="vertical" margin={{ top: 6, right: 82, left: 4, bottom: 6 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}>
        <CartesianGrid className="chart-grid" horizontal={false} />
        <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 9 }} tickFormatter={(value) => metric === 'ingreso' ? `S/${Math.round(value / 1000)}k` : formatNumber(value)} />
        <YAxis type="category" dataKey="name" width={108} axisLine={false} tickLine={false} interval={0} tick={{ fontSize: 9 }} />
        <Tooltip content={<ChartTooltip money={metric === 'ingreso'} />} />
        {categoryBars(categories, { horizontal: true, money: metric === 'ingreso', maxBarSize: 16 })}
      </BarChart></ResponsiveContainer>
    </div>
  </article>;
}

function MechanicsChartOnly({ data, rows, onSelect }: { data: MechanicsSummary[]; rows: SalesRow[]; onSelect: (name: string) => void }) {
  const breakdown = categoryBreakdown(data, rows, (row) => [{ name: getMechanicName(row), value: row.numeroCanjes }], (item) => item.canjes);
  return <article className="market-detail-chart panel h-full rounded-xl p-3 sm:p-3.5">
    <h3 className="font-display font-bold">Canjes por mecánica</h3>
    <p className="mt-1 text-[11px] text-muted-foreground">Canjes registrados por combinación promocional</p>
    <div className="mt-2"><CategoryLegend categories={breakdown.categories} /></div>
     <div className="h-[200px]"><ResponsiveContainer width="100%" height="100%"><BarChart data={breakdown.data} margin={{ top: 24, right: 12, left: 0, bottom: 34 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}><CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="name" interval={0} angle={-18} textAnchor="end" height={64} tick={{ fontSize: 9 }} tickFormatter={(value) => String(value).split(' — ')[0]} /><YAxis tick={{ fontSize: 9 }} /><Tooltip content={<ChartTooltip />} />{categoryBars(breakdown.categories)}</BarChart></ResponsiveContainer></div>
  </article>;
}

function MechanicsDetailTable({ rows }: { rows: SalesRow[] }) {
  const cityGroups = useMemo(() => deriveMechanicsByCity(rows), [rows]);
  const [collapsedCities, setCollapsedCities] = useState<Set<string>>(() => new Set());
  const allMechanics = cityGroups.flatMap((group) => group.mechanics);
  const normalize = (value: string) => value.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  const brandColumns = [
    { name: 'Total Todino', label: 'Todino', title: 'Total Todino en unidades', aliases: ['TODINO', 'TODINNO'], total: false },
    { name: 'Total Costa', label: 'Costa', title: 'Total Costa en unidades', aliases: ['COSTA'], total: false },
    { name: 'Total Pascualino', label: 'Pascualino', title: 'Total Pascualino en unidades', aliases: ['PASCUALINO', 'PASQUALINO'], total: false },
    { name: 'Total Und Paneton', label: 'Total panetón', title: 'Total de unidades de panetón', aliases: [], total: true },
  ];
  const valueForAliases = (values: Record<string, number>, aliases: string[]) => {
    const targets = aliases.map(normalize);
    const match = Object.entries(values).find(([name]) => {
      const normalizedName = normalize(name);
      return targets.some((target) => normalizedName === target || normalizedName.includes(target) || target.includes(normalizedName));
    });
    return match ? match[1] : null;
  };
  const unitsFor = (item: MechanicsSummary, column: (typeof brandColumns)[number]) =>
    column.total ? item.unidades : valueForAliases(item.brandUnits, column.aliases);
  const totalMechanicCanjes = allMechanics.reduce((sum, item) => sum + item.canjes, 0);
  const totalFor = (aliases: string[]) => allMechanics.reduce((sum, item) => sum + (valueForAliases(item.brandUnits, aliases) ?? 0), 0);
  const toggleCity = (city: string) => setCollapsedCities((current) => {
    const next = new Set(current);
    if (next.has(city)) next.delete(city);
    else next.add(city);
    return next;
  });
  const exportRows = cityGroups.flatMap(({ city, mechanics }) => mechanics.map((item) => {
    const row: ExportRow = {
      Ciudad: city,
      Mecánica: item.name,
      'Canjes registrados': item.canjes,
    };
    brandColumns.forEach((column) => {
      row[`${column.name} - Unidades`] = unitsFor(item, column) ?? '';
    });
    return row;
  }));
  exportRows.push({
    Ciudad: 'Total general',
    Mecánica: '',
    'Canjes registrados': totalMechanicCanjes,
    ...Object.fromEntries(brandColumns.map((column) => [
      `${column.name} - Unidades`,
      column.total ? allMechanics.reduce((sum, item) => sum + item.unidades, 0) : totalFor(column.aliases),
    ])),
  });
  return <article className="panel h-full overflow-hidden rounded-xl" data-export-id="mercado-tabla-mecanicas">
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4"><div><h3 className="font-display font-bold">Tabla detallada por mecánica</h3><p className="mt-1 text-[11px] text-muted-foreground">Panetones que conforman cada mecánica, con unidades por marca</p></div><ElementExportActions targetId="mercado-tabla-mecanicas" fileName="detalle-mecanicas" rows={exportRows} /></div>
    <div className="scrollbar-thin max-h-[360px] overflow-auto" role="region" aria-label="Tabla detallada por mecánica" tabIndex={0}><table className="w-full min-w-[650px] table-fixed text-left text-[11px]"><colgroup><col style={{ width: 100 }} /><col style={{ width: 180 }} /><col style={{ width: 100 }} />{brandColumns.map((column) => <col key={column.name} style={{ width: 67.5 }} />)}</colgroup><thead className="sticky top-0 z-20 bg-secondary text-[9px] uppercase tracking-[0.08em] text-muted-foreground"><tr><th className="border-r border-border px-2 py-2.5 align-middle">Ciudad</th><th className="border-r border-border px-2 py-2.5 align-middle">Mecánica</th><th className="px-2 py-2.5 text-right align-middle leading-tight">Canjes<br />registrados</th>{brandColumns.map((column) => <th key={column.name} title={column.title} className="border-r border-border px-1.5 py-2.5 text-center leading-tight last:border-r-0"><span className="block break-words">{column.label}</span><span className="mt-1 block text-[8px] font-semibold">Unid.</span></th>)}</tr></thead><tbody className="divide-y divide-border/40">{cityGroups.map(({ city, mechanics }) => {
      const collapsed = collapsedCities.has(city);
      const cityCanjes = mechanics.reduce((sum, item) => sum + item.canjes, 0);
      return <Fragment key={city}>
        <tr className="border-t border-border bg-secondary/40 font-semibold hover:bg-secondary/70">
          <td className="border-r border-border/60 px-2 py-2.5">
            <button type="button" onClick={() => toggleCity(city)} aria-expanded={!collapsed} className="flex items-center gap-1.5 text-left text-primary">
              <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${collapsed ? '-rotate-90' : ''}`} />
              {city}
            </button>
          </td>
          <td className="border-r border-border/60 px-2 py-2.5 text-muted-foreground">Subtotal ciudad</td>
          <td className="px-2 py-2.5 text-right font-data">{formatNumber(cityCanjes)}</td>
          {brandColumns.map((column) => <td key={`${city}-${column.name}`} className="border-r border-border/60 px-1.5 py-2.5 text-right font-data last:border-r-0">{formatNumber(column.total ? mechanics.reduce((sum, item) => sum + item.unidades, 0) : mechanics.reduce((sum, item) => sum + (valueForAliases(item.brandUnits, column.aliases) ?? 0), 0))}</td>)}
        </tr>
        {!collapsed && mechanics.map((item) => <tr key={`${city}-${item.name}`}>
          <td className="border-r border-border/60 px-2 py-2.5" />
          <td className="border-r border-border/60 px-2 py-2.5 pl-5 font-medium text-foreground"><span className="mr-1.5 text-muted-foreground">↳</span>{item.name}</td>
          <td className="px-2 py-2.5 text-right font-data">{formatNumber(item.canjes)}</td>
          {brandColumns.map((column) => <td key={`${city}-${item.name}-${column.name}`} className="border-r border-border/60 px-1.5 py-2.5 text-right font-data font-semibold last:border-r-0">{unitsFor(item, column) === null ? '—' : formatNumber(unitsFor(item, column) ?? 0)}</td>)}
        </tr>)}
      </Fragment>;
      })}<tr className="sticky bottom-0 z-10 border-t-2 border-primary/20 bg-card"><td className="px-2 py-2 text-[9px] font-bold uppercase tracking-[0.08em] text-primary">Total general</td><td className="border-r border-border/60 px-2 py-2" /><td className="px-2 py-2 text-right font-data font-bold">{formatNumber(totalMechanicCanjes)}</td>{brandColumns.map((column) => <td key={`${column.name}-total`} className="border-r border-border/60 px-1.5 py-2 text-right font-data font-bold last:border-r-0">{formatNumber(column.total ? allMechanics.reduce((sum, item) => sum + item.unidades, 0) : totalFor(column.aliases))}</td>)}</tr></tbody></table></div>
  </article>;
}

function MarketRegionBarChart({ rows, metric, onSelect }: { rows: SalesRow[]; metric: 'ingreso' | 'canjes'; onSelect: (name: string) => void }) {
  const grouped = new Map<string, { name: string; ingreso: number; canjes: number }>();
  rows.forEach((row) => {
    const name = regionDisplayName(row) || 'Sin dato';
    const current = grouped.get(name) ?? { name, ingreso: 0, canjes: 0 };
    current.ingreso += row.ingresoTotal;
    current.canjes += row.numeroCanjes;
    grouped.set(name, current);
  });
  const chartData = [...grouped.values()].sort((left, right) => right[metric] - left[metric]);
  const breakdown = categoryBreakdown(chartData, rows, (row) => [{ name: regionDisplayName(row) || 'Sin dato', value: metric === 'ingreso' ? row.ingresoTotal : row.numeroCanjes }], (item) => item[metric]);
  const title = metric === 'ingreso' ? 'Ventas por región' : 'Canjes por región';
  return <article className="panel mb-4 rounded-xl p-3.5 sm:p-4">
    <h3 className="font-display font-bold">{title}</h3>
    <div className="mt-2"><CategoryLegend categories={breakdown.categories} /></div>
    <div className="h-[200px]">
      <ResponsiveContainer width="100%" height="100%"><BarChart data={breakdown.data} margin={{ top: 24, right: 12, left: 0, bottom: 8 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}>
        <CartesianGrid className="chart-grid" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 9 }} /><YAxis tick={{ fontSize: 9 }} tickFormatter={(value) => metric === 'ingreso' ? `S/${Math.round(value / 1000)}k` : formatNumber(value)} /><Tooltip content={<ChartTooltip money={metric === 'ingreso'} />} />
        {categoryBars(breakdown.categories, { money: metric === 'ingreso' })}
      </BarChart></ResponsiveContainer>
    </div>
  </article>;
}

function MarketDetailPanel({ rows, onSelect }: { rows: SalesRow[]; onSelect: (name: string) => void }) {
  const [expandedCities, setExpandedCities] = useState<Record<string, boolean>>({});
  const grouped = new Map<string, Map<string, { canjes: number; kilos: number; ingreso: number }>>();
  rows.forEach((row) => {
    const ciudad = cityDisplayName(row) || 'Sin dato';
    const mercado = row.mercado || 'Sin dato';
    const markets = grouped.get(ciudad) ?? new Map<string, { canjes: number; kilos: number; ingreso: number }>();
    const current = markets.get(mercado) ?? { canjes: 0, kilos: 0, ingreso: 0 };
    current.canjes += row.numeroCanjes;
    current.kilos += row.peso;
    current.ingreso += row.ingresoTotal;
    markets.set(mercado, current);
    grouped.set(ciudad, markets);
  });

  const cityGroups = [...grouped.entries()].map(([ciudad, markets]) => {
    const items = [...markets.entries()]
      .map(([mercado, values]) => ({ ciudad, mercado, ...values }))
      .sort((left, right) => right.ingreso - left.ingreso);
    const subtotal = items.reduce((total, item) => ({
      canjes: total.canjes + item.canjes,
      kilos: total.kilos + item.kilos,
      ingreso: total.ingreso + item.ingreso,
    }), { canjes: 0, kilos: 0, ingreso: 0 });
    return { ciudad, items, subtotal };
  }).sort((left, right) => left.ciudad.localeCompare(right.ciudad, 'es'));
  const detailRows = cityGroups.flatMap((group) => group.items);
  const totals = detailRows.reduce((total, item) => ({
    canjes: total.canjes + item.canjes,
    kilos: total.kilos + item.kilos,
    ingreso: total.ingreso + item.ingreso,
  }), { canjes: 0, kilos: 0, ingreso: 0 });
  const exportRows = cityGroups.flatMap(({ ciudad, items, subtotal }) => [
    ...items.map((item) => ({ Ciudad: ciudad, Mercado: item.mercado, Canjes: item.canjes, Kilos: item.kilos, Soles: item.ingreso })),
    { Ciudad: ciudad, Mercado: 'Total', Canjes: subtotal.canjes, Kilos: subtotal.kilos, Soles: subtotal.ingreso },
  ]);
  return <article className="panel overflow-hidden rounded-xl" data-export-id="mercado-detalle-principal">
    <div className="flex items-center justify-between gap-3 border-b border-border p-4"><div><h3 className="font-display font-bold">Detalle de Venta</h3><p className="mt-1 text-[11px] text-muted-foreground">Ciudad → mercado, con total por ciudad</p></div><ElementExportActions targetId="mercado-detalle-principal" fileName="detalle-venta-ciudad-mercado" rows={exportRows} /></div>
    <div className="scrollbar-thin max-h-[360px] overflow-auto" role="region" aria-label="Detalle de venta por ciudad y mercado" tabIndex={0}>
      <table className="detail-sales-table w-full min-w-full table-fixed text-left text-[11px]">
        <colgroup>
          <col style={{ width: '18%' }} />
          <col style={{ width: '32%' }} />
          <col style={{ width: '14%' }} />
          <col style={{ width: '12%' }} />
          <col style={{ width: '24%' }} />
        </colgroup>
        <thead className="sticky top-0 z-20 bg-secondary text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-2 py-2.5">Ciudad</th><th className="px-2 py-2.5">Mercado</th><th className="px-2 py-2.5 text-right">Canjes</th><th className="px-2 py-2.5 text-right">Kg</th><th className="px-2 py-2.5 text-right">S/.</th></tr></thead>
        <tbody className="divide-y divide-border/40">
          {cityGroups.map(({ ciudad, items, subtotal }) => {
            const isExpanded = expandedCities[ciudad] ?? true;
            return <Fragment key={ciudad}>
              <tr className="bg-secondary/45">
                {isExpanded
                  ? <td colSpan={5} className="px-2 py-2.5"><button type="button" aria-expanded={isExpanded} aria-label={`${isExpanded ? 'Contraer' : 'Expandir'} ${ciudad}`} onClick={() => setExpandedCities((current) => ({ ...current, [ciudad]: !isExpanded }))} className="inline-flex items-center gap-2 font-display font-bold text-foreground"><span className="font-data text-primary">{isExpanded ? '▾' : '▸'}</span>{ciudad}</button></td>
                  : <>
                    <td className="px-2 py-2.5"><button type="button" aria-expanded={isExpanded} aria-label={`${isExpanded ? 'Contraer' : 'Expandir'} ${ciudad}`} onClick={() => setExpandedCities((current) => ({ ...current, [ciudad]: !isExpanded }))} className="inline-flex items-center gap-2 font-display font-bold text-foreground"><span className="font-data text-primary">{isExpanded ? '▾' : '▸'}</span>{ciudad}</button></td>
                    <td className="px-2 py-2.5"></td>
                    <td className="px-2 py-2.5 text-right font-data font-bold text-primary">{formatNumber(subtotal.canjes)}</td>
                    <td className="px-2 py-2.5 text-right font-data font-bold text-primary">{formatNumber(subtotal.kilos, 3)}</td>
                    <td className="px-2 py-2.5 text-right font-data font-bold text-primary">{formatMoney(subtotal.ingreso)}</td>
                  </>}
              </tr>
              {isExpanded && items.map((item) => <tr key={`${item.ciudad}-${item.mercado}`} onClick={() => onSelect(item.mercado)} className="cursor-pointer transition-colors hover:bg-primary/[0.035]"><td className="px-2 py-2.5 pl-4 font-semibold" title={item.ciudad}>{item.ciudad}</td><td className="px-2 py-2.5" title={item.mercado}>{item.mercado}</td><td className="px-2 py-2.5 text-right font-data">{formatNumber(item.canjes)}</td><td className="px-2 py-2.5 text-right font-data">{formatNumber(item.kilos, 1)}</td><td className="px-2 py-2.5 text-right font-data font-semibold">{formatMoney(item.ingreso)}</td></tr>)}
                {isExpanded && <tr className="border-t border-primary/20 bg-primary/[0.04]"><td className="px-2 py-2.5 pl-4" aria-label={`Total de ${ciudad}`}></td><td className="px-2 py-2.5 font-bold text-primary">Total</td><td className="px-2 py-2.5 text-right font-data font-bold text-primary">{formatNumber(subtotal.canjes)}</td><td className="px-2 py-2.5 text-right font-data font-bold text-primary">{formatNumber(subtotal.kilos, 3)}</td><td className="px-2 py-2.5 text-right font-data font-bold text-primary">{formatMoney(subtotal.ingreso)}</td></tr>}
            </Fragment>;
          })}
          <tr className="sticky bottom-0 z-10 border-t-2 border-primary/30 bg-card"><td colSpan={2} className="px-2 py-2.5 font-display font-bold">Total general</td><td className="px-2 py-2.5 text-right font-data font-bold">{formatNumber(totals.canjes)}</td><td className="px-2 py-2.5 text-right font-data font-bold">{formatNumber(totals.kilos, 1)}</td><td className="px-2 py-2.5 text-right font-data font-bold">{formatMoney(totals.ingreso)}</td></tr>
        </tbody>
      </table>
    </div>
  </article>;
}

type MarketCanjeTrendPoint = { week: string; canjes: number };
type MarketCanjeRow = { ciudad: string; pdv: string; valor: number; weeklyTrend: CategoryPoint<MarketCanjeTrendPoint & { name: string }>[]; categories: string[] };

function aggregateCanjeTrend(rows: SalesRow[]): MarketCanjeTrendPoint[] {
  const weeklyCanjes = new Map<string, number>();
  rows.forEach((row) => {
    const week = weekStart(row.fecha);
    if (week) weeklyCanjes.set(week, (weeklyCanjes.get(week) ?? 0) + row.numeroCanjes);
  });
  return [...weeklyCanjes.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([week, canjes]) => ({ week, canjes }));
}

function MarketClientTable({ rows }: { rows: SalesRow[] }) {
  const grouped = new Map<string, SalesRow[]>();
  rows.forEach((row) => {
    const ciudad = cityDisplayName(row) || 'Sin dato';
    const pdv = row.cliente || 'Sin dato';
    const key = `${ciudad}\u0000${pdv}`;
    grouped.set(key, [...(grouped.get(key) ?? []), row]);
  });
  const data: MarketCanjeRow[] = [...grouped.values()].map((items) => {
    const first = items[0];
    const ciudad = first ? cityDisplayName(first) || 'Sin dato' : 'Sin dato';
    const pdv = first?.cliente || 'Sin dato';
    const breakdown = categoryBreakdown(aggregateCanjeTrend(items).map((point) => ({ ...point, name: point.week })), items, (row) => [{ name: weekStart(row.fecha), value: row.numeroCanjes }], (point) => point.canjes);
    return { ciudad, pdv, valor: items.reduce((sum, row) => sum + row.numeroCanjes, 0), weeklyTrend: breakdown.data, categories: breakdown.categories };
  }).sort((left, right) => right.valor - left.valor || left.ciudad.localeCompare(right.ciudad, 'es') || left.pdv.localeCompare(right.pdv, 'es'));
  const exportRows = data.map((item) => ({
    Ciudad: item.ciudad, PDV: item.pdv, Valor: item.valor,
    'Tendencia semanal': item.weeklyTrend.map((point) => `${point.week}: ${point.canjes}`).join(' | '),
    ...Object.fromEntries(item.categories.flatMap((category) => [
      [`${category} · Total`, item.weeklyTrend.reduce((sum, point) => sum + Number(point[category] ?? 0), 0)],
      ...item.weeklyTrend.map((point) => [`${category} · ${point.week}`, point[category] ?? 0]),
    ])),
  }));
  return <article className="panel overflow-hidden rounded-xl" data-export-id="mercado-clientes">
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
      <div><h3 className="font-display font-bold">Canje por cliente</h3>
      <p className="mt-1 text-[11px] text-muted-foreground">Ciudad, PDV, valor y evolución semanal</p></div>
      <ElementExportActions targetId="mercado-clientes" fileName="mercado-clientes-tendencia" rows={exportRows} />
    </div>
    <div className="scrollbar-thin max-h-[360px] overflow-auto" role="region" aria-label="Canjes por cliente" tabIndex={0}>
      <table className="w-full min-w-[620px] text-left text-[11px]">
        <thead className="sticky top-0 z-20 bg-secondary text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Ciudad</th><th className="px-4 py-2.5">PDV</th><th className="px-4 py-2.5">Categoría</th><th className="px-4 py-2.5 text-right">Valor</th><th className="px-4 py-2.5">Tendencia semanal</th></tr></thead>
        <tbody className="divide-y divide-border/40">{data.map((item) => <tr key={`${item.ciudad}-${item.pdv}`} className="transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-2.5">{item.ciudad}</td><td className="px-4 py-2.5 font-semibold">{item.pdv}</td><td className="px-4 py-2.5"><CategoryLegend categories={item.categories} /></td><td className="px-4 py-2.5 text-right font-data font-semibold">{formatNumber(item.valor)}</td><td className="px-4 py-2.5"><WeeklyCanjeTrend trend={item.weeklyTrend} categories={item.categories} /></td></tr>)}</tbody>
      </table>
    </div>
  </article>;
}

function WeeklyCanjeTrend({ trend, categories }: { trend: MarketCanjeRow['weeklyTrend']; categories: string[] }) {
  return <div className="min-w-[190px]">
    <div className="h-10 w-40" aria-label={`Canjes registrados por semana y categoría: ${categories.join(', ')}`}>
      {trend.length ? <ResponsiveContainer width="100%" height="100%">
        <LineChart data={trend} margin={{ top: 5, right: 4, left: 4, bottom: 2 }}>
          <XAxis dataKey="week" hide />
          <YAxis hide domain={[0, 'auto']} />
          <Tooltip content={<ChartTooltip />} />
          {categories.map((category) => <Line key={category} dataKey={category} name={category} stroke={categoryColor(category)} strokeWidth={2} dot={{ r: 2 }} activeDot={{ r: 3 }} />)}
        </LineChart>
      </ResponsiveContainer> : <span className="text-[10px] text-muted-foreground">Sin datos</span>}
    </div>
  </div>;
}

function KardexPanel({ title, data, kind, onSelect }: { title: string; data: KardexRow[]; kind: 'canjes' | 'degustacion'; onSelect: (name: string) => void }) {
  const isTasting = kind === 'degustacion';
  const keys = { entregado: 'degustacionEntregada', restante: 'degustacionRestante' } as const;
  const shortName = (name: string) => name.includes('|') ? 'Multimarca' : name.split('·')[0].trim();
  const chartData = data.map((item) => {
    const panetonesUsed = item.degustacionStockUtilizada ?? item.degustacionUtilizada / contactsPerPaneton(item.name);
    return {
      ...item,
      label: shortName(item.name),
      degustacionUnidadesUtilizadas: panetonesUsed,
      degustacionLeadsEsperados: item.degustacionUtilizada,
    };
  });
  const targetId = `kardex-${kind}`;
  const exportRows = chartData.map((item) => isTasting
    ? { Producto: item.name, Categoría: 'Sin categoría', 'Stock asignado (unidades)': item[keys.entregado], 'Panetones utilizados': item.degustacionUnidadesUtilizadas, Contactos: item.degustacionLeadsEsperados, 'Stock restante (unidades)': item[keys.restante] }
    : { Producto: item.name, Categoría: 'Sin categoría', 'Stock asignado': item.canjesEntregados, 'Unidades utilizadas': item.canjesRealizados, 'Stock actual': item.canjesRestantes });
  const canjeMaximum = Math.max(1, ...chartData.flatMap((item) => [item.canjesEntregados, item.canjesRealizados, item.canjesRestantes]));
  const canjeSeries = [
    { key: 'canjesEntregados', label: 'Stock asignado', color: '#4968a0' },
    { key: 'canjesRealizados', label: 'Unidades utilizadas', color: '#268f7e' },
    { key: 'canjesRestantes', label: 'Stock actual', color: '#d5a638' },
  ] as const;
  return <article className="panel overflow-hidden rounded-xl" data-export-id={targetId}>
    <div className="p-4 pb-1 sm:p-5 sm:pb-5">
      <div className="flex items-start justify-between gap-3"><div><h3 className="font-display font-bold">{title}</h3>
        </div>
      <ElementExportActions targetId={targetId} fileName={targetId} rows={exportRows} /></div>
      <div className="mt-3 h-[250px] w-full">
        {!isTasting ? <div className="flex h-full flex-col">
          <div className="flex flex-wrap justify-center gap-x-4 gap-y-1 pb-2 text-[10px] font-semibold text-muted-foreground">
            {canjeSeries.map((series) => <span key={series.key} className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: series.color }} />{series.label}</span>)}
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-4 gap-2 border-b border-border px-1 pt-4">
            {chartData.map((item) => <button key={item.name} type="button" onClick={() => onSelect(item.name)} className="group flex min-w-0 flex-col justify-end rounded-t-lg px-1 transition-colors hover:bg-primary/[0.035]">
              <div className="flex h-[160px] items-end justify-center gap-1 sm:gap-2">
                {canjeSeries.map((series) => {
                  const value = Number(item[series.key] || 0);
                  const height = value > 0 ? Math.max(8, value / canjeMaximum * 100) : 2;
                  return <div key={series.key} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                    <span className="mb-1 text-center font-data text-[9px] font-bold text-foreground">{formatNumber(value)}</span>
                    <span className="mx-auto block w-full max-w-[28px] rounded-t-[4px] transition-opacity group-hover:opacity-80" style={{ height: `${height}%`, minHeight: value > 0 ? 6 : 2, backgroundColor: series.color }} title={`${series.label}: ${formatNumber(value)}`} />
                  </div>;
                })}
              </div>
              <span className="mt-2 min-h-8 truncate text-center text-[10px] font-semibold text-foreground" title={item.label}>{item.label}</span>
            </button>)}
          </div>
        </div> : <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 18, right: 8, left: -12, bottom: 22 }} onClick={(event: any) => { const name = event?.activePayload?.[0]?.payload?.name; if (name) onSelect(name); }}>
            <CartesianGrid className="chart-grid" vertical={false} />
            <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} interval={0} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }} />
            <Tooltip content={<ChartTooltip />} />
            <Legend iconType="circle" iconSize={7} wrapperStyle={{ fontSize: '11px' }} />
            <Bar dataKey={keys.entregado} name="Sin categoría · Stock de degustación asignado" fill="#4968a0" radius={[4, 4, 0, 0]} maxBarSize={30}><LabelList dataKey={keys.entregado} position="top" formatter={(value: unknown) => formatNumber(Number(value))} style={{ fontSize: 8, fill: 'hsl(var(--foreground))' }} /></Bar>
            <Bar dataKey="degustacionUnidadesUtilizadas" name="Sin categoría · Unidades utilizadas" fill="#268f7e" radius={[4, 4, 0, 0]} maxBarSize={30}><LabelList dataKey="degustacionUnidadesUtilizadas" position="top" formatter={(value: unknown) => formatNumber(Number(value))} style={{ fontSize: 8, fill: 'hsl(var(--foreground))' }} /></Bar>
            <Bar dataKey={keys.restante} name="Sin categoría · Stock restante" fill="#d5a638" radius={[4, 4, 0, 0]} maxBarSize={30}><LabelList dataKey={keys.restante} position="top" formatter={(value: unknown) => formatNumber(Number(value))} style={{ fontSize: 8, fill: 'hsl(var(--foreground))' }} /></Bar>
          </BarChart>
        </ResponsiveContainer>}
      </div>
    </div>
  </article>;
}

function KardexGeneralTable({ data, onSelect }: { data: KardexRow[]; onSelect: (name: string) => void }) {
  const usage = (used: number, delivered: number) => delivered ? used / delivered * 100 : 0;
  const expectedLeads = (item: KardexRow) => item.degustacionUtilizada;
  const usedTasting = (item: KardexRow) => item.degustacionStockUtilizada ?? item.degustacionUtilizada / contactsPerPaneton(item.name);
  const exportRows = data.map((item) => ({ Producto: item.name, 'Stock de canje asignado': item.canjesEntregados, 'Canjes entregados': item.canjesRealizados, 'Stock de canje restante': item.canjesRestantes, 'Canje % uso': usage(item.canjesRealizados, item.canjesEntregados), 'Stock de degustación asignado (unidades)': item.degustacionEntregada, 'Panetones usados': usedTasting(item), Contactos: expectedLeads(item), 'Stock de degustación restante (unidades)': item.degustacionRestante, 'Degustación % uso': usage(usedTasting(item), item.degustacionEntregada) }));
  return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id="kardex-tabla-general">
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
       <div><h3 className="font-display font-bold">Tabla general del kardex</h3></div>
      <ElementExportActions targetId="kardex-tabla-general" fileName="kardex-general" rows={exportRows} />
    </div>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[980px] text-left text-[11px]">
        <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground">
          <tr><th rowSpan={2} className="px-4 py-2.5 align-middle">Producto</th><th colSpan={4} className="border-l border-border px-4 py-2.5 text-center">PRODUCTOS PARA CANJE</th><th colSpan={5} className="border-l border-border px-4 py-2.5 text-center">PRODUCTOS PARA DEGUSTACIÓN</th></tr>
          <tr><th className="border-l border-border px-4 py-2.5 text-right">Stock asignado</th><th className="px-4 py-2.5 text-right">Canjes entregados</th><th className="px-4 py-2.5 text-right">Stock restante</th><th className="px-4 py-2.5 text-right">% uso</th><th className="border-l border-border px-4 py-2.5 text-right">Stock asignado (unid.)</th><th className="px-4 py-2.5 text-right">Panetones usados</th><th className="px-4 py-2.5 text-right">Contactos</th><th className="px-4 py-2.5 text-right">Stock restante (unid.)</th><th className="px-4 py-2.5 text-right">% uso</th></tr>
        </thead>
        <tbody className="divide-y divide-border/40">
          {data.map((item) => <tr key={item.name} onClick={() => onSelect(item.name)} className="cursor-pointer transition-colors hover:bg-primary/[0.035]">
            <td className="max-w-[240px] px-4 py-2.5 font-semibold">{item.name}</td>
            <td className="border-l border-border px-4 py-2.5 text-right font-data">{formatNumber(item.canjesEntregados)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.canjesRealizados)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.canjesRestantes)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(usage(item.canjesRealizados, item.canjesEntregados), 1)}%</td>
            <td className="border-l border-border px-4 py-2.5 text-right font-data">{formatNumber(item.degustacionEntregada)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(usedTasting(item))}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(expectedLeads(item))}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.degustacionRestante)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(usage(usedTasting(item), item.degustacionEntregada), 1)}%</td>
          </tr>)}
        </tbody>
      </table>
    </div>
  </article>;
}

function RegionalStockTable({ rows }: { rows: SalesRow[] }) {
  const map = new Map<string, { region: string; ciudad: string; mercado: string; stockInicial: number; salidasTotales: number; stockFinal: number }>();
  rows.forEach((row) => {
    const region = regionDisplayName(row) || 'Sin dato';
    const ciudad = cityDisplayName(row) || 'Sin dato';
    const mercado = row.mercado || 'Sin dato';
    const key = `${region}|${ciudad}|${mercado}`;
    const current = map.get(key) ?? { region, ciudad, mercado, stockInicial: 0, salidasTotales: 0, stockFinal: 0 };
    current.stockInicial += row.canjesEntregados + row.stockDegustacionEntregado;
    current.salidasTotales += row.canjesRealizados + tastingStockUsed(row);
    current.stockFinal += row.stockCanjesRestante + row.stockDegustacionRestante;
    map.set(key, current);
  });
  const data = [...map.values()].sort((a, b) => b.stockInicial - a.stockInicial);
  const totals = data.reduce((summary, item) => ({
    stockInicial: summary.stockInicial + item.stockInicial,
    salidasTotales: summary.salidasTotales + item.salidasTotales,
    stockFinal: summary.stockFinal + item.stockFinal,
  }), { stockInicial: 0, salidasTotales: 0, stockFinal: 0 });
  const exportRows = data.map((item) => ({ Región: item.region, Ciudad: item.ciudad, Mercado: item.mercado, 'Stock inicial': item.stockInicial, 'Salidas totales': item.salidasTotales, 'Stock final': item.stockFinal }));
  return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id="kardex-stock-regional">
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4">
        <div><h3 className="font-display font-bold">Detalle de stock por región, ciudad y mercado</h3></div>
      <ElementExportActions targetId="kardex-stock-regional" fileName="stock-regional-ciudad" rows={exportRows} />
    </div>
    <div className="scrollbar-thin overflow-x-auto">
      <table className="w-full min-w-[680px] text-left text-[11px]">
         <thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Región</th><th className="px-4 py-2.5">Ciudad</th><th className="px-4 py-2.5">Mercado</th><th className="px-4 py-2.5 text-right">Stock inicial</th><th className="px-4 py-2.5 text-right">Salidas totales</th><th className="px-4 py-2.5 text-right">Stock final</th></tr></thead>
         <tbody className="divide-y divide-border/40">{data.map((item) => <tr key={`${item.region}-${item.ciudad}-${item.mercado}`} className="transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-2.5 font-semibold">{item.region}</td><td className="px-4 py-2.5">{item.ciudad}</td><td className="px-4 py-2.5">{item.mercado}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.stockInicial)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.salidasTotales)}</td><td className="px-4 py-2.5 text-right font-data font-semibold">{formatNumber(item.stockFinal)}</td></tr>)}</tbody>
         <tfoot className="border-t border-border bg-secondary/35"><tr><td colSpan={3} className="px-4 py-2.5 font-bold">Total general</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.stockInicial)}</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.salidasTotales)}</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.stockFinal)}</td></tr></tfoot>
      </table>
    </div>
  </article>;
}

function KardexProductTable({ data, kind, onSelect, degustacionKardex = [] }: { data: KardexRow[]; kind: 'canjes' | 'degustacion'; onSelect: (name: string) => void; degustacionKardex?: KardexRow[] }) {
  const canjes = kind === 'canjes';
  if (canjes) {
    const tastingSource = degustacionKardex[0];
    const tastingRow: KardexRow | undefined = tastingSource ? {
      ...tastingSource,
      name: 'Panetón (degustación)',
      canjesEntregados: tastingSource.degustacionEntregada,
      canjesRealizados: tastingSource.degustacionStockUtilizada ?? tastingSource.degustacionUtilizada / contactsPerPaneton(tastingSource.name),
      canjesRestantes: tastingSource.degustacionRestante,
    } : undefined;
    const productRows = tastingRow ? [...data, tastingRow] : data;
    const exportRows = productRows.map((item) => ({ Producto: item.name, 'Stock asignado': item.canjesEntregados, 'Unidades utilizadas': item.canjesRealizados, 'Stock actual': item.canjesRestantes }));
    const totals = productRows.reduce((sum, item) => ({
      assigned: sum.assigned + item.canjesEntregados,
      used: sum.used + item.canjesRealizados,
      remaining: sum.remaining + item.canjesRestantes,
    }), { assigned: 0, used: 0, remaining: 0 });
    return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id="kardex-tabla-canjes">
      <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4"><div><h3 className="font-display font-bold">Detalle por producto</h3></div><ElementExportActions targetId="kardex-tabla-canjes" fileName="kardex-canjes-productos" rows={exportRows} /></div>
      <div className="scrollbar-thin overflow-x-auto"><table className="w-full min-w-[620px] text-left text-[11px]"><thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Producto</th><th className="px-4 py-2.5 text-right">Stock<br />asignado</th><th className="px-4 py-2.5 text-right">Unidades<br />utilizadas</th><th className="px-4 py-2.5 text-right">Stock<br />actual</th></tr></thead><tbody className="divide-y divide-border/40">{productRows.map((item) => { const isTasting = item.name === 'Panetón (degustación)'; return <tr key={item.name} onClick={isTasting ? undefined : () => onSelect(item.name)} className={isTasting ? 'border-t border-border/70 bg-secondary/20' : 'cursor-pointer transition-colors hover:bg-primary/[0.035]'}><td className="px-4 py-2.5 font-semibold">{item.name}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.canjesEntregados)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.canjesRealizados)}</td><td className="px-4 py-2.5 text-right font-data font-semibold">{formatNumber(item.canjesRestantes)}</td></tr>; })}</tbody><tfoot className="border-t border-border bg-secondary/35"><tr><td className="px-4 py-2.5 font-bold">Total</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.assigned)}</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.used)}</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.remaining)}</td></tr></tfoot></table></div>
    </article>;
  }
  const rows = data.map((item) => {
    const panetonesUsed = item.degustacionStockUtilizada ?? item.degustacionUtilizada / contactsPerPaneton(item.name);
    const leadsExpected = item.degustacionUtilizada;
    return {
      name: item.name,
      assigned: item.degustacionEntregada,
      leads: item.degustacionUtilizada,
      panetonesUsed,
      leadsExpected,
      remaining: item.degustacionRestante,
      contactability: item.degustacionEntregada ? panetonesUsed / item.degustacionEntregada * 100 : 0,
    };
  });
  const exportRows = rows.map((item) => ({ Producto: item.name, 'Stock asignado (unidades)': item.assigned, 'Panetones utilizados': item.panetonesUsed, Contactos: item.leadsExpected, 'Stock restante (unidades)': item.remaining, 'Stock % uso': item.contactability }));
  return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id={`kardex-tabla-${kind}`}>
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4"><div><h3 className="font-display font-bold">Detalle por producto</h3></div><ElementExportActions targetId={`kardex-tabla-${kind}`} fileName={`kardex-${kind}-productos`} rows={exportRows} /></div>
    <div className="scrollbar-thin overflow-x-auto"><table className="w-full min-w-[800px] text-left text-[11px]"><thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Producto</th><th className="px-4 py-2.5 text-right">Stock asignado</th><th className="px-4 py-2.5 text-right">Panetones usados</th><th className="px-4 py-2.5 text-right">Contactos</th><th className="px-4 py-2.5 text-right">Stock restante</th><th className="px-4 py-2.5 text-right">% uso</th></tr></thead><tbody className="divide-y divide-border/40">{rows.map((item) => <tr key={item.name} onClick={() => onSelect(item.name)} className="cursor-pointer transition-colors hover:bg-primary/[0.035]"><td className="px-4 py-2.5 font-semibold">{item.name}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.assigned)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.panetonesUsed)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.leadsExpected)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.remaining)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.contactability, 1)}%</td></tr>)}</tbody></table></div>
  </article>;
}

function RegionalStockByKindTable({ rows, kind }: { rows: SalesRow[]; kind: 'canjes' | 'degustacion' }) {
  const canjes = kind === 'canjes';
  if (canjes && rows.some((row) => row.tipo === 'ASIGNACION_CANJE')) {
    const productLabel = canjeProductLabel;
    const grouped = new Map<string, { ciudad: string; mercado: string; products: Map<string, { assigned: number; used: number; remaining: number }> }>();
    rows.filter((row) => row.tipo === 'ASIGNACION_CANJE').forEach((row) => {
      const ciudad = cityDisplayName(row) || 'Sin dato';
      const mercado = row.mercado || 'Sin dato';
      const producto = productLabel(row.producto || 'Sin dato');
      const key = JSON.stringify([ciudad, mercado]);
      const current = grouped.get(key) ?? { ciudad, mercado, products: new Map() };
      const amounts = current.products.get(producto) ?? { assigned: 0, used: 0, remaining: 0 };
      amounts.assigned += row.canjesEntregados;
      amounts.used += row.canjesRealizados;
      amounts.remaining += row.stockCanjesRestante;
      current.products.set(producto, amounts);
      grouped.set(key, current);
    });
    const data = [...grouped.values()].sort((a, b) => a.ciudad.localeCompare(b.ciudad) || a.mercado.localeCompare(b.mercado));
    const preferredProducts = ['Avena Clásica', 'Spaghetti', 'Batea', 'Mandil'];
    const zoneOrder = ZONE_CANJE_PRODUCTS.map((item) => item.name);
    const extraProducts = [...new Set(data.flatMap((item) => [...item.products.keys()]))]
      .filter((product) => !preferredProducts.includes(product))
      .sort((a, b) => (zoneOrder.indexOf(a) + 1 || 99) - (zoneOrder.indexOf(b) + 1 || 99) || a.localeCompare(b));
    const products = [...preferredProducts, ...extraProducts];
    const totalsByProduct = new Map(products.map((product) => [product, { assigned: 0, used: 0, remaining: 0 }]));
    data.forEach((item) => item.products.forEach((amounts, product) => {
      const total = totalsByProduct.get(product);
      if (!total) return;
      total.assigned += amounts.assigned;
      total.used += amounts.used;
      total.remaining += amounts.remaining;
    }));
    const exportRows = data.map((item) => {
      const exportRow: Record<string, unknown> = { Ciudad: item.ciudad, Mercado: item.mercado };
      products.forEach((product) => {
        const amounts = item.products.get(product) ?? { assigned: 0, used: 0, remaining: 0 };
        exportRow[`${product} - Stock asignado`] = amounts.assigned;
        exportRow[`${product} - Unidades utilizadas`] = amounts.used;
        exportRow[`${product} - Stock actual`] = amounts.remaining;
      });
      return exportRow;
    });
    return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id="kardex-canjes-promotor">
      <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4"><div><h3 className="font-display font-bold">Stock de canjes por ciudad y mercado</h3></div><ElementExportActions targetId="kardex-canjes-promotor" fileName="kardex-canjes-por-ciudad-y-mercado" rows={exportRows} /></div>
      <div className="scrollbar-thin overflow-x-auto"><table className="w-full min-w-[1440px] text-left text-[11px]"><thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th rowSpan={2} className="px-4 py-2.5 align-middle">Ciudad</th><th rowSpan={2} className="px-4 py-2.5 align-middle">Mercado</th>{products.map((product) => <th key={product} colSpan={3} className="border-l border-border px-3 py-2.5 text-center">{product}</th>)}</tr><tr>{products.map((product) => <Fragment key={product}><th className="border-l border-border px-3 py-2.5 text-right">Stock asignado</th><th className="px-3 py-2.5 text-right">Unidades utilizadas</th><th className="px-3 py-2.5 text-right">Stock actual</th></Fragment>)}</tr></thead><tbody className="divide-y divide-border/40">{data.map((item) => <tr key={`${item.ciudad}-${item.mercado}`}><td className="px-4 py-2.5 font-semibold">{item.ciudad}</td><td className="px-4 py-2.5">{item.mercado}</td>{products.map((product) => { const amounts = item.products.get(product) ?? { assigned: 0, used: 0, remaining: 0 }; return <Fragment key={product}><td className="border-l border-border/60 px-3 py-2.5 text-right font-data">{formatNumber(amounts.assigned)}</td><td className="px-3 py-2.5 text-right font-data">{formatNumber(amounts.used)}</td><td className="px-3 py-2.5 text-right font-data font-semibold">{formatNumber(amounts.remaining)}</td></Fragment>; })}</tr>)}</tbody><tfoot className="border-t border-border bg-secondary/35"><tr><td colSpan={2} className="px-4 py-2.5 font-bold">Total general</td>{products.map((product) => { const total = totalsByProduct.get(product) ?? { assigned: 0, used: 0, remaining: 0 }; return <Fragment key={product}><td className="border-l border-border px-3 py-2.5 text-right font-data font-bold">{formatNumber(total.assigned)}</td><td className="px-3 py-2.5 text-right font-data font-bold">{formatNumber(total.used)}</td><td className="px-3 py-2.5 text-right font-data font-bold">{formatNumber(total.remaining)}</td></Fragment>; })}</tr></tfoot></table></div>
    </article>;
  }
  const grouped = new Map<string, { region: string; ciudad: string; mercado: string; assigned: number; used: number; usedUnits: number; remaining: number }>();
  rows.forEach((row) => {
    if (!canjes && !row.stockDegustacionEntregado && !row.stockDegustacionRestante && !row.degustacionUtilizada && !tastingStockUsed(row)) return;
    const region = regionDisplayName(row) || 'Sin dato';
    const ciudad = cityDisplayName(row) || 'Sin dato';
    const mercado = row.mercado || 'Sin dato';
    const key = `${region}|${ciudad}|${mercado}`;
    const current = grouped.get(key) ?? { region, ciudad, mercado, assigned: 0, used: 0, usedUnits: 0, remaining: 0 };
    current.assigned += canjes ? row.canjesEntregados : row.stockDegustacionEntregado;
    current.used += canjes ? row.canjesRealizados : row.degustacionUtilizada;
    const panetonesUsed = tastingStockUsed(row);
    current.usedUnits += canjes ? row.canjesRealizados : panetonesUsed;
    current.remaining += canjes ? row.stockCanjesRestante : row.stockDegustacionRestante;
    grouped.set(key, current);
  });
  const data = [...grouped.values()].sort((a, b) => b.assigned - a.assigned);
  const totals = data.reduce((sum, item) => ({ assigned: sum.assigned + item.assigned, used: sum.used + item.used, usedUnits: sum.usedUnits + item.usedUnits, remaining: sum.remaining + item.remaining }), { assigned: 0, used: 0, usedUnits: 0, remaining: 0 });
  const exportRows = data.map((item) => canjes
    ? { Región: item.region, Ciudad: item.ciudad, Mercado: item.mercado, 'Stock asignado': item.assigned, 'Canjes entregados': item.used, 'Stock restante': item.remaining }
    : { Región: item.region, Ciudad: item.ciudad, Mercado: item.mercado, 'Stock asignado (unidades)': item.assigned, 'Contacto': item.used, 'Panetones utilizados': item.usedUnits, 'Stock restante (unidades)': item.remaining });
  return <article className="panel mt-6 overflow-hidden rounded-xl" data-export-id={`kardex-territorial-${kind}`}>
    <div className="flex items-start justify-between gap-3 border-b border-border p-3.5 sm:p-4"><div><h3 className="font-display font-bold">Detalle por región, ciudad y mercado</h3></div><ElementExportActions targetId={`kardex-territorial-${kind}`} fileName={`kardex-${kind}-territorial`} rows={exportRows} /></div>
      <div className="scrollbar-thin overflow-x-auto"><table className="w-full min-w-[1120px] text-left text-[11px]"><thead className="bg-secondary/55 text-[10px] uppercase tracking-[0.1em] text-muted-foreground"><tr><th className="px-4 py-2.5">Región</th><th className="px-4 py-2.5">Ciudad</th><th className="px-4 py-2.5">Mercado</th><th className="px-4 py-2.5 text-right">{canjes ? <>Stock<br />asignado</> : <>Stock asignado<br />(unid.)</>}</th><th className="px-4 py-2.5 text-right">{canjes ? <>Canjes<br />entregados</> : <>Contactos<br />registrados</>}</th>{!canjes && <th className="px-4 py-2.5 text-right">Panetones<br />usados</th>}<th className="px-4 py-2.5 text-right">{canjes ? <>Stock<br />restante</> : <>Stock restante<br />(unid.)</>}</th></tr></thead><tbody className="divide-y divide-border/40">{data.map((item) => <tr key={`${item.region}-${item.ciudad}-${item.mercado}`}><td className="px-4 py-2.5 font-semibold">{item.region}</td><td className="px-4 py-2.5">{item.ciudad}</td><td className="px-4 py-2.5">{item.mercado}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.assigned)}</td><td className="px-4 py-2.5 text-right font-data">{formatNumber(item.used)}</td>{!canjes && <td className="px-4 py-2.5 text-right font-data">{formatNumber(item.usedUnits)}</td>}<td className="px-4 py-2.5 text-right font-data font-semibold">{formatNumber(item.remaining)}</td></tr>)}</tbody><tfoot className="border-t border-border bg-secondary/35"><tr><td colSpan={3} className="px-4 py-2.5 font-bold">Total general</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.assigned)}</td><td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.used)}</td>{!canjes && <td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.usedUnits)}</td>}<td className="px-4 py-2.5 text-right font-data font-bold">{formatNumber(totals.remaining)}</td></tr></tfoot></table></div>
  </article>;
}

function LoadingState() {
  return <div className="space-y-5"><div className="h-36 animate-pulse rounded-xl bg-muted" /><div className="grid grid-cols-1 gap-3 sm:grid-cols-4">{[1, 2, 3, 4].map((item) => <div key={item} className="h-36 animate-pulse rounded-xl bg-muted" />)}</div><div className="h-[420px] animate-pulse rounded-xl bg-muted" /></div>;
}

function NoDataState({ onLoad, canManageData }: { onLoad: () => void; canManageData: boolean }) {
  return <div className="flex min-h-[60vh] flex-col items-center justify-center text-center"><div className="mb-5 flex h-16 w-16 items-center justify-center rounded-xl bg-secondary text-primary"><FileSpreadsheet className="h-7 w-7" /></div><h2 className="font-display text-2xl font-bold">{canManageData ? 'Tu tablero está listo para una base' : 'La base todavía no está disponible'}</h2><p className="mt-2 max-w-md text-sm text-muted-foreground">{canManageData ? 'Carga un Excel con las columnas de ventas para convertirlo en señales accionables. Todo el procesamiento ocurre en este navegador.' : 'Solicita al Analista que cargue la base Excel para visualizar el reporte.'}</p>{canManageData && <button onClick={onLoad} className="mt-6 flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:-translate-y-0.5"><Upload className="h-4 w-4" /> Cargar archivo Excel</button>}</div>;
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
        <div className="mt-7 flex flex-col gap-3 sm:flex-row"><Link href="/dashboard" className="rounded-xl bg-primary px-5 py-2.5 text-center text-sm font-bold text-primary-foreground hover:bg-primary/90">Ingreso Cliente</Link><Link href="/analista" className="rounded-xl border border-border bg-card px-5 py-2.5 text-center text-sm font-bold hover:border-primary hover:text-primary">Acceso Analista</Link></div>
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
      <Link href="/" className="mb-8 flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-primary-foreground"><TrendingUp className="h-5 w-5" /></div><div><p className="font-display text-[17px] font-bold">BELOW TRADE</p><p className="text-[10px] uppercase tracking-[0.18em] text-muted-foreground">comercial</p></div></Link>
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-primary"><LockKeyhole className="h-5 w-5" /></div>
      <h1 className="mt-5 font-display text-3xl font-bold tracking-tight">Acceso Analista</h1>
      <p className="mt-2 text-sm text-muted-foreground">Ingresa tus credenciales para administrar la base Excel.</p>
      <form onSubmit={submit} className="mt-7 space-y-4">
        <label className="block"><span className="mb-1.5 block text-xs font-bold text-foreground">Usuario</span><input value={username} onChange={(event) => setUsername(event.target.value)} autoComplete="username" inputMode="numeric" required className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
        <label className="block"><span className="mb-1.5 block text-xs font-bold text-foreground">Contraseña</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" required className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15" /></label>
        {error && <p role="alert" className="rounded-xl border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs font-semibold text-destructive">{error}</p>}
        <button disabled={submitting} className="flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60"><LockKeyhole className="h-4 w-4" />{submitting ? 'Verificando…' : 'Ingresar como Analista'}</button>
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
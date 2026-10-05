import { expect, test } from "@playwright/test";

const salesRows = [
  {
    codigoVenta: "brand-mix-1",
    fecha: "2026-10-03",
    promotor: "Promotora A",
    rolPromotor: "Promotora",
    cliente: "Cliente A",
    categoriaCliente: "Abarrotes",
    mercado: "La Hermelinda",
    region: "La Libertad",
    departamento: "La Libertad",
    provincia: "Trujillo",
    distrito: "Trujillo",
    tipo: "VENTA",
    producto: "AVENA CLÁSICA | SPAGUETTI",
    unidadesPorMarca: "AVENA CLÁSICA: 6 · SPAGUETTI: 4",
    montoUnitario: 10,
    unidadesTotales: 10,
    peso: 0,
    ingresoTotal: 100,
    bonificacion: "",
    numeroCanjes: 0,
    comentario: "",
    stockDegustacionEntregado: 0,
    degustacionUtilizada: 0,
    stockDegustacionRestante: 0,
    canjesEntregados: 0,
    canjesRealizados: 0,
    stockCanjesRestante: 0,
    detalleStockCanjesRestante: "",
    estado: "REGISTRADA",
  },
  {
    codigoVenta: "brand-mix-2",
    fecha: "2026-10-04",
    promotor: "Promotora B",
    rolPromotor: "Promotora",
    cliente: "Cliente B",
    categoriaCliente: "Abarrotes",
    mercado: "Palermo",
    region: "Lambayeque",
    departamento: "Lambayeque",
    provincia: "Chiclayo",
    distrito: "Chiclayo",
    tipo: "VENTA",
    producto: "BATEA",
    unidadesPorMarca: "BATEA: 8",
    montoUnitario: 15,
    unidadesTotales: 8,
    peso: 0,
    ingresoTotal: 120,
    bonificacion: "",
    numeroCanjes: 0,
    comentario: "",
    stockDegustacionEntregado: 0,
    degustacionUtilizada: 0,
    stockDegustacionRestante: 0,
    canjesEntregados: 0,
    canjesRealizados: 0,
    stockCanjesRestante: 0,
    detalleStockCanjesRestante: "",
    estado: "REGISTRADA",
  },
];

salesRows.push({
  ...salesRows[0],
  codigoVenta: "presentation-sale",
  producto: "TODINNO BOLSA 900",
  unidadesPorMarca: "TODINNO BOLSA 900: 2",
  unidadesTotales: 2,
  ingresoTotal: 20,
});

test("Gestión por Marcas abre y aplica los filtros de marca y mercado", async ({ page }) => {
  await page.route("**/api/analyst/session", (route) => route.fulfill({ json: { authenticated: false } }));
  await page.route("**/api/dashboard/data", (route) => route.fulfill({
    json: {
      rows: salesRows,
      stockRows: [],
      marketTastingRows: [],
      productBrandCatalog: [
        { sku: "SKU-AVENA", product: "AVENA CLÁSICA", brand: "TODINNO" },
        { sku: "SKU-SPAGUETTI", product: "SPAGUETTI", brand: "PASQUALINO" },
        { sku: "SKU-BATEA", product: "BATEA", brand: "COSTA" },
        { sku: "SKU-TODINNO-BOLSA", product: "TODINNO BOLSA 900", brand: "TODINNO" },
      ],
      source: "Datos de prueba",
    },
  }));
  await page.route("**/api/dashboard/events", (route) => route.fulfill({
    status: 200,
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    body: ": connected\n\n",
  }));

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/dashboard");
  await expect(page.getByTestId("presentation-units-chart")).toHaveCount(0);
  const navButton = page.getByTestId("button-nav-brand-management");
  await expect(navButton).toBeVisible();
  await navButton.click();

  await expect(page.getByTestId("brand-management-view")).toBeVisible();
  await expect(page.getByTestId("presentation-units-chart")).toBeVisible();
  await expect(page.getByTestId("presentation-value-bolsa")).toContainText("2");
  await expect(page.getByTestId("notice-brand-revenue-estimate")).toHaveCount(0);
  await expect(page.getByTestId("summary-unattributed-sales")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Rendimiento comercial de las marcas" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Rendimiento por marca" })).toBeVisible();
  await expect(page.getByTestId("row-brand-todinno")).toBeVisible();
  await expect(page.getByTestId("row-brand-pasqualino")).toBeVisible();
  await expect(page.getByTestId("row-brand-costa")).toBeVisible();
  await expect(page.getByTestId("row-brand-avena-clasica")).toHaveCount(0);
  const solesDonut = page.getByTestId("donut-brand-soles");
  const unitsDonut = page.getByTestId("donut-brand-unidades");
  await expect(solesDonut).toHaveAttribute("data-total", "240");
  await expect(unitsDonut).toHaveAttribute("data-total", "20");
  await page.setViewportSize({ width: 1680, height: 1000 });
  const donutRowBox = await page.getByTestId("brand-share-donuts").boundingBox();
  const tableBox = await page.getByTestId("table-brand-performance").boundingBox();
  const performanceBox = await page.getByTestId("section-brand-performance").boundingBox();
  const tableViewportWidth = await page.getByTestId("table-brand-performance").evaluate((table) => table.parentElement?.clientWidth ?? 0);
  const marketLayoutBox = await page.getByTestId("brand-management-performance-layout").boundingBox();
  const marketPanelBox = await page.getByTestId("section-brand-market-performance").boundingBox();
  const solesDonutBox = await solesDonut.boundingBox();
  const unitsDonutBox = await unitsDonut.boundingBox();
  expect(donutRowBox && tableBox && performanceBox && marketLayoutBox && marketPanelBox && solesDonutBox && unitsDonutBox).toBeTruthy();
  expect(donutRowBox!.y).toBeLessThan(tableBox!.y);
  expect(Math.abs(solesDonutBox!.y - unitsDonutBox!.y)).toBeLessThan(1);
  expect(performanceBox!.width).toBeLessThanOrEqual(840);
  expect(tableBox!.width).toBeGreaterThanOrEqual(performanceBox!.width - 4);
  expect(tableBox!.width).toBeGreaterThanOrEqual(tableViewportWidth - 1);
  expect(marketPanelBox!.width).toBeGreaterThanOrEqual(marketLayoutBox!.width * 0.38);
  const performanceLayout = page.getByTestId("brand-management-performance-layout");
  const gridColumns = await performanceLayout.evaluate((element) => getComputedStyle(element).gridTemplateColumns);
  expect(gridColumns.trim().split(/\s+/)).toHaveLength(2);
  await expect(page.getByTestId("section-brand-market-performance")).toBeVisible();
  const costaPalermoBar = page.getByTestId("bar-brand-market-costa-palermo");
  await expect(costaPalermoBar).toHaveAttribute("data-units", "8");
  await expect(costaPalermoBar).toHaveCSS("background-color", "rgb(238, 128, 98)");
  const costaBarWidth = await costaPalermoBar.evaluate((element) => element.getBoundingClientRect().width);
  expect(costaBarWidth).toBeGreaterThan(0);

  await page.getByTestId("button-select-brand-pasqualino").click();
  await expect(page.getByTestId("row-brand-pasqualino")).toBeVisible();
  await expect(page.getByTestId("row-brand-todinno")).toHaveCount(0);
  await expect(page.getByTestId("row-brand-costa")).toHaveCount(0);
  await expect(solesDonut).toHaveAttribute("data-total", "40");
  await expect(unitsDonut).toHaveAttribute("data-total", "4");
  await expect(costaPalermoBar).toHaveCount(0);
  await page.getByTestId("button-select-brand-pasqualino").click();
  await expect(page.getByTestId("row-brand-todinno")).toBeVisible();
  await expect(page.getByTestId("row-brand-costa")).toBeVisible();

  await page.getByTestId("button-select-brand-todinno").click();
  await expect(page.getByTestId("row-brand-costa")).toHaveCount(0);
  await page.getByTestId("button-select-brand-todinno").click();
  await expect(page.getByTestId("row-brand-costa")).toBeVisible();

  await page.getByTestId("button-select-market-chart-palermo").click();
  await expect(page.getByTestId("row-brand-todinno")).toHaveCount(0);
  await expect(page.getByTestId("row-brand-costa")).toBeVisible();
  await expect(page.getByTestId("bar-brand-market-costa-palermo")).toHaveAttribute("data-units", "8");
  await expect(page.getByTestId("presentation-value-bolsa")).toContainText("0");
});
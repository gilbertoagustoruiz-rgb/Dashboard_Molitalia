import { expect, test } from "@playwright/test";

const stockRow = (
  warehouseId: string,
  warehouse: string,
  product: string,
  balance: number | null,
  type = "ALMACEN_CANJE",
  usage = 0,
) => ({
  codigoVenta: `${warehouseId}-${product}`,
  fecha: "2026-10-06",
  promotor: "",
  rolPromotor: "",
  cliente: "",
  categoriaCliente: "Sin categoría",
  almacenId: warehouseId,
  almacen: warehouse,
  mercadosAlmacen: [],
  mercado: "",
  region: "",
  departamento: "",
  provincia: "",
  distrito: "",
  tipo: type,
  producto: product,
  unidadesPorMarca: "",
  montoUnitario: 0,
  unidadesTotales: 0,
  ingresoTotal: 0,
  bonificacion: "",
  numeroCanjes: 0,
  stockDegustacionEntregado: 0,
  degustacionUtilizada: 0,
  stockDegustacionRestante: 0,
  canjesEntregados: 0,
  canjesRealizados: 0,
  stockCanjesRestante: balance ?? 0,
  detalleStockCanjesRestante: "",
  saldoAlmacen: balance,
  consumoCanjeAlmacen: type === "ALMACEN_CANJE" ? usage : 0,
  consumoDegustacionAlmacen: type === "ALMACEN_DEGUSTACION" ? usage : 0,
  estado: "SINCRONIZADO",
});

test("Kardex alerta por Avena y Spaghetti con saldo de 40 unidades o menos", async ({ page }) => {
  await page.route("**/api/analyst/session", (route) => route.fulfill({ json: { authenticated: false } }));
  await page.route(/\/api\/dashboard\/data(?:\?.*)?$/, (route) => {
    return route.fulfill({
    json: {
      rows: [],
      stockRows: [
        stockRow("W-TRU", "Trujillo", "AVENA", 40, "ALMACEN_CANJE", 3),
        stockRow("W-TRU", "Trujillo", "SPAGUETTI", 0, "ALMACEN_CANJE", 7),
        stockRow("W-CUS", "Cusco", "AVENA", 41),
        stockRow("W-CUS", "Cusco", "BATEA", 5),
        stockRow("W-CUS", "Cusco", "PANETON_900G", 8, "ALMACEN_DEGUSTACION", 2),
        stockRow("W-OLD", "Almacén personal", "AVENA", 0, "ASIGNACION_CANJE"),
        stockRow("W-UNK", "Sin saldo", "SPAGHETTI", null),
      ],
      marketTastingRows: [
        {
          marketId: "M-HER", region: "NORTE", city: "TRUJILLO", market: "LA HERMELINDA",
          warehouseId: "W-TRU", warehouse: "TRUJILLO", productId: "PANETON_900G",
          product: "Panetón 900 g", initialStockWarehouse: 48, contactsExpected: 560, panetonesUsed: 7,
        },
        {
          marketId: "M-PRO", region: "LIMA", city: "LIMA", market: "PRODUCTORES",
          warehouseId: "W-LIM", warehouse: "PRODUCTORES", productId: "PANETON_900G",
          product: "Panetón 900 g", initialStockWarehouse: 216, contactsExpected: 2170, panetonesUsed: 28,
        },
      ],
      productBrandCatalog: [],
      stockModel: "warehouse",
      source: "Datos de prueba",
    },
    });
  });
  await page.route("**/api/dashboard/events", (route) => route.fulfill({
    status: 200,
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    body: ": connected\n\n",
  }));

  await page.setViewportSize({ width: 1024, height: 1000 });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /Kardex promocional/i }).click();

  const alerts = page.getByTestId("warehouse-low-stock-alerts");
  await expect(alerts).toBeVisible();
  await expect(alerts.locator("li")).toHaveCount(2);
  await expect(page.getByTestId("warehouse-low-stock-w-tru-avena")).toContainText("40 und.");
  await expect(page.getByTestId("warehouse-low-stock-w-tru-spaghetti")).toContainText("0 und.");
  await expect(page.getByTestId("warehouse-low-stock-w-cus-avena")).toHaveCount(0);

  const stockSummary = page.getByTestId("warehouse-stock-summary");
  await expect(stockSummary.locator('[data-testid^="warehouse-stock-row-"]')).toHaveCount(2);
  await expect(page.getByTestId("warehouse-stock-row-w-tru")).toContainText("50");
  await expect(page.getByTestId("warehouse-stock-row-w-tru")).toContainText("10");
  await expect(page.getByTestId("warehouse-stock-row-w-tru")).toContainText("40");
  await expect(page.getByTestId("warehouse-stock-row-w-cus")).toContainText("56");
  await expect(page.getByTestId("warehouse-stock-row-w-cus")).toContainText("2");
  await expect(page.getByTestId("warehouse-stock-row-w-cus")).toContainText("54");
  await expect(stockSummary).not.toContainText("Almacén personal");
  await expect(stockSummary).not.toContainText("Sin saldo");
  await expect(stockSummary).toContainText("Total general");

  const panels = [
    page.getByTestId("global-warehouse-inventory"),
    stockSummary,
    page.getByTestId("warehouse-market-details"),
  ];
  await expect(panels[2]).toContainText("LA HERMELINDA");
  await expect(panels[2]).toContainText("PRODUCTORES");
  await expect(panels[2]).toContainText("2,170");
  const tableMetrics = await Promise.all(panels.map((panel) => panel.locator("table").evaluate((table) => ({
    tableLayout: getComputedStyle(table).tableLayout,
    tableWidth: table.getBoundingClientRect().width,
    tableScrollWidth: table.scrollWidth,
    parentClientWidth: table.parentElement?.clientWidth ?? 0,
  }))));
  for (const metrics of tableMetrics) {
    expect(metrics.tableLayout).toBe("fixed");
    expect(metrics.tableWidth).toBeLessThanOrEqual(metrics.parentClientWidth + 1);
    expect(metrics.tableScrollWidth).toBeLessThanOrEqual(metrics.parentClientWidth + 1);
  }
  const desktopBounds = await Promise.all(panels.map((panel) => panel.boundingBox()));
  expect(desktopBounds.every(Boolean)).toBe(true);
  const [globalBounds, warehouseBounds, marketBounds] = desktopBounds;
  expect(globalBounds).not.toBeNull();
  expect(warehouseBounds).not.toBeNull();
  expect(marketBounds).not.toBeNull();
  expect(warehouseBounds!.x).toBeGreaterThan(globalBounds!.x);
  expect(marketBounds!.x).toBeGreaterThan(warehouseBounds!.x);
  expect(Math.abs(globalBounds!.width - warehouseBounds!.width)).toBeLessThan(2);
  expect(Math.abs(warehouseBounds!.width - marketBounds!.width)).toBeLessThan(2);
  expect(Math.abs(globalBounds!.y - warehouseBounds!.y)).toBeLessThan(2);
  expect(Math.abs(warehouseBounds!.y - marketBounds!.y)).toBeLessThan(2);
  expect(Math.abs(globalBounds!.height - warehouseBounds!.height)).toBeLessThan(2);
  expect(Math.abs(warehouseBounds!.height - marketBounds!.height)).toBeLessThan(2);

  await page.setViewportSize({ width: 768, height: 1000 });
  const mobileBounds = await Promise.all(panels.map((panel) => panel.boundingBox()));
  expect(mobileBounds.every(Boolean)).toBe(true);
  const [mobileGlobal, mobileWarehouse, mobileMarket] = mobileBounds;
  expect(Math.abs(mobileGlobal!.x - mobileWarehouse!.x)).toBeLessThan(2);
  expect(Math.abs(mobileWarehouse!.x - mobileMarket!.x)).toBeLessThan(2);
  expect(mobileWarehouse!.y).toBeGreaterThan(mobileGlobal!.y);
  expect(mobileMarket!.y).toBeGreaterThan(mobileWarehouse!.y);
});

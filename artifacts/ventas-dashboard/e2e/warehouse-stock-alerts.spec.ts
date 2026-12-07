import { expect, test } from "@playwright/test";

const stockRow = (
  warehouseId: string,
  warehouse: string,
  product: string,
  balance: number | null,
  type = "ALMACEN_CANJE",
  usage = 0,
  region = "",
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
  region,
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

test("Kardex aplica umbrales de stock bajo distintos según la región del almacén", async ({ page }) => {
  await page.route("**/api/analyst/session", (route) => route.fulfill({ json: { authenticated: false } }));
  await page.route(/\/api\/dashboard\/data(?:\?.*)?$/, (route) => {
    return route.fulfill({
    json: {
      rows: [],
      stockRows: [
        stockRow("W-TRU", "Trujillo", "AVENA", 100, "ALMACEN_CANJE", 3, "NORTE"),
        stockRow("W-TRU", "Trujillo", "SPAGUETTI", 0, "ALMACEN_CANJE", 7, "NORTE"),
        stockRow("W-CUS", "Cusco", "AVENA", 101, "ALMACEN_CANJE", 0, "SUR"),
        stockRow("W-CUS", "Cusco", "BATEA", 5, "ALMACEN_CANJE", 0, "SUR"),
        stockRow("W-CUS", "Cusco", "PANETON_900G", 8, "ALMACEN_DEGUSTACION", 2, "SUR"),
        stockRow("W-LIM", "Productores", "AVENA", 150, "ALMACEN_CANJE", 0, "LIMA"),
        stockRow("W-LIM", "Productores", "SPAGUETTI", 151, "ALMACEN_CANJE", 0, "LIMA"),
        stockRow("W-OLD", "Almacén personal", "AVENA", 0, "ASIGNACION_CANJE"),
        stockRow("W-UNK", "Sin saldo", "SPAGHETTI", null),
        ...Array.from({ length: 12 }, (_, index) =>
          stockRow(`W-EX-${index + 1}`, `Almacén de prueba ${index + 1}`, "AVENA", 101 + index, "ALMACEN_CANJE", 0, "NORTE"),
        ),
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
        ...Array.from({ length: 12 }, (_, index) => ({
          marketId: `M-EX-${index + 1}`,
          region: "NORTE",
          city: "TRUJILLO",
          market: `Mercado de prueba ${index + 1}`,
          warehouseId: `W-MEX-${index + 1}`,
          warehouse: `Almacén de prueba ${index + 1}`,
          productId: "PANETON_900G",
          product: "Panetón 900 g",
          initialStockWarehouse: 80 + index,
          contactsExpected: 300 + index,
          panetonesUsed: 2 + index,
        })),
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

  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /Kardex promocional/i }).click();

  const canjeChart = page.getByRole("img", { name: /por producto de canje/ });
  const tastingChart = page.getByRole("img", { name: /para panetones/ });
  const canjeValueLabels = canjeChart.locator(".recharts-label-list text");
  const tastingValueLabels = tastingChart.locator(".recharts-label-list text");
  await expect(canjeValueLabels).toHaveCount(12);
  await expect(tastingValueLabels).toHaveCount(6);
  expect((await canjeValueLabels.allTextContents()).every(Boolean)).toBe(true);
  expect((await tastingValueLabels.allTextContents()).every(Boolean)).toBe(true);

  const alerts = page.getByTestId("warehouse-low-stock-alerts");
  await expect(alerts).toBeVisible();
  await expect(alerts.locator("li")).toHaveCount(3);
  const alertItemHeights = await alerts.locator("li").evaluateAll((items) =>
    items.map((item) => item.getBoundingClientRect().height),
  );
  for (const height of alertItemHeights) expect(height).toBeLessThan(45);
  const alertWidth = await alerts.evaluate((element) => ({
    width: element.getBoundingClientRect().width,
    parentWidth: element.parentElement?.getBoundingClientRect().width ?? 0,
  }));
  expect(alertWidth.width / alertWidth.parentWidth).toBeGreaterThan(0.92);
  expect(alertWidth.width / alertWidth.parentWidth).toBeLessThan(0.96);
  await expect(alerts).toContainText("Lima ≤150 / otras regiones ≤100 und.");
  await expect(alerts).toContainText("150 unidades o menos en Lima; 100 o menos en otras regiones.");
  await expect(page.getByTestId("warehouse-low-stock-w-tru-avena")).toContainText("100 und.");
  await expect(page.getByTestId("warehouse-low-stock-w-tru-avena")).toContainText("NORTE ≤100");
  await expect(page.getByTestId("warehouse-low-stock-w-tru-spaghetti")).toContainText("0 und.");
  await expect(page.getByTestId("warehouse-low-stock-w-lim-avena")).toContainText("150 und.");
  await expect(page.getByTestId("warehouse-low-stock-w-lim-avena")).toContainText("LIMA ≤150");
  await expect(page.getByTestId("warehouse-low-stock-w-lim-spaghetti")).toHaveCount(0);
  await expect(page.getByTestId("warehouse-low-stock-w-cus-avena")).toHaveCount(0);

  const stockSummary = page.getByTestId("warehouse-stock-summary");
  await expect(stockSummary.locator('[data-testid^="warehouse-stock-row-"]')).toHaveCount(15);
  await expect(page.getByTestId("warehouse-stock-row-w-tru")).toContainText("110");
  await expect(page.getByTestId("warehouse-stock-row-w-tru")).toContainText("10");
  await expect(page.getByTestId("warehouse-stock-row-w-tru")).toContainText("100");
  await expect(page.getByTestId("warehouse-stock-row-w-cus")).toContainText("116");
  await expect(page.getByTestId("warehouse-stock-row-w-cus")).toContainText("2");
  await expect(page.getByTestId("warehouse-stock-row-w-cus")).toContainText("114");
  await expect(stockSummary).not.toContainText("Almacén personal");
  await expect(stockSummary).not.toContainText("Sin saldo");
  await expect(stockSummary).toContainText("Total general");

  const warehouseStockMatrix = page.locator('[data-export-id="almacen-canje-y-degustacion-por-almacen"]');
  await expect(warehouseStockMatrix).toContainText("Stock de canjes y degustación por ciudad y almacén");
  await expect(warehouseStockMatrix).toContainText("Panetón 900 g");
  const tastingWarehouseRow = warehouseStockMatrix.locator("tbody tr").filter({ hasText: "Cusco" });
  await expect(tastingWarehouseRow).toContainText("10");
  await expect(tastingWarehouseRow).toContainText("2");
  await expect(tastingWarehouseRow).toContainText("8");
  const matrixScroll = await warehouseStockMatrix.locator("table").evaluate((table) => {
    const wrapper = table.parentElement as HTMLElement;
    wrapper.scrollLeft = wrapper.scrollWidth;
    const wrapperLeft = wrapper.getBoundingClientRect().left;
    const cityCell = table.querySelector("tbody tr td:first-child")!;
    const warehouseCell = table.querySelector("tbody tr td:nth-child(2)")!;
    return {
      height: wrapper.clientHeight,
      cityOffset: cityCell.getBoundingClientRect().left - wrapperLeft,
      warehouseOffset: warehouseCell.getBoundingClientRect().left - wrapperLeft,
      cityPosition: getComputedStyle(cityCell).position,
      warehousePosition: getComputedStyle(warehouseCell).position,
    };
  });
  expect(matrixScroll.height).toBeLessThanOrEqual(420);
  expect(matrixScroll.cityPosition).toBe("sticky");
  expect(matrixScroll.warehousePosition).toBe("sticky");
  expect(matrixScroll.cityOffset).toBeGreaterThanOrEqual(-1);
  expect(matrixScroll.cityOffset).toBeLessThan(2);
  expect(matrixScroll.warehouseOffset).toBeGreaterThanOrEqual(139);
  expect(matrixScroll.warehouseOffset).toBeLessThan(142);

  const panels = [
    page.getByTestId("global-warehouse-inventory"),
    stockSummary,
    page.getByTestId("warehouse-market-details"),
  ];
  await expect(panels[2]).toContainText("LA HERMELINDA");
  await expect(panels[2]).toContainText("PRODUCTORES");
  await expect(panels[2]).toContainText("2,170");
  await expect(panels[2].locator("tbody tr")).toHaveCount(14);
  for (const panel of [stockSummary, panels[2]]) {
    const scrollSurfaces = await panel.locator("table").evaluate((table) => {
      const wrapper = table.parentElement as HTMLElement;
      const header = table.querySelector("thead")!;
      const footer = table.querySelector("tfoot")!;
      wrapper.scrollTop = wrapper.scrollHeight;
      const wrapperBounds = wrapper.getBoundingClientRect();
      const headerBounds = header.getBoundingClientRect();
      const footerBounds = footer.getBoundingClientRect();
      return {
        scrollHeight: wrapper.scrollHeight,
        clientHeight: wrapper.clientHeight,
        headerTopOffset: headerBounds.top - wrapperBounds.top,
        footerBottomOffset: wrapperBounds.bottom - footerBounds.bottom,
        headerBackground: getComputedStyle(header.querySelector("th")!).backgroundColor,
        footerBackground: getComputedStyle(footer.querySelector("td")!).backgroundColor,
      };
    });
    expect(scrollSurfaces.scrollHeight).toBeGreaterThan(scrollSurfaces.clientHeight);
    expect(scrollSurfaces.headerTopOffset).toBeGreaterThanOrEqual(-1);
    expect(scrollSurfaces.headerTopOffset).toBeLessThan(2);
    expect(scrollSurfaces.footerBottomOffset).toBeLessThan(2);
    expect(scrollSurfaces.headerBackground).not.toBe("rgba(0, 0, 0, 0)");
    expect(scrollSurfaces.footerBackground).not.toBe("rgba(0, 0, 0, 0)");
  }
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

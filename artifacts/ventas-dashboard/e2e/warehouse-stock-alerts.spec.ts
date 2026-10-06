import { expect, test } from "@playwright/test";

const stockRow = (
  warehouseId: string,
  warehouse: string,
  product: string,
  balance: number | null,
  type = "ALMACEN_CANJE",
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
  consumoCanjeAlmacen: 0,
  consumoDegustacionAlmacen: 0,
  estado: "SINCRONIZADO",
});

test("Kardex alerta por Avena y Spaghetti con saldo de 40 unidades o menos", async ({ page }) => {
  await page.route("**/api/analyst/session", (route) => route.fulfill({ json: { authenticated: false } }));
  await page.route(/\/api\/dashboard\/data(?:\?.*)?$/, (route) => {
    return route.fulfill({
    json: {
      rows: [],
      stockRows: [
        stockRow("W-TRU", "Trujillo", "AVENA", 40),
        stockRow("W-TRU", "Trujillo", "SPAGUETTI", 0),
        stockRow("W-CUS", "Cusco", "AVENA", 41),
        stockRow("W-CUS", "Cusco", "BATEA", 5),
        stockRow("W-OLD", "Almacén personal", "AVENA", 0, "ASIGNACION_CANJE"),
        stockRow("W-UNK", "Sin saldo", "SPAGHETTI", null),
      ],
      marketTastingRows: [],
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

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /Kardex promocional/i }).click();

  const alerts = page.getByTestId("warehouse-low-stock-alerts");
  await expect(alerts).toBeVisible();
  await expect(alerts.locator("li")).toHaveCount(2);
  await expect(page.getByTestId("warehouse-low-stock-w-tru-avena")).toContainText("40 und.");
  await expect(page.getByTestId("warehouse-low-stock-w-tru-spaghetti")).toContainText("0 und.");
  await expect(page.getByTestId("warehouse-low-stock-w-cus-avena")).toHaveCount(0);
});

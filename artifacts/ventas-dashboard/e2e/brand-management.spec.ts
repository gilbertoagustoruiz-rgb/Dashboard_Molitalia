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
      ],
      source: "Datos de prueba",
    },
  }));
  await page.route("**/api/dashboard/events", (route) => route.fulfill({
    status: 200,
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    body: ": connected\n\n",
  }));

  await page.goto("/dashboard");
  const navButton = page.getByTestId("button-nav-brand-management");
  await expect(navButton).toBeVisible();
  await navButton.click();

  await expect(page.getByTestId("brand-management-view")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Rendimiento comercial de las marcas" })).toBeVisible();
  await expect(page.getByTestId("row-brand-todinno")).toBeVisible();
  await expect(page.getByTestId("row-brand-pasqualino")).toBeVisible();
  await expect(page.getByTestId("row-brand-costa")).toBeVisible();
  await expect(page.getByTestId("row-brand-avena-clasica")).toHaveCount(0);

  await page.getByTestId("button-select-brand-todinno").click();
  await expect(page.getByTestId("row-brand-costa")).toHaveCount(0);
  await page.getByTestId("button-select-brand-todinno").click();
  await expect(page.getByTestId("row-brand-costa")).toBeVisible();

  await page.getByTestId("button-select-market-palermo-costa").click();
  await expect(page.getByTestId("row-brand-todinno")).toHaveCount(0);
  await expect(page.getByTestId("row-brand-costa")).toBeVisible();
  await expect(page.getByTestId("row-brand-market-costa-palermo")).toBeVisible();
});
# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: warehouse-stock-alerts.spec.ts >> Kardex alerta por Avena y Spaghetti con saldo de 40 unidades o menos
- Location: e2e/warehouse-stock-alerts.spec.ts:44:1

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByTestId('warehouse-low-stock-alerts')
Expected: visible
Timeout: 5000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" with timeout 5000ms
  - waiting for getByTestId('warehouse-low-stock-alerts')

```

```yaml
- complementary:
  - img "below trade — Soluciones en el punto de venta"
  - paragraph: BELOW TRADE
  - paragraph: Comercial
  - text: Centro de decisiones
  - navigation:
    - button "Resumen Ejecutivo"
    - button "Detalle de Acciones x Mercado"
    - button "Tendencias por Métricas"
    - button "Kardex promocional"
    - button "Promotoría"
    - button "Gestión por Marcas"
  - paragraph: Fuente activa
  - paragraph: ventas-base.xlsx
  - paragraph: Datos procesados localmente en tu navegador.
  - button "Descargar Ventas"
  - button "Salir"
- main:
  - heading "Kardex promocional" [level=2]
  - button "Mostrar filtros": Filtros
  - article:
    - text: Stock de canjes asignado
    - paragraph: "0"
  - article:
    - text: Unidades de canje utilizadas
    - paragraph: "0"
  - article:
    - text: Stock de degustación asignado
    - paragraph: "80"
  - article:
    - text: Contactos
    - paragraph: "960"
  - article:
    - text: Panetones descontados
    - paragraph: "12"
  - article:
    - text: Stock de degustación restante
    - paragraph: "68"
  - article:
    - heading "Kardex de productos para canje" [level=3]
    - button "Excel"
    - button "PDF"
    - text: Stock asignado Unidades utilizadas Stock actual
    - 'button "0 Stock asignado: 0 0 Unidades utilizadas: 0 0 Stock actual: 0 Avena Clásica"': 0 0 0 Avena Clásica
    - 'button "0 Stock asignado: 0 0 Unidades utilizadas: 0 0 Stock actual: 0 Spaguetti"': 0 0 0 Spaguetti
    - 'button "0 Stock asignado: 0 0 Unidades utilizadas: 0 0 Stock actual: 0 Batea"': 0 0 0 Batea
    - 'button "0 Stock asignado: 0 0 Unidades utilizadas: 0 0 Stock actual: 0 Mandil"': 0 0 0 Mandil
  - article:
    - heading "Kardex de degustación" [level=3]
    - button "Excel"
    - button "PDF"
    - img: Panetón Todino 0 20 40 60 80 80 12 68
    - list:
      - listitem:
        - img
        - text: Sin categoría · Stock de degustación asignado
      - listitem:
        - img
        - text: Sin categoría · Unidades utilizadas
      - listitem:
        - img
        - text: Sin categoría · Stock restante
  - article:
    - heading "Detalle por producto" [level=3]
    - button "Excel"
    - button "PDF"
    - table:
      - rowgroup:
        - row "Producto Stock asignado Unidades utilizadas Stock actual":
          - columnheader "Producto"
          - columnheader "Stock asignado"
          - columnheader "Unidades utilizadas"
          - columnheader "Stock actual"
      - rowgroup:
        - row "Avena Clásica 0 0 0":
          - cell "Avena Clásica"
          - cell "0"
          - cell "0"
          - cell "0"
        - row "Spaguetti 0 0 0":
          - cell "Spaguetti"
          - cell "0"
          - cell "0"
          - cell "0"
        - row "Batea 0 0 0":
          - cell "Batea"
          - cell "0"
          - cell "0"
          - cell "0"
        - row "Mandil 0 0 0":
          - cell "Mandil"
          - cell "0"
          - cell "0"
          - cell "0"
        - row "Panetón (degustación) 80 12 68":
          - cell "Panetón (degustación)"
          - cell "80"
          - cell "12"
          - cell "68"
      - rowgroup:
        - row "Total 80 12 68":
          - cell "Total"
          - cell "80"
          - cell "12"
          - cell "68"
  - article:
    - heading "Detalle por región, ciudad y mercado" [level=3]
    - button "Excel"
    - button "PDF"
    - table:
      - rowgroup:
        - row "Región Ciudad Mercado Stock asignado (unid.) Contactos registrados Panetones usados Stock restante (unid.)":
          - columnheader "Región"
          - columnheader "Ciudad"
          - columnheader "Mercado"
          - columnheader "Stock asignado (unid.)"
          - columnheader "Contactos registrados"
          - columnheader "Panetones usados"
          - columnheader "Stock restante (unid.)"
      - rowgroup:
        - row "CENTRO SANTA MERCADO SANTA ROSA 20 240 3 17":
          - cell "CENTRO"
          - cell "SANTA"
          - cell "MERCADO SANTA ROSA"
          - cell "20"
          - cell "240"
          - cell "3"
          - cell "17"
        - row "ORIENTE BAGUA MERCADO DE ABASTOS 20 400 5 15":
          - cell "ORIENTE"
          - cell "BAGUA"
          - cell "MERCADO DE ABASTOS"
          - cell "20"
          - cell "400"
          - cell "5"
          - cell "15"
        - row "NORTE TRUJILLO MERCADO SANTA ROSA 20 80 1 19":
          - cell "NORTE"
          - cell "TRUJILLO"
          - cell "MERCADO SANTA ROSA"
          - cell "20"
          - cell "80"
          - cell "1"
          - cell "19"
        - row "CENTRO cusco MERCADO CUSCO 20 240 3 17":
          - cell "CENTRO"
          - cell "cusco"
          - cell "MERCADO CUSCO"
          - cell "20"
          - cell "240"
          - cell "3"
          - cell "17"
      - rowgroup:
        - row "Total general 80 960 12 68":
          - cell "Total general"
          - cell "80"
          - cell "960"
          - cell "12"
          - cell "68"
  - article:
    - heading "Detalle por región, ciudad y mercado" [level=3]
    - button "Excel"
    - button "PDF"
    - table:
      - rowgroup:
        - row "Región Ciudad Mercado Stock asignado Canjes entregados Stock restante":
          - columnheader "Región"
          - columnheader "Ciudad"
          - columnheader "Mercado"
          - columnheader "Stock asignado"
          - columnheader "Canjes entregados"
          - columnheader "Stock restante"
      - rowgroup:
        - row "CENTRO SANTA MERCADO SANTA ROSA 40 12 28":
          - cell "CENTRO"
          - cell "SANTA"
          - cell "MERCADO SANTA ROSA"
          - cell "40"
          - cell "12"
          - cell "28"
        - row "ORIENTE BAGUA MERCADO DE ABASTOS 40 8 32":
          - cell "ORIENTE"
          - cell "BAGUA"
          - cell "MERCADO DE ABASTOS"
          - cell "40"
          - cell "8"
          - cell "32"
        - row "NORTE TRUJILLO MERCADO SANTA ROSA 40 4 36":
          - cell "NORTE"
          - cell "TRUJILLO"
          - cell "MERCADO SANTA ROSA"
          - cell "40"
          - cell "4"
          - cell "36"
        - row "CENTRO cusco MERCADO CUSCO 40 12 28":
          - cell "CENTRO"
          - cell "cusco"
          - cell "MERCADO CUSCO"
          - cell "40"
          - cell "12"
          - cell "28"
      - rowgroup:
        - row "Total general 160 36 124":
          - cell "Total general"
          - cell "160"
          - cell "36"
          - cell "124"
- region "Notifications (F8)":
  - list
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | 
  3  | const stockRow = (
  4  |   warehouseId: string,
  5  |   warehouse: string,
  6  |   product: string,
  7  |   balance: number | null,
  8  |   type = "ALMACEN_CANJE",
  9  | ) => ({
  10 |   codigoVenta: `${warehouseId}-${product}`,
  11 |   fecha: "2026-10-06",
  12 |   promotor: "",
  13 |   rolPromotor: "",
  14 |   cliente: "",
  15 |   categoriaCliente: "Sin categoría",
  16 |   almacenId: warehouseId,
  17 |   almacen: warehouse,
  18 |   mercadosAlmacen: [],
  19 |   mercado: "",
  20 |   region: "",
  21 |   departamento: "",
  22 |   provincia: "",
  23 |   distrito: "",
  24 |   tipo: type,
  25 |   producto: product,
  26 |   montoUnitario: 0,
  27 |   unidadesTotales: 0,
  28 |   ingresoTotal: 0,
  29 |   bonificacion: "",
  30 |   numeroCanjes: 0,
  31 |   stockDegustacionEntregado: 0,
  32 |   degustacionUtilizada: 0,
  33 |   stockDegustacionRestante: 0,
  34 |   canjesEntregados: 0,
  35 |   canjesRealizados: 0,
  36 |   stockCanjesRestante: balance ?? 0,
  37 |   detalleStockCanjesRestante: "",
  38 |   saldoAlmacen: balance,
  39 |   consumoCanjeAlmacen: 0,
  40 |   consumoDegustacionAlmacen: 0,
  41 |   estado: "SINCRONIZADO",
  42 | });
  43 | 
  44 | test("Kardex alerta por Avena y Spaghetti con saldo de 40 unidades o menos", async ({ page }) => {
  45 |   await page.route("**/api/analyst/session", (route) => route.fulfill({ json: { authenticated: false } }));
  46 |   await page.route("**/api/dashboard/data", (route) => route.fulfill({
  47 |     json: {
  48 |       rows: [],
  49 |       stockRows: [
  50 |         stockRow("W-TRU", "Trujillo", "AVENA", 40),
  51 |         stockRow("W-TRU", "Trujillo", "SPAGUETTI", 0),
  52 |         stockRow("W-CUS", "Cusco", "AVENA", 41),
  53 |         stockRow("W-CUS", "Cusco", "BATEA", 5),
  54 |         stockRow("W-OLD", "Almacén personal", "AVENA", 0, "ASIGNACION_CANJE"),
  55 |         stockRow("W-UNK", "Sin saldo", "SPAGHETTI", null),
  56 |       ],
  57 |       marketTastingRows: [],
  58 |       productBrandCatalog: [],
  59 |       stockModel: "warehouse",
  60 |       source: "Datos de prueba",
  61 |     },
  62 |   }));
  63 |   await page.route("**/api/dashboard/events", (route) => route.fulfill({
  64 |     status: 200,
  65 |     headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  66 |     body: ": connected\n\n",
  67 |   }));
  68 | 
  69 |   await page.setViewportSize({ width: 1440, height: 1000 });
  70 |   await page.goto("/dashboard");
  71 |   await page.getByRole("button", { name: /Kardex promocional/i }).click();
  72 | 
  73 |   const alerts = page.getByTestId("warehouse-low-stock-alerts");
> 74 |   await expect(alerts).toBeVisible();
     |                        ^ Error: expect(locator).toBeVisible() failed
  75 |   await expect(alerts.locator("li")).toHaveCount(2);
  76 |   await expect(page.getByTestId("warehouse-low-stock-w-tru-avena")).toContainText("40 und.");
  77 |   await expect(page.getByTestId("warehouse-low-stock-w-tru-spaghetti")).toContainText("0 und.");
  78 |   await expect(page.getByTestId("warehouse-low-stock-w-cus-avena")).toHaveCount(0);
  79 | });
  80 | 
```
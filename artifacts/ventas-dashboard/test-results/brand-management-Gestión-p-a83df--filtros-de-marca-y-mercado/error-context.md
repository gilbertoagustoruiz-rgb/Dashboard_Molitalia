# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: brand-management.spec.ts >> Gestión por Marcas abre y aplica los filtros de marca y mercado
- Location: e2e/brand-management.spec.ts:77:1

# Error details

```
Error: expect(received).toBeGreaterThanOrEqual(expected)

Expected: >= 863.84375
Received:    725.296875
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - generic [ref=e2]:
    - generic [ref=e3]:
      - complementary [ref=e4]:
        - img "below trade — Soluciones en el punto de venta" [ref=e6]
        - generic [ref=e7]:
          - generic [ref=e8]:
            - paragraph [ref=e9]: BELOW TRADE
            - paragraph [ref=e10]: Comercial
          - generic [ref=e11]: Centro de decisiones
          - navigation [ref=e12]:
            - button "Resumen Ejecutivo" [ref=e13]
            - button "Detalle de Acciones x Mercado" [ref=e19]
            - button "Tendencias por Métricas" [ref=e22]
            - button "Kardex promocional" [ref=e26]
            - button "Promotoría" [ref=e32]
            - button "Gestión por Marcas" [active] [ref=e38]
          - generic [ref=e43]:
            - paragraph [ref=e44]: Fuente activa
            - paragraph [ref=e45]: Datos de prueba
            - paragraph [ref=e46]: Datos procesados localmente en tu navegador.
            - button "Descargar Ventas" [ref=e47]
          - button "Salir" [ref=e51]
      - main [ref=e55]:
        - generic [ref=e56]:
          - generic [ref=e58]:
            - heading "Gestión por Marcas" [level=2] [ref=e61]
            - generic [ref=e62]:
              - button "Mostrar filtros" [ref=e64]:
                - generic [ref=e67]: Filtros
              - generic:
                - generic:
                  - generic: Rango de fechas
                  - generic: Opcional
                - generic:
                  - generic:
                    - generic: Desde
                    - generic:
                      - textbox
                  - generic:
                    - generic: Hasta
                    - generic:
                      - textbox
              - generic:
                - generic:
                  - generic: Segmentación comercial
                  - generic: 9 dimensiones
                - generic:
                  - generic:
                    - generic: Región
                    - generic:
                      - combobox
                  - generic:
                    - generic: Departamento
                    - generic:
                      - combobox
                  - generic:
                    - generic: Ciudad
                    - generic:
                      - combobox
                  - generic:
                    - generic: Almacén
                    - generic:
                      - combobox
                  - generic:
                    - generic: Mercado
                    - generic:
                      - combobox
                  - generic:
                    - generic: Promotor
                    - generic:
                      - combobox
                  - generic:
                    - generic: Tipo
                    - generic:
                      - combobox
                  - generic:
                    - generic: Marca
                    - generic:
                      - combobox
                  - generic:
                    - generic: Presentación
                    - generic:
                      - combobox
          - generic [ref=e68]:
            - generic [ref=e70]:
              - generic [ref=e71]:
                - paragraph [ref=e74]: Below Trade · inteligencia comercial
                - heading "Rendimiento comercial de las marcas" [level=2] [ref=e75]
                - paragraph [ref=e76]: Compara la mezcla de marca en cada mercado. Selecciona una marca o mercado para llevarla al análisis del reporte.
              - generic [ref=e77]: Vista de solo lectura
            - region "Resumen de ventas por marca" [ref=e79]:
              - article [ref=e80]:
                - generic [ref=e82]:
                  - paragraph [ref=e83]: Ingreso asignado
                  - paragraph [ref=e84]: S/ 240
                  - paragraph [ref=e85]: Estimación distribuida por participación de unidades
              - article [ref=e91]:
                - generic [ref=e93]:
                  - paragraph [ref=e94]: Unidades identificadas
                  - paragraph [ref=e95]: "20"
                  - paragraph [ref=e96]: Unidades asociadas a una marca reconocida
              - article [ref=e101]:
                - generic [ref=e103]:
                  - paragraph [ref=e104]: Marcas identificadas
                  - paragraph [ref=e105]: "3"
                  - paragraph [ref=e106]: Marcas presentes en las ventas cargadas
              - article [ref=e111]:
                - generic [ref=e113]:
                  - paragraph [ref=e114]: Mercados activos
                  - paragraph [ref=e115]: "2"
                  - paragraph [ref=e116]: 3 registros con marca
            - generic [ref=e121]:
              - generic [ref=e122]:
                - generic [ref=e123]:
                  - generic [ref=e124]:
                    - heading "Rendimiento por marca" [level=3] [ref=e129]
                    - paragraph [ref=e130]: Participación real de unidades y cobertura de mercado
                  - generic [ref=e131]: 3 marcas · ordenadas por unidades
                - generic [ref=e132]:
                  - generic [ref=e133]:
                    - group "Distribución de soles asignados por marca" [ref=e134]:
                      - heading "Soles asignados" [level=4] [ref=e135]
                      - img [ref=e139]:
                        - generic [ref=e140]:
                          - img [ref=e142] [cursor=pointer]
                          - img [ref=e144] [cursor=pointer]
                          - img [ref=e146] [cursor=pointer]
                      - paragraph [ref=e147]: S/ 240
                    - group "Distribución de unidades por marca" [ref=e148]:
                      - heading "Unidades" [level=4] [ref=e149]
                      - img [ref=e153]:
                        - generic [ref=e154]:
                          - img [ref=e156] [cursor=pointer]
                          - img [ref=e158] [cursor=pointer]
                          - img [ref=e160] [cursor=pointer]
                      - paragraph [ref=e161]: "20"
                  - generic [ref=e162]:
                    - generic [ref=e163]: COSTA
                    - generic [ref=e165]: TODINNO
                    - generic [ref=e167]: PASQUALINO
                - table [ref=e170]:
                  - rowgroup [ref=e171]:
                    - row [ref=e172]:
                      - columnheader "Marca" [ref=e173]
                      - columnheader "Ingreso asignado" [ref=e174]
                      - columnheader "Unidades" [ref=e175]
                      - columnheader "Mix unidades" [ref=e176]
                      - columnheader "Mercados" [ref=e177]
                      - columnheader "Registros" [ref=e178]
                  - rowgroup [ref=e179]:
                    - row [ref=e180]:
                      - cell [ref=e181]:
                        - button "Filtrar reporte por marca COSTA" [ref=e182]:
                          - generic [ref=e183]: "01"
                          - generic [ref=e185]: COSTA
                      - cell "S/ 120" [ref=e186]
                      - cell "8" [ref=e187]
                      - cell "40.0%" [ref=e188]
                      - cell "1" [ref=e193]
                      - cell "1" [ref=e194]
                    - row [ref=e195]:
                      - cell [ref=e196]:
                        - button "Filtrar reporte por marca TODINNO" [ref=e197]:
                          - generic [ref=e198]: "02"
                          - generic [ref=e200]: TODINNO
                      - cell "S/ 80" [ref=e201]
                      - cell "8" [ref=e202]
                      - cell "40.0%" [ref=e203]
                      - cell "1" [ref=e208]
                      - cell "2" [ref=e209]
                    - row [ref=e210]:
                      - cell [ref=e211]:
                        - button "Filtrar reporte por marca PASQUALINO" [ref=e212]:
                          - generic [ref=e213]: "03"
                          - generic [ref=e215]: PASQUALINO
                      - cell "S/ 40" [ref=e216]
                      - cell "4" [ref=e217]
                      - cell "20.0%" [ref=e218]
                      - cell "1" [ref=e223]
                      - cell "1" [ref=e224]
              - generic [ref=e225]:
                - generic [ref=e226]:
                  - generic [ref=e227]:
                    - heading "Distribución de marca por mercado" [level=3] [ref=e233]
                    - paragraph [ref=e234]: Barras horizontales por unidades; el color identifica la marca
                  - generic [ref=e235]: 2 mercados · 3 combinaciones
                - generic [ref=e236]:
                  - generic "Leyenda de marcas" [ref=e237]:
                    - generic [ref=e238]: COSTA
                    - generic [ref=e240]: TODINNO
                    - generic [ref=e242]: PASQUALINO
                  - list "Distribución de unidades por mercado" [ref=e244]:
                    - generic [ref=e245]:
                      - generic [ref=e246]: Mercado
                      - generic [ref=e247]:
                        - generic [ref=e248]: "0"
                        - generic [ref=e249]: 12 unid.
                      - generic [ref=e250]: Total
                    - listitem [ref=e251]:
                      - button "Filtrar reporte por mercado La Hermelinda" [ref=e252]:
                        - generic [ref=e256]: La Hermelinda
                      - 'img "La Hermelinda: 12 unidades" [ref=e257]':
                        - generic [ref=e258]:
                          - 'generic "TODINNO: 8 unidades · 2 registros" [ref=e259]'
                          - 'generic "PASQUALINO: 4 unidades · 1 registros" [ref=e260]'
                      - generic [ref=e261]: "12"
                    - listitem [ref=e262]:
                      - button "Filtrar reporte por mercado Palermo" [ref=e263]:
                        - generic [ref=e267]: Palermo
                      - 'img "Palermo: 8 unidades" [ref=e268]':
                        - 'generic "COSTA: 8 unidades · 1 registros" [ref=e270]'
                      - generic [ref=e271]: "8"
          - article [ref=e272]:
            - generic [ref=e273]:
              - generic [ref=e274]:
                - heading "Unidades por presentación" [level=3] [ref=e276]
                - generic [ref=e277]:
                  - button "Excel" [ref=e278]
                  - button "PDF" [ref=e282]
              - img [ref=e289]:
                - generic [ref=e293]:
                  - generic [ref=e294]: CAJA
                  - generic [ref=e296]: BOLSA
                  - generic [ref=e298]: LATA
                - generic [ref=e301]:
                  - generic [ref=e302]: "0"
                  - generic [ref=e304]: "1"
                  - generic [ref=e306]: "2"
                  - generic [ref=e308]: "3"
                  - generic [ref=e310]: "4"
                - generic [ref=e316]:
                  - generic [ref=e317]: "0"
                  - generic [ref=e318]: "2"
                  - generic [ref=e319]: "0"
            - generic [ref=e320]:
              - generic [ref=e321]:
                - paragraph [ref=e322]: CAJA
                - paragraph [ref=e323]: 0 unid.
              - generic [ref=e324]:
                - paragraph [ref=e325]: BOLSA
                - paragraph [ref=e326]: 2 unid.
              - generic [ref=e327]:
                - paragraph [ref=e328]: LATA
                - paragraph [ref=e329]: 0 unid.
    - region "Notifications (F8)":
      - list
  - generic [ref=e330]: CAJA
```

# Test source

```ts
  30  |     canjesRealizados: 0,
  31  |     stockCanjesRestante: 0,
  32  |     detalleStockCanjesRestante: "",
  33  |     estado: "REGISTRADA",
  34  |   },
  35  |   {
  36  |     codigoVenta: "brand-mix-2",
  37  |     fecha: "2026-10-04",
  38  |     promotor: "Promotora B",
  39  |     rolPromotor: "Promotora",
  40  |     cliente: "Cliente B",
  41  |     categoriaCliente: "Abarrotes",
  42  |     mercado: "Palermo",
  43  |     region: "Lambayeque",
  44  |     departamento: "Lambayeque",
  45  |     provincia: "Chiclayo",
  46  |     distrito: "Chiclayo",
  47  |     tipo: "VENTA",
  48  |     producto: "BATEA",
  49  |     unidadesPorMarca: "BATEA: 8",
  50  |     montoUnitario: 15,
  51  |     unidadesTotales: 8,
  52  |     peso: 0,
  53  |     ingresoTotal: 120,
  54  |     bonificacion: "",
  55  |     numeroCanjes: 0,
  56  |     comentario: "",
  57  |     stockDegustacionEntregado: 0,
  58  |     degustacionUtilizada: 0,
  59  |     stockDegustacionRestante: 0,
  60  |     canjesEntregados: 0,
  61  |     canjesRealizados: 0,
  62  |     stockCanjesRestante: 0,
  63  |     detalleStockCanjesRestante: "",
  64  |     estado: "REGISTRADA",
  65  |   },
  66  | ];
  67  | 
  68  | salesRows.push({
  69  |   ...salesRows[0],
  70  |   codigoVenta: "presentation-sale",
  71  |   producto: "TODINNO BOLSA 900",
  72  |   unidadesPorMarca: "TODINNO BOLSA 900: 2",
  73  |   unidadesTotales: 2,
  74  |   ingresoTotal: 20,
  75  | });
  76  | 
  77  | test("Gestión por Marcas abre y aplica los filtros de marca y mercado", async ({ page }) => {
  78  |   await page.route("**/api/analyst/session", (route) => route.fulfill({ json: { authenticated: false } }));
  79  |   await page.route("**/api/dashboard/data", (route) => route.fulfill({
  80  |     json: {
  81  |       rows: salesRows,
  82  |       stockRows: [],
  83  |       marketTastingRows: [],
  84  |       productBrandCatalog: [
  85  |         { sku: "SKU-AVENA", product: "AVENA CLÁSICA", brand: "TODINNO" },
  86  |         { sku: "SKU-SPAGUETTI", product: "SPAGUETTI", brand: "PASQUALINO" },
  87  |         { sku: "SKU-BATEA", product: "BATEA", brand: "COSTA" },
  88  |         { sku: "SKU-TODINNO-BOLSA", product: "TODINNO BOLSA 900", brand: "TODINNO" },
  89  |       ],
  90  |       source: "Datos de prueba",
  91  |     },
  92  |   }));
  93  |   await page.route("**/api/dashboard/events", (route) => route.fulfill({
  94  |     status: 200,
  95  |     headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  96  |     body: ": connected\n\n",
  97  |   }));
  98  | 
  99  |   await page.setViewportSize({ width: 1440, height: 1000 });
  100 |   await page.goto("/dashboard");
  101 |   await expect(page.getByTestId("presentation-units-chart")).toHaveCount(0);
  102 |   const navButton = page.getByTestId("button-nav-brand-management");
  103 |   await expect(navButton).toBeVisible();
  104 |   await navButton.click();
  105 | 
  106 |   await expect(page.getByTestId("brand-management-view")).toBeVisible();
  107 |   await expect(page.getByTestId("presentation-units-chart")).toBeVisible();
  108 |   await expect(page.getByTestId("presentation-value-bolsa")).toContainText("2");
  109 |   await expect(page.getByTestId("notice-brand-revenue-estimate")).toHaveCount(0);
  110 |   await expect(page.getByTestId("summary-unattributed-sales")).toHaveCount(0);
  111 |   await expect(page.getByRole("heading", { name: "Rendimiento comercial de las marcas" })).toBeVisible();
  112 |   await expect(page.getByTestId("row-brand-todinno")).toBeVisible();
  113 |   await expect(page.getByTestId("row-brand-pasqualino")).toBeVisible();
  114 |   await expect(page.getByTestId("row-brand-costa")).toBeVisible();
  115 |   await expect(page.getByTestId("row-brand-avena-clasica")).toHaveCount(0);
  116 |   const solesDonut = page.getByTestId("donut-brand-soles");
  117 |   const unitsDonut = page.getByTestId("donut-brand-unidades");
  118 |   await expect(solesDonut).toHaveAttribute("data-total", "240");
  119 |   await expect(unitsDonut).toHaveAttribute("data-total", "20");
  120 |   await page.setViewportSize({ width: 1680, height: 1000 });
  121 |   const donutRowBox = await page.getByTestId("brand-share-donuts").boundingBox();
  122 |   const tableBox = await page.getByTestId("table-brand-performance").boundingBox();
  123 |   const performanceBox = await page.getByTestId("section-brand-performance").boundingBox();
  124 |   const tableViewportWidth = await page.getByTestId("table-brand-performance").evaluate((table) => table.parentElement?.clientWidth ?? 0);
  125 |   const solesDonutBox = await solesDonut.boundingBox();
  126 |   const unitsDonutBox = await unitsDonut.boundingBox();
  127 |   expect(donutRowBox && tableBox && performanceBox && solesDonutBox && unitsDonutBox).toBeTruthy();
  128 |   expect(donutRowBox!.y).toBeLessThan(tableBox!.y);
  129 |   expect(Math.abs(solesDonutBox!.y - unitsDonutBox!.y)).toBeLessThan(1);
> 130 |   expect(tableBox!.width).toBeGreaterThanOrEqual(performanceBox!.width - 4);
      |                           ^ Error: expect(received).toBeGreaterThanOrEqual(expected)
  131 |   expect(tableBox!.width).toBeGreaterThanOrEqual(tableViewportWidth - 1);
  132 |   const performanceLayout = page.getByTestId("brand-management-performance-layout");
  133 |   const gridColumns = await performanceLayout.evaluate((element) => getComputedStyle(element).gridTemplateColumns);
  134 |   expect(gridColumns.trim().split(/\s+/)).toHaveLength(2);
  135 |   await expect(page.getByTestId("section-brand-market-performance")).toBeVisible();
  136 |   const costaPalermoBar = page.getByTestId("bar-brand-market-costa-palermo");
  137 |   await expect(costaPalermoBar).toHaveAttribute("data-units", "8");
  138 |   await expect(costaPalermoBar).toHaveCSS("background-color", "rgb(238, 128, 98)");
  139 |   const costaBarWidth = await costaPalermoBar.evaluate((element) => element.getBoundingClientRect().width);
  140 |   expect(costaBarWidth).toBeGreaterThan(0);
  141 | 
  142 |   await page.getByTestId("button-select-brand-pasqualino").click();
  143 |   await expect(page.getByTestId("row-brand-pasqualino")).toBeVisible();
  144 |   await expect(page.getByTestId("row-brand-todinno")).toHaveCount(0);
  145 |   await expect(page.getByTestId("row-brand-costa")).toHaveCount(0);
  146 |   await expect(solesDonut).toHaveAttribute("data-total", "40");
  147 |   await expect(unitsDonut).toHaveAttribute("data-total", "4");
  148 |   await expect(costaPalermoBar).toHaveCount(0);
  149 |   await page.getByTestId("button-select-brand-pasqualino").click();
  150 |   await expect(page.getByTestId("row-brand-todinno")).toBeVisible();
  151 |   await expect(page.getByTestId("row-brand-costa")).toBeVisible();
  152 | 
  153 |   await page.getByTestId("button-select-brand-todinno").click();
  154 |   await expect(page.getByTestId("row-brand-costa")).toHaveCount(0);
  155 |   await page.getByTestId("button-select-brand-todinno").click();
  156 |   await expect(page.getByTestId("row-brand-costa")).toBeVisible();
  157 | 
  158 |   await page.getByTestId("button-select-market-chart-palermo").click();
  159 |   await expect(page.getByTestId("row-brand-todinno")).toHaveCount(0);
  160 |   await expect(page.getByTestId("row-brand-costa")).toBeVisible();
  161 |   await expect(page.getByTestId("bar-brand-market-costa-palermo")).toHaveAttribute("data-units", "8");
  162 |   await expect(page.getByTestId("presentation-value-bolsa")).toContainText("0");
  163 | });
```
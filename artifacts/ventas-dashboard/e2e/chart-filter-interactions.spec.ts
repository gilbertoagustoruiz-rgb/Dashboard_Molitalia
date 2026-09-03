import { expect, test, type Page } from "@playwright/test";

async function clearFilters(page: Page, fullDatasetCount: string) {
  await page.getByTestId("drawer-clear-filters").click();
  await expect(page.getByTestId("visible-record-count")).toContainText(`${fullDatasetCount} de ${fullDatasetCount}`);
  await expect(page.getByTestId("active-filter-count")).toHaveCount(0);
}

async function verifyChartClick(
  page: Page,
  options: { title: string; series: string },
  fullDatasetCount: string,
) {
  const chart = page.locator(`[data-chart-title="${options.title}"]`);
  await expect(chart).toBeVisible();

  const initialKpi = await page.getByTestId("kpi-ingreso-total").textContent();
  const initialDataCount = await chart.getAttribute("data-chart-data-count");
  const initialVisibleCount = await page.getByTestId("visible-record-count").textContent();

  const series = chart.locator(options.series).first();
  await expect(series).toBeVisible();
  await series.click({ force: true });

  await expect(page.getByTestId("visible-record-count")).not.toHaveText(initialVisibleCount ?? "");
  await expect(page.getByTestId("active-filter-count")).toHaveText("1");
  await expect(chart).not.toHaveAttribute("data-chart-data-count", initialDataCount ?? "");
  await expect(page.getByTestId("kpi-ingreso-total")).not.toHaveText(initialKpi ?? "");

  await page.getByTestId("filter-toggle").click();
  await expect(page.getByTestId("visible-record-count")).toContainText(`de ${fullDatasetCount} registros visibles`);
  await page.getByTestId("filter-toggle").click();

  await clearFilters(page, fullDatasetCount);
  await expect(page.getByTestId("kpi-ingreso-total")).toContainText("S/");
}

test.describe("filtros globales desde gráficos", () => {
  test("cada gráfico interactivo filtra el reporte completo y se puede restaurar", async ({ page }) => {
    await page.goto("/");
    const initialVisibleCount = await page.getByTestId("visible-record-count").textContent();
    const fullDatasetCount = initialVisibleCount?.match(/^([\d.]+) de/)?.[1] ?? "";
    expect(fullDatasetCount).not.toBe("");
    await expect(page.getByTestId("visible-record-count")).toContainText(`${fullDatasetCount} de ${fullDatasetCount}`);

    await verifyChartClick(page, { title: "Resultados por mecánica", series: ".recharts-rectangle" }, fullDatasetCount);
    await verifyChartClick(page, { title: "Resultados por región", series: ".recharts-rectangle" }, fullDatasetCount);
    await verifyChartClick(page, { title: "Participación de marcas", series: ".recharts-sector" }, fullDatasetCount);
    await verifyChartClick(page, { title: "Resultados por mercado", series: ".recharts-rectangle" }, fullDatasetCount);
    await verifyChartClick(page, { title: "Resultados por producto", series: ".recharts-rectangle" }, fullDatasetCount);
    await verifyChartClick(page, { title: "Resultados por ciudad", series: ".recharts-rectangle" }, fullDatasetCount);

    await expect(page.getByTestId("visible-record-count")).toContainText(`${fullDatasetCount} de ${fullDatasetCount}`);
    await expect(page.getByTestId("kpi-ingreso-total")).toContainText("S/");
  });
});
---
name: Exportación Excel enriquecida
description: Decisión para reportes Excel con logos, estilos de marca e hipervínculos de imágenes.
---

Los reportes Excel con imágenes embebidas, estilos de celdas y URLs clicables deben usar ExcelJS; la exportación XLSX básica no cubre de forma confiable esas capacidades.

**Why:** El comparativo semanal necesita insertar el logo y conservar enlaces de fotos dentro de un libro con formato de marca.

**How to apply:** Mantener el título y los metadatos antes de la fila de encabezados, insertar imágenes como media del libro y representar URLs de fotos como valores con hipervínculo.
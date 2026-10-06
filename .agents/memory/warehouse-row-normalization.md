---
name: Normalización de filas de almacén
description: Contrato entre los registros centrales de almacén y el enriquecimiento de datos de ventas.
---

Las filas centrales de almacén se procesan con el mismo enriquecimiento que las ventas. Deben conservar los valores predeterminados de `SalesRow`; en particular, `unidadesPorMarca` debe ser una cadena vacía cuando no aplica.

**Why:** el parser de unidades por producto separa esa cadena sin un valor alternativo. Si falta, falla la carga conectada y el dashboard puede volver silenciosamente al Excel local.

**How to apply:** al cambiar el constructor de filas de almacén o crear fixtures para la API del dashboard, asegurar que las filas de stock cumplan los valores predeterminados de `SalesRow`.

---
name: Prioridad de fuente de ventas
description: Regla para evitar que el Excel histórico se mezcle con las ventas actuales del aplicativo.
---

Cuando la conexión al aplicativo está disponible, el dashboard debe mostrar únicamente sus ventas actuales. El Excel histórico solo debe usarse como respaldo cuando la consulta live falla.

**Why:** Mezclar ambas fuentes muestra cifras históricas que no pertenecen al aplicativo actual y puede duplicar códigos de venta o inflar ventas, unidades y kilos.

**How to apply:** Si `/api/dashboard/data` responde correctamente, usar sus filas sin agregar `ventas-base.xlsx`. Solo activar el Excel cuando el endpoint live no esté disponible; dentro de PostgreSQL, priorizar los valores de `sales.data` y usar las columnas normalizadas como respaldo.
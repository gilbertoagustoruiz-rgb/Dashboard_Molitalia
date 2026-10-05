---
name: Fecha de ventas en Lima
description: Regla para asignar el día comercial de ventas en el dashboard.
---

Las ventas que llegan como timestamps con zona horaria deben mostrarse y agruparse por su fecha calendario en `America/Lima`. Las fechas sin zona —incluidas las fechas ISO simples y las fechas de Excel— se conservan como días de calendario, no como instantes.

**Why:** El usuario pidió que el dashboard use la fecha de Lima; tomar el día UTC puede mostrar o agrupar una venta en el día equivocado.

**How to apply:** Normaliza los timestamps live y los ISO con offset al huso `America/Lima` antes de agrupar, filtrar o etiquetar gráficos. No conviertas una fecha simple ni un serial de Excel como si fueran timestamps.
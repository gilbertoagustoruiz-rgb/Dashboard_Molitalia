---
name: Desglose de marcas en ventas
description: Contrato de integración para conservar unidades vendidas separadas por marca.
---

La fuente PostgreSQL puede guardar el desglose de unidades vendidas por marca dentro de `data.mix`, mientras que el dashboard trabaja con `producto` y `unidadesPorMarca`. No guarda ingreso exacto por marca; cuando el dashboard muestra un importe por marca, debe repartir el ingreso de la venta según las unidades y marcarlo como estimación.

**Why:** Si el adaptador solo busca campos planos, las ventas llegan como “Venta registrada” sin unidades por marca y las tablas de mecánicas muestran guiones. El total de ingreso pertenece a la venta, no a cada marca, así que presentarlo como importe exacto por marca exageraría la precisión de la fuente.

**How to apply:** Al normalizar ventas desde PostgreSQL, convertir las entradas positivas de `data.mix` a nombres de producto separados y a pares marca/unidades. El parser del frontend debe aceptar esos pares aunque usen separadores visuales distintos. Para análisis monetario por marca, conservar la parte sin marca identificable como no atribuida y etiquetar cualquier reparto como estimado hasta que la fuente entregue importes por marca.
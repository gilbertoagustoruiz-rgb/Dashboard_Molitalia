---
name: Desglose de marcas en ventas
description: Contrato de integración para conservar unidades vendidas separadas por marca.
---

La fuente PostgreSQL puede guardar el desglose de unidades vendidas por marca dentro de `data.mix`, mientras que el dashboard trabaja con `producto` y `unidadesPorMarca`.

**Why:** Si el adaptador solo busca campos planos, las ventas llegan como “Venta registrada” sin unidades por marca y las tablas de mecánicas muestran guiones.

**How to apply:** Al normalizar ventas desde PostgreSQL, convertir las entradas positivas de `data.mix` a nombres de producto separados y a pares marca/unidades. El parser del frontend debe aceptar esos pares aunque usen separadores visuales distintos.
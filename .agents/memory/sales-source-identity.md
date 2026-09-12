---
name: Identidad de ventas entre fuentes
description: Regla para conservar ventas históricas cuando el Excel y PostgreSQL contienen códigos reutilizados.
---

No usar el código de venta como única identidad al combinar el histórico Excel con las ventas live. El código puede repetirse para operaciones distintas entre fuentes; una fila solo debe considerarse duplicada cuando también coinciden sus datos comerciales principales.

**Why:** La base PostgreSQL puede contener pocas ventas recientes con códigos que ya existen en el histórico Excel, pero con fechas e importes diferentes. Deduplicar solo por código ocultaría ventas reales.

**How to apply:** Comparar como mínimo código, fecha, promotor, cliente, mercado, producto, unidades e importe; conservar ambas filas cuando la operación comercial no sea idéntica. En la carga live, priorizar los valores de `sales.data` del aplicativo y usar las columnas normalizadas como respaldo.
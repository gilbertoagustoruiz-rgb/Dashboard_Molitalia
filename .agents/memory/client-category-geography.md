---
name: Categorías y geografía de clientes
description: Relación de las categorías de cliente con mercados y su ubicación en la base externa de Below Trade.
---

La categoría activa de cliente se guarda como texto en `clients.data.category`; `clients.market_id` enlaza al mercado y `markets.region` / `markets.province` aportan región y ciudad. El catálogo de categorías no tiene una clave foránea visible hacia ese texto, y los registros pueden variar en singular/plural (por ejemplo, `ABARROTE` frente a `ABARROTES`).

Las ventas conservan sus propias referencias a `client_id` y `market_id`. No se debe asumir que el mercado de una venta siempre coincide con el mercado maestro del cliente.

**Why:** El dashboard normaliza cliente, mercado y ubicación, pero actualmente no incorpora la categoría del cliente; el vínculo de categoría existe en la base externa y requiere una unión explícita.

**How to apply:** Para un desglose por categoría del cliente, enlazar por cliente y normalizar los nombres de categoría. Para ventas por geografía, decidir si el mercado de agrupación es el de la venta o el mercado maestro del cliente, y validar discrepancias antes de consolidar.
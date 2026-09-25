---
name: Categorías y geografía de clientes
description: Relación de las categorías de cliente con mercados y su ubicación en la base externa de Below Trade.
---

La categoría activa de cliente se guarda como código en `clients.data.category` y corresponde a `client_categories.id`; para mostrar el nombre legible se usa `client_categories.name`. Por ejemplo, el código `ABARROTE` se muestra como `ABARROTES`, así que no se debe unir por el nombre visible. `clients.market_id` enlaza al mercado y `markets.region` / `markets.province` aportan región y ciudad.

Las ventas conservan sus propias referencias a `client_id` y `market_id`. No se debe asumir que el mercado de una venta siempre coincide con el mercado maestro del cliente.

**Why:** El dashboard normaliza cliente, mercado y ubicación, pero actualmente no incorpora la categoría del cliente; además, código y nombre visible no siempre coinciden.

**How to apply:** Para un desglose por categoría, unir `clients.data.category` con `client_categories.id` y presentar `client_categories.name`. Para ventas por geografía, decidir si el mercado de agrupación es el de la venta o el mercado maestro del cliente, y validar discrepancias antes de consolidar.
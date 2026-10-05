---
name: Desglose de marcas en ventas
description: Contrato de integración para conservar unidades vendidas separadas por marca.
---

En este proyecto, las únicas marcas son TODINNO, PASQUALINO y COSTA. Los nombres de `data.mix` pueden ser productos o combos, no una taxonomía fiable de marcas. La marca de cada producto se toma de `public.product_prices`, vinculando `sku` o `product` con `data->>'brand'`. Conserva el desglose original de productos; si un producto no coincide o un combo no se puede atribuir a una sola marca oficial, déjalo sin atribuir. La fuente de ventas no guarda ingreso exacto por marca, así que cualquier reparto monetario debe mostrarse como estimación.

**Why:** La mezcla real contiene nombres de producto y combos junto con algunos nombres de marca; tratarlos todos como marcas fragmenta el reporte. El ingreso total pertenece a cada venta, no a cada marca, así que cualquier reparto por unidades es una estimación.

**How to apply:** Al normalizar ventas, conservar las entradas de producto de `data.mix` y derivar aparte las unidades por marca usando el catálogo. Solo aceptar las tres marcas oficiales; los productos nuevos o ambiguos quedan sin atribuir hasta que el catálogo los resuelva. Etiquetar como estimado todo ingreso repartido por marca.
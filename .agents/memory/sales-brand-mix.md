---
name: Desglose de marcas en ventas
description: Contrato de integración para conservar unidades vendidas separadas por marca.
---

En este proyecto, las únicas marcas son TODINNO, PASQUALINO y COSTA. Los nombres de `data.mix` pueden ser productos o combos, no una taxonomía fiable de marcas. La marca de cada producto se toma de `public.product_prices`, vinculando `sku` o `product` con `data->>'brand'`. Conserva el desglose original de productos; si un producto no coincide o un combo no se puede atribuir a una sola marca oficial, déjalo sin atribuir. La fuente de ventas no guarda ingreso exacto por marca, así que cualquier reparto monetario debe mostrarse como estimación.

Para el gráfico de presentaciones, cuando no haya empaque explícito y el nombre del producto mencione una sola marca oficial, asigna TODINNO a CAJA y COSTA o PASQUALINO a BOLSA. El empaque explícito tiene prioridad; productos sin una marca clara o con presentaciones contradictorias quedan fuera.

**Why:** La mezcla real contiene nombres de producto y combos junto con algunos nombres de marca; tratarlos todos como marcas fragmenta el reporte. Las ventas con solo la marca no indican el empaque, pero se acordó una asignación específica para las tres marcas oficiales. El ingreso total pertenece a cada venta, no a cada marca, así que cualquier reparto por unidades es una estimación.

**How to apply:** Al normalizar ventas, conservar las entradas de producto de `data.mix` y derivar aparte las unidades por marca usando el catálogo. Solo aceptar las tres marcas oficiales; los productos nuevos o ambiguos quedan sin atribuir hasta que el catálogo los resuelva. Para presentación, respetar primero el empaque escrito en el producto y aplicar la regla de marca solo cuando el nombre de la venta la identifique sin ambigüedad. Etiquetar como estimado todo ingreso repartido por marca.
---
name: Altura de gráficos compactos
description: Regla visual para gráficos no Recharts en el resumen ejecutivo compacto.
---

Los paneles del resumen ejecutivo aplican una reducción de altura a los elementos con la clase `h-[200px]`. Las listas de barras y otros gráficos hechos con HTML pueden recortar elementos si confían solo en esa clase.

**Why:** El estilo compacto está pensado para acortar gráficos convencionales, pero una lista de marcas o barras necesita una altura calculada para mostrar todas sus filas.

**How to apply:** Al crear gráficos de filas para el resumen, establecer también una altura explícita basada en el número de elementos y comprobar que todas las filas quedan visibles dentro de la cuadrícula de escritorio de tres columnas.
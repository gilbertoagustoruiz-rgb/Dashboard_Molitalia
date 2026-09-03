---
name: Interacción con Recharts
description: Restricción no obvia al añadir comportamiento transversal a gráficos Recharts.
---

Los componentes de serie de Recharts deben permanecer como hijos nativos directos del gráfico. No los envuelvas en componentes React personalizados para añadir etiquetas o clics.

**Why:** Recharts inspecciona los tipos de sus hijos antes de renderizarlos para construir ejes y mapas internos. Un wrapper puede pasar typecheck y build, pero romper el navegador con errores de ejes indefinidos.

**How to apply:** Para comportamiento transversal, recorre y clona el árbol JSX conservando el tipo original de cada serie. Si una tarjeta recibe gráfico y leyenda como varios hijos, procesa también el arreglo superior.

En Recharts 2.x, las gráficas cartesianas con tooltip por eje pueden disparar el clic tanto en la serie como en el gráfico; los sectores de `Pie` usan el evento de la serie. Elige una sola ruta por familia: manejador del gráfico para barras/áreas/líneas y de la serie para `Pie`, habilitando el tooltip por clic en las tarjetas interactivas.

**Why:** Si ambas rutas procesan el mismo clic, el filtro se activa y se desactiva inmediatamente; si solo se usa la serie en una gráfica cartesiana, Recharts puede no conectar el evento cuando el tooltip es por eje.

**How to apply:** Al extender el comportamiento de clic transversal, prueba al menos una gráfica cartesiana y una circular en navegador, y evita registrar el mismo `onFilter` en ambos niveles para la misma familia.
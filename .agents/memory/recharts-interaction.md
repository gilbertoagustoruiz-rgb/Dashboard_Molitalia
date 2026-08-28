---
name: Interacción con Recharts
description: Restricción no obvia al añadir comportamiento transversal a gráficos Recharts.
---

Los componentes de serie de Recharts deben permanecer como hijos nativos directos del gráfico. No los envuelvas en componentes React personalizados para añadir etiquetas o clics.

**Why:** Recharts inspecciona los tipos de sus hijos antes de renderizarlos para construir ejes y mapas internos. Un wrapper puede pasar typecheck y build, pero romper el navegador con errores de ejes indefinidos.

**How to apply:** Para comportamiento transversal, recorre y clona el árbol JSX conservando el tipo original de cada serie. Si una tarjeta recibe gráfico y leyenda como varios hijos, procesa también el arreglo superior.
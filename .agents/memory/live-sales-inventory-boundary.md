---
name: Ventas e inventario en vivo
description: Regla para combinar datos comerciales y promocionales provenientes de la base externa.
---

El inventario, los movimientos promocionales y los cierres de sesión no deben convertirse en ventas sintéticas.

**Why:** Contarlos como registros comerciales inflaría transacciones, productos, mercados y tendencias aunque no exista ninguna venta real.

**How to apply:** Mantener ventas reales e inventario promocional como fuentes separadas durante el cálculo. Combinar sus resultados únicamente en tarjetas y vistas de stock/Kardex.

Cuando existen asignaciones personales del módulo Canjes, el inventario general por mercado no es la fuente del stock disponible de los promotores.

**Why:** Los movimientos `AJUSTE_CANJES` dirigidos a un promotor registran unidades por producto; las ventas posteriores consumen la mecánica del promotor que las realizó. Agregar el inventario general mezcla stock no asignado con stock personal.

**How to apply:** Agrupar asignaciones por promotor y producto, restar los componentes de las ventas activas del mismo promotor y mostrar asignado, unidades utilizadas y saldo. Usar inventario general solo como respaldo si no existen asignaciones personales.
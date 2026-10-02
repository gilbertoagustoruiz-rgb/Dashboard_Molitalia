---
name: Ventas e inventario en vivo
description: Regla para combinar datos comerciales y promocionales provenientes de la base externa.
---

El inventario, los movimientos promocionales y los cierres de sesión no deben convertirse en ventas sintéticas.

**Why:** Contarlos como registros comerciales inflaría transacciones, productos, mercados y tendencias aunque no exista ninguna venta real.

**How to apply:** Mantener ventas reales e inventario promocional como fuentes separadas durante el cálculo. Combinar sus resultados únicamente en tarjetas y vistas de stock/Kardex.

Los gráficos de movimientos de inventario y contactos esperados no deben asignarse a categorías de clientes si no existe un cliente vinculado; mostrar sus valores como «Sin categoría».

**Why:** El usuario confirmó que los datos sin cliente deben permanecer visibles sin atribución inventada.

**How to apply:** Segmentar ventas y canjes desde las filas con cliente; mantener Kardex, stock y contactos derivados de asignaciones como «Sin categoría», aunque compartan región o promotor con una venta.

Cuando existen asignaciones personales del módulo Canjes, el inventario general por mercado no es la fuente del stock disponible de los promotores.

**Why:** Los movimientos `AJUSTE_CANJES` dirigidos a un promotor registran unidades por producto; las ventas posteriores consumen la mecánica del promotor que las realizó. Agregar el inventario general mezcla stock no asignado con stock personal.

**How to apply:** Agrupar asignaciones por promotor y producto, restar las entregas de las ventas activas del mismo promotor y mostrar asignado, unidades utilizadas y saldo. Usar inventario general solo como respaldo si no existen asignaciones personales.

El detalle explícito `redemptionItems` representa unidades totales entregadas, no unidades por operación. Sus ceros prevalecen sobre la bonificación teórica; solo usar la mecánica cuando falta el detalle explícito. Mantener aparte el número de operaciones de canje.

**Why:** Al revisar cambios de la aplicación fuente se encontraron ventas editadas cuyo detalle actual difería de los movimientos históricos `CANJE`. Usar el texto de la mecánica o volver a multiplicar el detalle por el número de canjes inflaría el consumo.

**How to apply:** Para el saldo del dashboard priorizar el detalle actual de la venta; no sumar también sus movimientos CANJE ni reconciliar automáticamente los registros externos. Señalar faltantes por promotor/producto, incluso cuando no exista una asignación para ese producto.

La nueva jerarquía del aplicativo es Almacén → Mercado registrado en la venta → Venta del promotor → Reporte de canje.

**Why:** El usuario explicó: «se creo una tabla Almacen en el APK y esta tabla Almacen es el eje central que distribuye a cada mercada segun el registro de la venta», con el ejemplo «Almacen TRUJILLO - Mercado LA HERMELINDA - Venta del promotor y reporte de canje». Esto sustituye la anterior atribución de ventas al mercado asignado actualmente al promotor.

**How to apply:** Seguir el mercado registrado en la venta y su relación explícita con el almacén; no mover ventas históricas por cambios de asignación del promotor ni inferir almacenes por coincidencia de nombres o ciudades. Mantener venta y canje trazables al mismo mercado/almacén.

Para contactos de degustación, sumar `leads` únicamente cuando el mismo cierre tenga consumo real de degustación; ignorar contactos aislados con consumo cero.

**Why:** Los contactos registrados no equivalen a movimientos físicos de stock.

**How to apply:** Mantener los contactos reales separados de unidades físicas y contactos esperados.

El stock de Panetón (degustación) inicia en 50 unidades por promotor; reposiciones personales se suman y los movimientos `DEGUSTACION` descuentan unidades físicas. Cada Panetón usado representa 80 leads esperados; los leads realmente registrados se muestran aparte.

**Why:** Los cierres de sesión registran contactos y los movimientos de inventario registran cantidades físicas; ambas fuentes pueden divergir.

**How to apply:** Calcular el saldo por promotor con base de 50 + ajustes personales − movimientos físicos, limitarlo a cero; para la meta de contacto multiplicar los Panetones usados por 80 y compararla con los leads registrados. No mezclar la reserva general del mercado con stock personal.
---
name: Ventas e inventario en vivo
description: Regla para combinar datos comerciales y promocionales provenientes de la base externa.
---

El inventario, los movimientos promocionales y los cierres de sesión no deben convertirse en ventas sintéticas.

**Why:** Contarlos como registros comerciales inflaría transacciones, productos, mercados y tendencias aunque no exista ninguna venta real.

**How to apply:** Mantener ventas reales e inventario promocional como fuentes separadas durante el cálculo. Combinar sus resultados únicamente en tarjetas y vistas de stock/Kardex.

Los gráficos de movimientos de inventario y contactos esperados no deben asignarse a categorías de clientes si no existe un cliente vinculado; mostrar sus valores como «Sin categoría».

**Why:** El usuario confirmó que los datos sin cliente deben permanecer visibles sin atribución inventada.

**How to apply:** Segmentar ventas y canjes desde las filas con cliente; mantener Kardex, stock y contactos de almacén como «Sin categoría», aunque compartan región o promotor con una venta.

El saldo por almacén reemplaza el stock personal como fuente del saldo del dashboard.

**Why:** El usuario confirmó «Saldo por almacén (recomendado)» al adaptar la nueva jerarquía del APK. Esto sustituye las reglas anteriores de asignaciones personales y base de 50 panetones por promotor.

**How to apply:** Mostrar el saldo actual registrado en el almacén. No sumar inventario personal ni descontar nuevamente las ventas. Mercado/promotor conservan trazabilidad comercial, no cuotas del saldo central. Las fechas no reconstruyen saldos históricos.

El detalle explícito `redemptionItems` representa unidades totales entregadas, no unidades por operación. Sus ceros prevalecen sobre la bonificación teórica; solo usar la mecánica cuando falta el detalle explícito. Mantener aparte el número de operaciones de canje.

**Why:** Al revisar cambios de la aplicación fuente se encontraron ventas editadas cuyo detalle actual difería de los movimientos históricos `CANJE`. Usar el texto de la mecánica o volver a multiplicar el detalle por el número de canjes inflaría el consumo.

**How to apply:** Para el reporte de entregas priorizar el detalle actual de la venta. Mostrar el consumo registrado en movimientos de almacén como una medida separada: puede diferir de ventas editadas. No forzar igualdad ni reconciliar registros externos.

La nueva jerarquía del aplicativo es Almacén → Mercado registrado en la venta → Venta del promotor → Reporte de canje.

**Why:** El usuario explicó: «se creo una tabla Almacen en el APK y esta tabla Almacen es el eje central que distribuye a cada mercada segun el registro de la venta», con el ejemplo «Almacen TRUJILLO - Mercado LA HERMELINDA - Venta del promotor y reporte de canje». Esto sustituye la anterior atribución de ventas al mercado asignado actualmente al promotor.

**How to apply:** Seguir el mercado registrado en la venta y su relación explícita con el almacén; no mover ventas históricas por cambios de asignación del promotor ni inferir almacenes por coincidencia de nombres o ciudades. Mantener venta y canje trazables al mismo mercado/almacén.

La degustación se mide con los panetones utilizados en los movimientos del almacén: cada unidad de 900 g equivale a 80 contactos y cada unidad de 85 g equivale a 10 contactos. Aplicar esta medida a todas las referencias de degustación del dashboard.

**Why:** El usuario definió ambos rendimientos por presentación y pidió replicarlos en todo lo referente a degustación. Los cierres solo pueden cubrir una parte del consumo; no reemplazan los movimientos del almacén.

**How to apply:** Sumar contactos por presentación, nunca multiplicar todas las unidades por 80. Identificar los mercados desde el mercado explícito del movimiento y mostrar los que tuvieron consumo; dejar visible cualquier consumo sin mercado. Los contactos calculados son estimados, no registros de personas. El stock inicial conserva la definición del reporte indicada abajo y pertenece al almacén, no a cada mercado; no duplicar su total cuando varios mercados comparten almacén.

La historia de movimientos de almacén contiene correcciones, reconstrucciones y snapshots; no es un libro de entradas/salidas que se pueda sumar sin interpretar esos registros.

**Why:** El aplicativo ha regularizado y reconstruido stock. La suma pedida para «Stock inicial» debe entenderse como un valor derivado del reporte, no como un snapshot histórico original.

**How to apply:** Conservar el saldo vigente del almacén como autoritativo y no descontar las ventas otra vez. En la tabla global por producto, mostrar «Stock inicial» como saldo actual + consumo de origen, según la definición explícita del usuario; dejar visibles ambos componentes. Mantener las presentaciones de panetón diferenciadas y no volver a aplicar la antigua base de 50 por promotor.

Los movimientos `RESTAURACION` que incluyen `restoresMovementId` revierten parcial o totalmente el movimiento de uso enlazado; el consumo mostrado debe ser el saldo neto de esas restauraciones.

**Why:** Al editar un registro en la aplicación fuente, ésta conserva el movimiento previo y registra una restauración vinculada. Sumar solo el valor absoluto del uso histórico dejó panetones restaurados como si todavía se hubieran consumido.

**How to apply:** Restar cada restauración de su movimiento de uso por ID, almacén y producto antes de calcular el Kardex, los contactos y los totales por mercado; conservar el remanente cuando la restauración sea parcial.

El botón «Regularizar degustación» de la aplicación fuente genera movimientos `AJUSTE_DEGUSTACION`; deben incluirse como uso en las presentaciones de degustación, igual que las regularizaciones existentes.

**Why:** El usuario confirmó que la presentación omitía esos registros nuevos y pidió incorporarlos al cálculo.

**How to apply:** Incluir `AJUSTE_DEGUSTACION` en los cálculos de consumo por almacén, panetones y contactos por mercado; mantener el tratamiento de cantidad absoluta y las restauraciones vinculadas.
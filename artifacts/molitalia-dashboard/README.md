# TODINNO | Dashboard Gerencial de Activaciones y Canjes

Dashboard ejecutivo para analizar activaciones, canjes, cobertura, resultados comerciales, productividad de campo y calidad de ejecución de Todinno.

## Ejecutar en Replit

La vista se inicia desde el workflow **MOLITALIA Dashboard Gerencial: web**. Para una comprobación local del paquete:

```bash
pnpm --filter @workspace/molitalia-dashboard run typecheck
PORT=5173 BASE_PATH=/ pnpm --filter @workspace/molitalia-dashboard run build
```

## Actualizar la base

1. En la cabecera del dashboard, selecciona **Cargar base**.
2. Elige un archivo `.xlsx`, `.xls` o `.csv`.
3. La app leerá la primera hoja del Excel y recalculará toda la vista en el navegador.

La base debe conservar, cuando corresponda, los encabezados de la demostración:

- `Nro. de Formulario`, `Fecha`, `Ciudad`, `Tipo Comercio`, `Mercado`
- `Punto de Venta / Cliente`, `Tipo de Acción Denominación`
- `Cantidad de Canjes`, `Total Kilos`, `Monto Total (Soles)`, `Und`, `Pre-Uni`
- `Nombre_Usuario (Embajador)`, `Categoría`, `Producto (SKU)`
- `Foto de Inicio`, `Foto de Comprobante`, `Foto de Premiación`, `Nro. de Boleta`

Los valores se procesan localmente. La carga no envía el archivo a un servidor ni utiliza base de datos.

## Uso ejecutivo

- Usa los filtros globales para restringir fecha, ciudad, mercado, tipo de comercio, acción, embajador, categoría, producto, mecánica o punto de venta.
- El menú lateral da acceso a las ocho vistas analíticas.
- Cada gráfico permite descargar el conjunto que lo alimenta en CSV.
- **Exportar** descarga el detalle filtrado con nombres de clientes, DNI/CE, puntos de venta, embajadores y evidencias originales.
- El ícono de impresión abre el diálogo del navegador para guardar la vista como PDF.
- **Modo Gerencia** vuelve al resumen y permite navegar las vistas con Anterior/Siguiente.

## Visibilidad de datos

El dashboard muestra los datos personales originales disponibles en la base, incluyendo nombres de clientes, DNI/CE y nombres de embajadores. El uso y la distribución de las vistas y exportaciones debe limitarse a usuarios autorizados por Todinno y Below Group.

## Datos de demostración

La app incluye una base local de 200 registros. Los resultados generales esperados son aproximadamente:

- 200 actividades o registros de demostración
- 617 canjes
- S/ 24,137 de valor total
- 10 ciudades y 22 mercados

El módulo de Calidad de Ejecución muestra duplicados, campos incompletos, faltantes de evidencia, fechas futuras, diferencias de fecha y montos inconsistentes para que cualquier desviación sea visible.
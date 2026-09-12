---
name: Entrega de fotos firmadas
description: Regla para mostrar fotos de canjes provenientes de URLs firmadas del sistema remoto.
---

Las URLs firmadas de fotos de canjes pueden responder correctamente desde el servidor remoto pero fallar al cargarse directamente desde el navegador; deben entregarse mediante una ruta interna controlada por el dashboard.

**Why:** La URL remota puede redirigir, expirar o aplicar restricciones distintas al navegador, aunque el servidor pueda descargarla como una imagen válida.

**How to apply:** Mantener la referencia remota en la base y servir la imagen desde el backend usando un identificador de venta, validando que la fuente corresponda a la tabla `sales` y que el contenido sea `image/*`. Un nombre de archivo sin URL ni ID de Drive no es recuperable desde el dashboard y debe mostrarse como referencia no disponible.
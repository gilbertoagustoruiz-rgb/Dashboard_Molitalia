---
name: Actualización de íconos PWA
description: Cómo evitar que Android o Chrome reutilicen un ícono anterior al reinstalar el dashboard.
---

Cada cambio del ícono instalado debe publicar archivos con nombres nuevos y actualizar tanto la URL del manifiesto como la versión de caché del service worker.

**Why:** Reemplazar los bytes detrás de la misma ruta no fue suficiente; el dispositivo instaló el nombre nuevo con el ícono anterior almacenado en caché.

**How to apply:** Usar rutas únicas para los tamaños 192, 512 y maskable, versionar el enlace al manifiesto y aumentar el nombre de caché del service worker. Quien ya tenga la PWA instalada debe desinstalarla completamente antes de reinstalar.
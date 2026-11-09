---
name: Estado visual de promotores
description: Fuente y colores para distinguir promotores activos de inactivos en el dashboard.
---

El estado de actividad confiable proviene de `users.status` en Below Trade: `ACTIVO` e `INACTIVO`. Mostrar los nombres activos en verde esmeralda y los inactivos en gris claro. Para sombrear la grilla diaria, usar el `updatedAt` del perfil inactivo como fecha inicial aprobada; las celdas de esa fecha en adelante van en gris oscuro.

**Why:** El usuario pidió distinguir promotores que ya no están activos, pidió sombrear sus días desde que se inactivaron y aprobó usar `updatedAt` porque la fuente no conserva una fecha explícita ni historial de cambios de estado.

**How to apply:** Propagar el estado y `updatedAt` desde el perfil unido a cada venta; no deducir actividad por la antigüedad de las ventas ni usar la fecha de sincronización de la base como sustituto. Para fuentes sin estado o fecha explícitos, no adivinar.

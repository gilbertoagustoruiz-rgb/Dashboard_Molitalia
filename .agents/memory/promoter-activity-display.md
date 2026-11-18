---
name: Estado visual de promotores
description: Fuente y colores para distinguir promotores activos de inactivos en el dashboard.
---

El estado de actividad confiable proviene de `users.status` en Below Trade: `ACTIVO` e `INACTIVO`. Mostrar los nombres activos en verde esmeralda y los inactivos en gris claro. En la grilla diaria, usar la creación del usuario y `updatedAt` del perfil inactivo como límites: negro antes de su creación y desde la baja; verde si vendió dentro de su periodo activo; gris claro si no vendió.

El rango global del resumen diario comienza en la fecha de creación más antigua de los promotores, independiente de los filtros aplicados, y termina en el día actual de `America/Lima`; no proyectar fechas futuras.

**Why:** El usuario pidió que esa primera creación marque el inicio de operaciones y que el reporte no se extienda después de hoy. También definió los tres colores y aprobó `updatedAt` como referencia de baja porque la fuente no conserva una fecha explícita ni historial de cambios de estado.

**How to apply:** Propagar `users.created_at`, `users.status` y el `updatedAt` del perfil desde la fuente. Calcular el inicio con todas las filas, antes de aplicar filtros. No deducir actividad por antigüedad de ventas ni usar la fecha de sincronización como sustituto. Para registros sin fechas, no inventar límites.

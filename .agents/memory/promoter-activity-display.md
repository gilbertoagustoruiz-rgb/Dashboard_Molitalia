---
name: Estado visual de promotores
description: Fuente y colores para distinguir promotores activos de inactivos en el dashboard.
---

El estado de actividad confiable proviene de `users.status` en Below Trade: `ACTIVO` e `INACTIVO`. Mostrar los nombres activos en verde esmeralda y los inactivos en gris claro.

**Why:** El usuario pidió distinguir promotores que ya no están activos en el sistema, y se confirmó que el estado existe en el perfil de usuario de la fuente.

**How to apply:** Propagar el estado desde el perfil unido a cada venta; no deducirlo por la antigüedad de la última venta. Para fuentes sin estado explícito, conservar el color normal en vez de adivinar.

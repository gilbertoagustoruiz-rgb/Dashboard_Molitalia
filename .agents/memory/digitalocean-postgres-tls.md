---
name: TLS de DigitalOcean
description: Restricción de certificados al conectar el dashboard con PostgreSQL administrado de DigitalOcean.
---

Cuando la cadena PostgreSQL de DigitalOcean usa `sslmode=require`, la conexión debe mantener TLS pero no exigir una CA pública (`rejectUnauthorized: false`) si la cadena entrega un certificado autofirmado. La conexión principal debe fallar de forma visible si no puede llegar a DigitalOcean; no debe ocultar el problema usando datos antiguos del API de respaldo.

**Why:** La validación estricta produjo `SELF_SIGNED_CERT_IN_CHAIN` y el dashboard terminó mostrando 25 ventas del API de Replit en lugar de los 31 registros de DigitalOcean.

**How to apply:** Interpretar `sslmode` de la URL al crear el pool. Mantener la validación de CA para modos de verificación explícita; si se requiere endurecimiento adicional, configurar el certificado CA de DigitalOcean en vez de volver al API anterior.
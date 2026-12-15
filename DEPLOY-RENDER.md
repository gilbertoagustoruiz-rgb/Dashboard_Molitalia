# Despliegue en Render · Dashboard Gerencial Molitalia

El código del dashboard no se modificó. Solo se agregaron `render.yaml`, `.node-version`, `.env.example` y esta guía.

## Opción A: Blueprint (recomendada)
1. Sube el proyecto a GitHub (repo `dashboardMolitalia`).
2. Render → **New → Blueprint** → elige el repo.
3. Completa las variables pedidas: `BELOW_TRADE_DATABASE_URL`, `ANALYST_USERNAME`, `ANALYST_PASSWORD`, `BELOW_TRADE_APP_URL`. `SESSION_SECRET` lo genera Render.
4. **Apply**.

## Opción B: Web Service manual
- Runtime: Node
- Build: `npx -y pnpm@10.26.1 install --frozen-lockfile && npx -y pnpm@10.26.1 --filter @workspace/ventas-dashboard run build`
- Start: `cd artifacts/ventas-dashboard && NODE_ENV=production node server.mjs`
- Health check: `/`
- Variables: `NODE_VERSION=24`, `PORT=10000`, `BASE_PATH=/` + las del paso 3.

## Notas
- `PORT` y `BASE_PATH` deben existir como variables: `vite.config.ts` las exige durante el build.
- No pongas `NODE_ENV=production` como variable global: pnpm no instalaría Vite y el build fallaría (ya va en el comando de arranque).
- Si la base de DigitalOcean tiene **Trusted Sources**, agrega las IP de salida de Render (servicio → Connect → Outbound). Si faltan, el dashboard mostrará "No se pudo consultar Below Trade Panetones".
- Los archivos de Replit (`.replit`, `.replit-artifact`, plugins) se dejaron intactos; Render los ignora.
- `corepack enable` falla en Render (sistema de archivos de solo lectura); por eso el build usa `npx -y pnpm@10.26.1`.

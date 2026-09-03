#!/usr/bin/env bash
set -euo pipefail

pnpm install --frozen-lockfile
PORT="${PORT:-3000}" BASE_PATH="${BASE_PATH:-/}" pnpm --filter @workspace/ventas-dashboard run build
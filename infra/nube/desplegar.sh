#!/usr/bin/env bash
# Despliegue de AquaDam Control en una máquina Ubuntu (Oracle Cloud «Always Free», ARM o x86) — RNF-10, RNF-11.
# Se ejecuta DENTRO de la máquina, por SSH:   bash desplegar.sh
# Qué hace: instala Docker, baja el repositorio, crea los secretos (solo la primera vez), compila la web con Docker,
# levanta nginx + API + PostgreSQL/PostGIS + simulador y abre una dirección HTTPS con un túnel de Cloudflare.
# No abre puertos de entrada: solo hace falta el SSH que ya trae la máquina. Se puede repetir para actualizar.
set -euo pipefail

REPO_URL="${REPO_URL:-https://github.com/ecampover13-boop/aquadam.git}"
RAMA="${RAMA:-develop}"
DIR="${DIR:-$HOME/aquadam}"
paso() { printf '\n▶ %s\n' "$1"; }

paso "1/6 Docker"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sudo sh
fi
D="sudo docker"

paso "2/6 Código ($RAMA)"
command -v git >/dev/null 2>&1 || sudo apt-get install -y git
if [ -d "$DIR/.git" ]; then git -C "$DIR" fetch origin "$RAMA" && git -C "$DIR" checkout "$RAMA" && git -C "$DIR" pull --ff-only origin "$RAMA"
else git clone --branch "$RAMA" "$REPO_URL" "$DIR"; fi
cd "$DIR"

paso "3/6 Secretos (solo la primera vez; .servidor.env no se sube a git)"
if [ ! -f .servidor.env ]; then
  hex() { openssl rand -hex "$1"; }
  {
    echo "# Generado por infra/nube/desplegar.sh. NO se versiona."
    echo "DB_PASSWORD=$(hex 16)"
    echo "JWT_ACCESS_SECRET=$(hex 32)"
    echo "INGEST_HMAC_SECRET=$(hex 16)"
    echo "ACTUATOR_HMAC_SECRET=$(hex 16)"
    echo "SEED_PASSWORD=$(hex 8)Aa1"
    echo "JWT_ACCESS_TTL_SECONDS=3600"
  } > .servidor.env
  chmod 600 .servidor.env
fi
# La imagen oficial de PostGIS solo existe para x86; en ARM (Ampere de Oracle) se usa una compilación comunitaria multiarquitectura.
if [ "$(uname -m)" = "aarch64" ] && ! grep -q '^POSTGIS_IMAGE=' .servidor.env; then echo 'POSTGIS_IMAGE=imresamu/postgis:16-3.4' >> .servidor.env; fi

paso "4/6 Compilando la web (varios minutos la primera vez)"
$D run --rm -v "$PWD":/app -w /app node:22-bookworm-slim sh -c \
  "corepack enable && pnpm install --frozen-lockfile --ignore-scripts && pnpm --filter @aquadam/contracts build && pnpm --filter @aquadam/web build"

paso "5/6 Levantando los servicios (la primera vez construye imágenes: 10 a 20 minutos)"
$D compose -p aquadam-servidor -f infra/compose.servidor.yml --env-file .servidor.env up -d --build
for i in $(seq 1 60); do
  if curl -fs http://localhost:8080/health/ready >/dev/null 2>&1; then echo "✔ Servidor listo en la máquina"; break; fi
  sleep 5
done

paso "6/6 Dirección HTTPS (túnel de Cloudflare como servicio)"
if ! command -v cloudflared >/dev/null 2>&1; then
  ARQ=$(dpkg --print-architecture)   # amd64 o arm64
  curl -fsSL -o /tmp/cloudflared.deb "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-${ARQ}.deb"
  sudo dpkg -i /tmp/cloudflared.deb
fi
if [ ! -f /etc/systemd/system/aquadam-tunel.service ]; then
  sudo tee /etc/systemd/system/aquadam-tunel.service >/dev/null <<UNIT
[Unit]
Description=Tunel HTTPS de AquaDam Control
After=network-online.target docker.service
[Service]
ExecStart=$(command -v cloudflared) tunnel --no-autoupdate --url http://localhost:8080
Restart=always
RestartSec=5
[Install]
WantedBy=multi-user.target
UNIT
  sudo systemctl daemon-reload
  sudo systemctl enable --now aquadam-tunel
else
  sudo systemctl restart aquadam-tunel
fi
URL=""
for i in $(seq 1 30); do
  URL=$(sudo journalctl -u aquadam-tunel --no-pager -n 100 2>/dev/null | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -1 || true)
  [ -n "$URL" ] && break; sleep 2
done
echo
echo "════════════════════════════════════════════════"
echo "  Dirección pública: ${URL:-no se obtuvo; mire: sudo journalctl -u aquadam-tunel}"
echo "  Clave de los usuarios demo:  grep SEED_PASSWORD $DIR/.servidor.env"
echo "  Usuarios: admin@aquadam.local · mvera@aquadam.local · dchavez@aquadam.local"
echo "════════════════════════════════════════════════"
echo "  Para actualizar más adelante, vuelva a ejecutar: bash $DIR/infra/nube/desplegar.sh"
echo "  La dirección trycloudflare.com cambia si el servicio del túnel se reinicia."

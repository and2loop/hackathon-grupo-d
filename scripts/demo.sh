#!/usr/bin/env bash
# Arranque de la demo de 480 Academy.
#
# Prepara la base de datos de la demo (fuera del repositorio), carga los recuentos simulados
# del panel, arranca la API aceptando conexiones del móvil y muestra las direcciones.
# Se puede repetir: no duplica cuentas ni recuentos.
#
# Uso (desde cualquier carpeta):
#   scripts/demo.sh                 prepara lo que falte y arranca la API
#   scripts/demo.sh --desde-cero    borra la base de la demo y la crea de nuevo (tras un ensayo)
#   scripts/demo.sh --solo-preparar prepara la base y muestra las direcciones, sin arrancar la API
#
# Variables opcionales:
#   API_PORT       puerto de la API (por defecto 3000, el que busca la app)
#   API_DATABASE   fichero SQLite de la demo (por defecto ~/.local/state/480-academy/demo.sqlite)
#   DEMO_AVANCE_USER, DEMO_AVANCE_PASSWORD, DEMO_NUEVA_USER, DEMO_NUEVA_PASSWORD
#                  credenciales de las dos cuentas de demo. Si faltan, el script las pide
#                  sin mostrarlas. Nunca las escribas en el repositorio.

set -euo pipefail

raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
desde_cero=false
solo_preparar=false

for argumento in "$@"; do
  case "$argumento" in
    --desde-cero) desde_cero=true ;;
    --solo-preparar) solo_preparar=true ;;
    -h|--help) sed -n '2,19p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Opción desconocida: $argumento (usa --help)" >&2; exit 2 ;;
  esac
done

export NODE_NO_WARNINGS=1 # oculta el aviso de que node:sqlite es experimental
export API_PORT="${API_PORT:-3000}"
export API_DATABASE="${API_DATABASE:-${XDG_STATE_HOME:-$HOME/.local/state}/480-academy/demo.sqlite}"

aviso() { printf '\n\033[1m%s\033[0m\n' "$*"; }
falla() { printf '\n\033[31mError:\033[0m %s\n' "$*" >&2; exit 1; }

# 1. Comprobaciones previas -------------------------------------------------------------------

command -v node >/dev/null || falla "No encuentro Node. Entra en el entorno del proyecto con 'nix develop'."
node -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 15) ? 0 : 1)' \
  || falla "Hace falta Node 22.15 o posterior (tienes $(node --version))."

# La base de la demo no puede vivir dentro del repositorio: tiene cuentas y contraseñas cifradas.
case "$(realpath -m "$API_DATABASE")/" in
  "$raiz"/*) falla "API_DATABASE ($API_DATABASE) está dentro del repositorio. Elige un fichero fuera." ;;
esac

# ¿Hay algo escuchando ya en el puerto?
puerto_ocupado() { (exec 3<>"/dev/tcp/127.0.0.1/$API_PORT") 2>/dev/null; }
es_nuestra_api() { curl -fsS --max-time 2 "http://127.0.0.1:$API_PORT/estadisticas" 2>/dev/null | grep -q tramosMasFallados; }

api_ya_arrancada=false
if puerto_ocupado; then
  if es_nuestra_api; then
    api_ya_arrancada=true
  else
    falla "El puerto $API_PORT está ocupado por otro programa. Ciérralo o usa otro: API_PORT=3001 $0"
  fi
fi

# 2. Base de datos desde cero (opcional) -------------------------------------------------------

if $desde_cero; then
  $api_ya_arrancada && falla "La API ya está arrancada en el puerto $API_PORT. Párala (Ctrl+C en su terminal) antes de usar --desde-cero."
  aviso "Borrando la base de la demo: $API_DATABASE"
  rm -f -- "$API_DATABASE" "$API_DATABASE-wal" "$API_DATABASE-shm"
fi

mkdir -p -- "$(dirname "$API_DATABASE")"
cd "$raiz"

# 3. Cuentas de demo ---------------------------------------------------------------------------

# Cuenta cuántas cuentas de demo hay ya en la base (0, 1 o 2). Solo lee: no toca la API.
cuentas_preparadas() {
  node -e '
    const { existsSync } = require("node:fs");
    const ruta = process.env.API_DATABASE;
    if (!existsSync(ruta)) { console.log(0); process.exit(0); }
    const { DatabaseSync } = require("node:sqlite");
    const db = new DatabaseSync(ruta, { readOnly: true });
    try { console.log(db.prepare("SELECT COUNT(*) AS n FROM cuentas_demo").get().n); }
    catch { console.log(0); }
    finally { db.close(); }
  ' 2>/dev/null
}

pedir() { # pedir VARIABLE "Texto" [secreto]
  local nombre="$1" texto="$2" secreto="${3:-}" valor=""
  if [[ -n "${!nombre:-}" ]]; then return; fi
  [[ -t 0 ]] || falla "Falta $nombre y no hay terminal para pedirla. Pásala como variable de entorno."
  while [[ -z "${valor// /}" ]]; do
    printf '%s: ' "$texto"
    if [[ -n "$secreto" ]]; then read -rs valor; echo; else read -r valor; fi
  done
  printf -v "$nombre" '%s' "$valor"
  export "${nombre?}"
}

credenciales_dadas=false
[[ -n "${DEMO_AVANCE_USER:-}${DEMO_AVANCE_PASSWORD:-}${DEMO_NUEVA_USER:-}${DEMO_NUEVA_PASSWORD:-}" ]] && credenciales_dadas=true

if [[ "$(cuentas_preparadas)" == "2" ]] && ! $credenciales_dadas; then
  aviso "Cuentas de demo: ya estaban preparadas."
else
  aviso "Cuentas de demo (las contraseñas no se muestran ni se guardan en ningún fichero del repo)"
  pedir DEMO_AVANCE_USER "Usuario de la cuenta con avance"
  pedir DEMO_AVANCE_PASSWORD "Contraseña de la cuenta con avance" secreto
  pedir DEMO_NUEVA_USER "Usuario de la cuenta nueva"
  pedir DEMO_NUEVA_PASSWORD "Contraseña de la cuenta nueva" secreto
  node api/preparar-demo.mjs || falla "No se pudieron preparar las cuentas. Si ya existían, usa las mismas credenciales o --desde-cero."
fi
unset DEMO_AVANCE_PASSWORD DEMO_NUEVA_PASSWORD

# 4. Recuentos simulados del panel ------------------------------------------------------------

aviso "Panel de tutores"
node api/preparar-estadisticas-demo.mjs

# 5. Direcciones -------------------------------------------------------------------------------

ip_local() {
  local ip=""
  if command -v ip >/dev/null; then
    ip="$(ip -4 route get 1.1.1.1 2>/dev/null | awk '{for (i = 1; i < NF; i++) if ($i == "src") { print $(i + 1); exit }}')"
  fi
  if [[ -z "$ip" ]] && command -v ipconfig >/dev/null; then # macOS
    ip="$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || true)"
  fi
  if [[ -z "$ip" ]] && command -v hostname >/dev/null; then
    ip="$(hostname -I 2>/dev/null | awk '{print $1}')"
  fi
  printf '%s' "$ip"
}

ip="$(ip_local)"
aviso "Direcciones de la demo"
echo "  Base de datos:     $API_DATABASE"
echo "  Panel de tutores:  http://127.0.0.1:$API_PORT/panel   (solo se abre en este portátil)"
if [[ -n "$ip" ]]; then
  echo "  IP del portátil:   $ip"
  echo "  API para el móvil: http://$ip:$API_PORT"
  echo
  echo "  En otra terminal, arranca la app y escanea el QR con Expo Go:"
  if [[ "$API_PORT" == "3000" ]]; then
    echo "    cd app && npx expo start"
  else
    echo "    cd app && EXPO_PUBLIC_API_URL=http://$ip:$API_PORT npx expo start"
  fi
else
  echo "  IP del portátil:   no la encuentro. ¿Estás conectado a la wifi o al móvil?"
fi

if $api_ya_arrancada; then
  aviso "La API ya estaba arrancada en el puerto $API_PORT. No arranco otra."
  exit 0
fi
if $solo_preparar; then
  aviso "Base preparada. Arranca la API con: scripts/demo.sh"
  exit 0
fi

# 6. API ---------------------------------------------------------------------------------------

# Si existe una clave de DeepSeek fuera del repo y no viene por entorno, la cargamos sin mostrarla.
clave_deepseek="${XDG_STATE_HOME:-$HOME/.local/state}/480-academy/deepseek.key"
if [[ -z "${DEEPSEEK_API_KEY:-}" && -r "$clave_deepseek" ]]; then
  DEEPSEEK_API_KEY="$(tr -d '\r\n' < "$clave_deepseek")"
  export DEEPSEEK_API_KEY
fi

aviso "Arrancando la API (Ctrl+C para pararla)"
export API_HOST=0.0.0.0
exec node api/start.mjs

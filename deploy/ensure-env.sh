#!/usr/bin/env bash
# Ensures the production .env ON THE SERVER, outside any checkout (deploy-kit github-selfhosted-deploy).
# Idempotent: runs on every deploy, only appends what is missing, never rewrites an existing line.
#
#   - first run on a new server: creates the file (umask 077 / chmod 600) and generates the secrets here
#   - a new key in the code: added on the next run (generated, default or empty)
#   - a required key empty: error with the variable NAME; a recommended one empty: warning
#   - never prints a value (this repository is public, and so are its Actions logs)
#
# Secrets are born and stay on the server. To change a value: edit the file on the server and run the
# deploy workflow (workflow_dispatch). The existing file, written by the old workflow from GitHub
# secrets, is reused as is.
# Usage: bash deploy/ensure-env.sh <path-to-.env>
set -euo pipefail
ENV_FILE="${1:?usage: ensure-env.sh <path-to-.env>}"

# Generated once on the server: NAME=command. Hex: goes into a URL without escaping.
GENERATED=(
  "POSTGRES_PASSWORD=openssl rand -hex 24"
  "JWT_SECRET=openssl rand -hex 64"
  # Staff (CMS) sessions, from EI-68. Generating it before that PR merges is harmless (unused).
  "STAFF_JWT_SECRET=openssl rand -hex 64"
)
# Non-secret defaults. Added only when the key is missing.
DEFAULTS=(
  "POSTGRES_USER=engenhariainversa"
  "POSTGRES_DB=engenhariainversa"
  "NEXT_PUBLIC_API_URL=https://api.engenhariainversa.com.br"
  "NEXT_PUBLIC_GRAPHQL_PATH=/graphql"
)
# Optional: added empty for the operator to fill in. Empty = feature off.
OPTIONAL=()
# Required: the deploy stops when missing or empty.
REQUIRED=(
  POSTGRES_USER POSTGRES_PASSWORD POSTGRES_DB DATABASE_URL JWT_SECRET STAFF_JWT_SECRET NEXT_PUBLIC_API_URL
  NEXT_PUBLIC_GRAPHQL_PATH
)
# Recommended: empty gives a ::warning:: (the app starts, something is off).
RECOMMENDED=()

umask 077
mkdir -p "$(dirname "$ENV_FILE")"
existed=0; [ -s "$ENV_FILE" ] && existed=1
if [ ! -e "$ENV_FILE" ]; then
  : > "$ENV_FILE"
  echo "created: $ENV_FILE"
fi
chmod 600 "$ENV_FILE"

has() { grep -q "^$1=" "$ENV_FILE"; }
filled() { grep -Eq "^$1=.+" "$ENV_FILE"; }
value() { sed -n "s/^$1=//p" "$ENV_FILE" | tail -1; }

backed_up=0
append() { # append NAME VALUE: one backup per run, then append the line
  if [ "$backed_up" = 0 ] && [ "$existed" = 1 ]; then
    cp -p "$ENV_FILE" "$ENV_FILE.bak-$(date +%Y%m%d%H%M%S)"
    backed_up=1
  fi
  printf '%s=%s\n' "$1" "$2" >> "$ENV_FILE"
}

for entry in "${GENERATED[@]}"; do
  name=${entry%%=*}; cmd=${entry#*=}
  has "$name" && continue
  append "$name" "$(bash -c "$cmd")"
  echo "generated: $name"
done
for entry in "${DEFAULTS[@]}"; do
  name=${entry%%=*}
  has "$name" && continue
  append "$name" "${entry#*=}"
  echo "default: $name"
done
for name in ${OPTIONAL[@]+"${OPTIONAL[@]}"}; do
  has "$name" && continue
  append "$name" ""
  echo "::notice::$name added empty to $ENV_FILE; fill it in on the server to turn the feature on"
done
# New server: the database URL comes from the generated credentials (host `db` on the compose network).
if ! has DATABASE_URL; then
  append DATABASE_URL "postgresql://$(value POSTGRES_USER):$(value POSTGRES_PASSWORD)@db:5432/$(value POSTGRES_DB)"
  echo "derived: DATABASE_URL"
fi

missing=0
for name in "${REQUIRED[@]}"; do
  filled "$name" || { echo "::error::$name missing or empty in $ENV_FILE"; missing=1; }
done
for name in ${RECOMMENDED[@]+"${RECOMMENDED[@]}"}; do
  filled "$name" || echo "::warning::$name empty in $ENV_FILE"
done
# The backend refuses to boot with a shorter one (apps/backend/src/config/env.ts); fail before touching anything.
for name in JWT_SECRET STAFF_JWT_SECRET; do
  [ "$(value "$name" | tr -d '\n' | wc -c)" -ge 32 ] || { echo "::error::$name shorter than 32 characters in $ENV_FILE"; missing=1; }
done
[ "$(value JWT_SECRET)" != "$(value STAFF_JWT_SECRET)" ] || { echo "::error::STAFF_JWT_SECRET equals JWT_SECRET in $ENV_FILE"; missing=1; }
[ "$missing" = 0 ] || exit 1

# Names only, never values.
echo "keys in $ENV_FILE: $(sed -n 's/^\([A-Za-z_][A-Za-z0-9_]*\)=.*/\1/p' "$ENV_FILE" | sort | tr '\n' ' ')"

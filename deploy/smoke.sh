#!/usr/bin/env bash
# End-to-end check through the host nginx (TLS on 127.0.0.1, real Host names), after the health checks:
# the CMS content reaches the API and the landing renders it on the server. Prints status lines only.
set -euo pipefail
LANDING=engenhariainversa.com.br
API=api.engenhariainversa.com.br
CMS=cms.engenhariainversa.com.br

get() { # get HOST PATH [curl args...]
  local host=$1 path=$2; shift 2
  curl -sk --max-time 15 --resolve "$host:443:127.0.0.1" "https://$host$path" "$@"
}

hero=$(get "$API" /graphql -H 'content-type: application/json' --data '{"query":"{ heroSection { title } }"}')
echo "$hero" | grep -q '"heroSection"' || { echo "::error::API did not answer the landing query"; exit 1; }
echo "api: landing query ok"

home=$(get "$LANDING" /)
echo "$home" | grep -q '<h1' || { echo "::error::landing home has no <h1> in the server HTML"; exit 1; }
echo "$home" | grep -q 'application/ld+json' || { echo "::error::landing home has no JSON-LD"; exit 1; }
echo "landing: home rendered on the server"

code=$(get "$CMS" /login -o /dev/null -w '%{http_code}')
[ "$code" = 200 ] || { echo "::error::CMS /login answered $code"; exit 1; }
echo "cms: /login 200"

#!/usr/bin/env bash
# Disposable, synthetic data only. Allocate random ports on the local Docker host.
set -euo pipefail
cd "$(dirname "$0")/.."
mode=${1:-all}
action=${2:---check}
case "$mode" in observe|archive|all) ;; *) exit 2;; esac
case "$action" in --record|--check) ;; *) echo 'Expected --check or --record' >&2; exit 2;; esac
if [[ $# -gt 2 ]]; then exit 2; fi
command -v docker >/dev/null || { echo 'Start a local Docker engine first.' >&2; exit 1; }
# Refuse remote Docker contexts. Only the containers started below are ever stopped.
endpoint=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
[[ -z "${DOCKER_CONTEXT:-}" ]] || endpoint=$(docker context inspect "$DOCKER_CONTEXT" --format '{{.Endpoints.docker.Host}}')
case "$endpoint" in unix://*|npipe://*) ;; *) echo 'Use a local Docker socket.' >&2; exit 1;; esac
# Engines before 28 may expose ports published to localhost on the same L2 network.
version=$(docker version --format '{{.Server.Version}}')
if [[ ! "$version" =~ ^([1-9][0-9]{0,2})[.] ]] || (( BASH_REMATCH[1] < 28 )); then
  echo 'Use Docker Engine 28 or newer for loopback port isolation.' >&2
  exit 1
fi
pg=
s3=
cleanup() {
  local rc=$?
  trap - EXIT INT TERM
  if [[ -n "$pg" ]]; then docker stop --time 12 "$pg" >/dev/null || rc=1; fi
  if [[ -n "$s3" ]]; then docker stop --time 35 "$s3" >/dev/null || rc=1; fi
  exit "$rc"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

# The name and disposable password are generated anew. Nothing is mounted.
export LAB_NAME="fjell_$(node -p "require('node:crypto').randomBytes(12).toString('hex')")"
export POSTGRES_DB=$LAB_NAME POSTGRES_PASSWORD=$LAB_NAME
pg=$(docker run --rm --detach --publish 127.0.0.1::5432 \
  --env POSTGRES_DB --env POSTGRES_PASSWORD \
  postgres@sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93)
export LAB_DATABASE=$(docker port "$pg" 5432/tcp)
if [[ "$mode" != observe ]]; then
  s3=$(docker run --rm --detach --publish 127.0.0.1::8333 \
    chrislusf/seaweedfs@sha256:99e4fa17c0e5e449e75faa67957a6216b4c342f9c5ab868474c25d5f028c3aef \
    server -s3 -dir=/data)
  export LAB_OBJECTS=$(docker port "$s3" 8333/tcp)
fi
for attempt in {1..90}; do
  if docker exec "$pg" pg_isready -h 127.0.0.1 -U postgres -d "$LAB_NAME" >/dev/null && \
     { [[ -z "$s3" ]] || curl --noproxy '*' -fs --max-time 2 "http://$LAB_OBJECTS/" >/dev/null; }; then
    if [[ "$mode" != archive ]]; then node programs/observe.mjs "$action"; fi
    if [[ "$mode" != observe ]]; then node programs/archive.mjs "$action"; fi
    exit 0
  fi
  sleep 1
done
echo 'Disposable services did not become ready.' >&2
exit 1

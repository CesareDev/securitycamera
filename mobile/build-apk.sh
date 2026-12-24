#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
output="$root/mobile/dist"
signing="$root/mobile/.signing"
platform=linux/amd64

if ! command -v docker >/dev/null; then
    echo "Install and start Docker to build the Android APK." >&2
    exit 1
fi

security_options=$(docker info --format '{{range .SecurityOptions}}{{println .}}{{end}}')
container_user="$(id -u):$(id -g)"
if [[ "$security_options" == *name=rootless* ]]; then
    container_user=0:0
fi

mkdir -p -- "$output"
(umask 077; mkdir -p -- "$signing")
if [[ ! -w "$output" || ! -x "$output" || ! -w "$signing" || ! -x "$signing" ]]; then
    echo "The build user needs write access to mobile/dist and mobile/.signing." >&2
    exit 1
fi

build_state=$(mktemp -d)
trap 'rm -rf -- "$build_state"' EXIT
DOCKER_BUILDKIT=1 docker build --load --platform "$platform" --file "$root/mobile/Dockerfile" \
    --iidfile "$build_state/image" --tag securitycamera-apk-builder "$root"

docker run --rm --platform "$platform" --network none --user "$container_user" \
    --env HOME=/tmp \
    --mount "type=bind,source=$signing,target=/signing" \
    --mount "type=bind,source=$output,target=/output" \
    "$(cat "$build_state/image")"

printf 'APK ready: %s/security-camera.apk\n' "$output"

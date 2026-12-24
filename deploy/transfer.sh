#!/usr/bin/env bash
# Build the web viewer and copy the Pi installation bundle over SSH.
set -euo pipefail

usage() {
    printf 'Usage: %s [USER@]HOST\n' "${0##*/}"
    printf 'Example: %s ubuntu@192.168.1.50\n' "${0##*/}"
    printf 'An address without a username uses ubuntu. Enclose IPv6 addresses in brackets.\n'
}

if [[ $# -eq 1 && ( $1 == --help || $1 == -h ) ]]; then
    usage
    exit 0
fi
if [[ $# -ne 1 ]]; then
    usage >&2
    exit 2
fi

destination=$1
if [[ $destination != *@* ]]; then
    destination="ubuntu@$destination"
fi
username=${destination%@*}
host=${destination##*@}
if [[ ! $username =~ ^[a-zA-Z_][a-zA-Z0-9_.-]*$ ]] ||
   [[ ! $host =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ && ! $host =~ ^\[[a-fA-F0-9:]+\]$ ]]; then
    usage >&2
    exit 2
fi

for tool in npm rsync ssh; do
    if ! command -v "$tool" >/dev/null; then
        printf 'Install %s on this computer and try again.\n' "$tool" >&2
        exit 1
    fi
done

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
(cd frontend && npm ci && npm run build)

rsync -aR -e ssh -- \
    camera.ini launch.py \
    backend/app.py backend/requirements.txt \
    deploy/install.sh deploy/mediamtx.yml deploy/prepare_config.py deploy/publish.sh \
    deploy/securitycamera-*.service \
    frontend/dist/ docs/index.html \
    "$destination:securitycamera/"

printf 'Deployment files copied to %s:~/securitycamera/.\n' "$destination"

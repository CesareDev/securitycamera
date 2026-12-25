#!/usr/bin/env bash
# Install a prebuilt web client and private camera service on Ubuntu Server.
set -euo pipefail
umask 022
cd "$(dirname "$0")/.."
[[ $EUID == 0 ]] || { echo "Run with sudo bash deploy/install.sh"; exit 1; }
[[ -f frontend/dist/index.html ]] || { echo "Build frontend/dist first"; exit 1; }
python3 -c 'import sys; assert sys.version_info >= (3, 11), "Python 3.11+ required"'
command -v ffmpeg >/dev/null
case $(uname -m) in
  aarch64) arch=arm64; hash=012019f4a4b63f3b6a0fded157ec849b0731e16a650e074ce0111f6769dbb8ef ;;
  x86_64) arch=amd64; hash=cd82c51ba450f2a495a54e3a2780c63cfe06fc2686ef453171b71759f1c30bbc ;;
  *) echo "Use a 64-bit ARM or x86 Ubuntu installation"; exit 1 ;;
esac
# Keep an existing Pi configuration. Migrate the original environment file
# as plain data rather than executing shell code with elevated privileges.
root=/opt/securitycamera
config="$root/config/camera.ini"
unit_dir=/etc/systemd/system
unit=securitycamera.service
install -d "$root/config" "$root/bin/backend"

if [[ ! -e "$config" ]]; then
  if [[ -f /etc/securitycamera.ini ]]; then
    python3 -m deploy.prepare_config /etc/securitycamera.ini /dev/null "$config" --upgrade-ini
  else
    python3 -m deploy.prepare_config camera.ini /etc/securitycamera.env "$config"
  fi
fi
python3 launch.py --check --config "$config"
port=$(python3 -c 'from launch import configuration; from pathlib import Path; print(configuration(Path("/opt/securitycamera/config/camera.ini"))["web"].getint("port"))')
install -m 644 camera.ini "$root/config/camera.example.ini"
tmp=$(mktemp -d)
trap 'rm -f "$tmp/media.tgz" "$tmp/mediamtx"; rmdir "$tmp"' EXIT
version=v1.23.0
curl -fLSs --retry 3 "https://github.com/bluenviron/mediamtx/releases/download/$version/mediamtx_${version}_linux_${arch}.tar.gz" -o "$tmp/media.tgz"
echo "$hash  $tmp/media.tgz" | sha256sum -c -
tar -C "$tmp" -xzf "$tmp/media.tgz" mediamtx
"$tmp/mediamtx" --validate-conf=deploy/mediamtx.yml

# The service account cannot edit its code, units or configuration.
id securitycamera >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin securitycamera
install -d "$root/frontend/dist"
install -d -o securitycamera -g "$(id -gn securitycamera)" -m 0750 "$root/log"
python3 -m venv "$root/venv"
"$root/venv/bin/pip" install -r backend/requirements.txt
install -m 755 "$tmp/mediamtx" "$root/bin/mediamtx"
install -m 755 launch.py "$root/bin/"
install -m 644 backend/app.py "$root/bin/backend/"
install -m 755 deploy/publish.sh "$root/bin/"
install -m 644 deploy/mediamtx.yml "$root/config/"
cp -R frontend/dist/. "$root/frontend/dist/"
chmod -R a+rX "$root/frontend/dist"
install -m 644 "deploy/$unit" "$unit_dir/"
runuser -u securitycamera -- "$root/venv/bin/python" "$root/bin/launch.py" --check --config "$config"
systemctl daemon-reload

# The previous installer placed these units in /etc/systemd/system.
# Keep their files and boot state available until the replacement is healthy.
legacy_units=()
legacy_active=()
for old in securitycamera-{publisher,web,media}.service; do
  if [[ -e "$unit_dir/$old" || -L "$unit_dir/$old" ]]; then
    legacy_units+=("$old")
    if systemctl is-active --quiet "$old"; then
      legacy_active+=("$old")
    fi
  fi
done
if (( ${#legacy_units[@]} )); then
  systemctl stop "${legacy_units[@]}"
fi

if systemctl restart "$unit"; then
  # Wait for the publisher to deliver its first video track.
  for attempt in {1..20}; do
    if curl --max-time 2 -fsS "http://127.0.0.1:$port/api/v1/status" 2>/dev/null | grep -q '"ready":true'; then
      systemctl enable "$unit"
      if (( ${#legacy_units[@]} )); then
        systemctl disable "${legacy_units[@]}"
      fi
      echo "Stream ready. See docs/index.html#remote for private HTTPS."
      exit 0
    fi
    sleep 1
  done
fi

echo "Stream did not become ready. Check journalctl -u $unit." >&2
if (( ${#legacy_active[@]} )); then
  systemctl stop "$unit"
  systemctl start "${legacy_active[@]}"
  echo "Restarted the previous camera units."
fi
exit 1

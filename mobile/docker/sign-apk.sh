#!/usr/bin/env bash
set -euo pipefail
umask 077

unsigned=$1
signing=$2
output=$3
identity="$signing/identity"

# Serialize key creation and publication so rebuilds keep one signing identity.
exec 9>"$signing/.lock"
flock 9

work=$(mktemp -d "$output/.apk.XXXXXX")
new_identity=
cleanup() {
    rm -rf -- "$work"
    if [[ -n "$new_identity" ]]; then
        rm -rf -- "$new_identity"
    fi
}
trap cleanup EXIT

if [[ ! -e "$identity" ]]; then
    new_identity=$(mktemp -d "$signing/.identity.XXXXXX")
    openssl rand -hex 32 > "$new_identity/password"
    keytool -genkeypair -noprompt -storetype PKCS12 -keyalg RSA -keysize 3072 \
        -validity 10000 -dname "CN=Security camera" -alias security-camera \
        -keystore "$new_identity/camera.p12" -storepass:file "$new_identity/password"
    mv -T -- "$new_identity" "$identity"
    new_identity=
fi

if [[ ! -s "$identity/camera.p12" || ! -s "$identity/password" ]]; then
    echo "Signing identity is incomplete. Restore the keystore and password together." >&2
    exit 1
fi

zipalign -P 16 -f 4 "$unsigned" "$work/aligned.apk"
apksigner sign --ks "$identity/camera.p12" --ks-key-alias security-camera \
    --ks-pass "file:$identity/password" --out "$work/security-camera.apk" "$work/aligned.apk"
apksigner verify "$work/security-camera.apk"
zipalign -c -P 16 4 "$work/security-camera.apk"

chmod 644 "$work/security-camera.apk"
mv -fT -- "$work/security-camera.apk" "$output/security-camera.apk"

#!/usr/bin/env bash
# Builds an unsigned iOS .ipa on a Mac (GitHub Actions). Re-sign it with
# SideStore or Sideloadly. This script does not talk to Apple.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

VARIANT="${VARIANT:-release}"
if [[ "$VARIANT" == "development" ]]; then
  CONFIGURATION="Debug"
else
  VARIANT="release"
  CONFIGURATION="Release"
fi

export EXPO_NO_TELEMETRY=1
export CI=1

echo "kusja unsigned build: ${VARIANT} (${CONFIGURATION})"

rm -rf ios
npx expo prebuild --platform ios --no-install

FORBIDDEN='keychain-access-groups|com.apple.security.application-groups|aps-environment|com.apple.developer.icloud|com.apple.developer.associated-domains|com.apple.developer.applesignin'
if grep -R -E "$FORBIDDEN" ios --include='*.entitlements' --include='*.plist'; then
  echo "Refusing to build: a free Apple ID cannot use one of the entitlements above." >&2
  exit 1
fi

TARGET="$(grep -m1 'IPHONEOS_DEPLOYMENT_TARGET' ios/kusja.xcodeproj/project.pbxproj | sed -E 's/.*= ([0-9.]+);/\1/')"
echo "Deployment target: ${TARGET}"
python3 - << PY
target = tuple(int(part) for part in "${TARGET}".split("."))
# iPhone 13 on iOS 18 must be allowed to install the app.
if target > (18, 7):
    raise SystemExit(f"Deployment target ${TARGET} is too high for iOS 18.7")
PY

cd ios
pod install
cd "$ROOT"

DERIVED="ios/build"
xcodebuild \
  -workspace ios/kusja.xcworkspace \
  -scheme kusja \
  -configuration "$CONFIGURATION" \
  -sdk iphoneos \
  -destination "generic/platform=iOS" \
  -derivedDataPath "$DERIVED" \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  CODE_SIGN_IDENTITY="" \
  EXPANDED_CODE_SIGN_IDENTITY="" \
  DEVELOPMENT_TEAM="" \
  build

APP="$(find "$DERIVED/Build/Products" -type d -name 'kusja.app' -path "*${CONFIGURATION}-iphoneos*" -print -quit)"
if [[ -z "$APP" ]]; then
  echo "kusja.app was not produced." >&2
  exit 1
fi

STAGE="$(mktemp -d)"
mkdir -p "$STAGE/Payload"
cp -R "$APP" "$STAGE/Payload/"
mkdir -p dist
IPA="dist/kusja-unsigned-${VARIANT}.ipa"
(cd "$STAGE" && zip -qry "$ROOT/$IPA" Payload)
rm -rf "$STAGE"

cat > "dist/kusja-unsigned-${VARIANT}.txt" << EOF
kusja unsigned ${VARIANT} build
bundle id: app.kusja
display name: kusja
deployment target: ${TARGET}
configuration: ${CONFIGURATION}
This .ipa is not signed. Re-sign it with SideStore or Sideloadly.
Do not expect it to install directly from this file.
EOF

echo "Wrote $IPA"
ls -lh "$IPA"

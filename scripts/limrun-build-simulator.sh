#!/usr/bin/env bash
set -euo pipefail

if ! command -v lim >/dev/null 2>&1; then
  echo "Limrun CLI not found. Install it with: npm install --global lim" >&2
  exit 127
fi

if [[ -z "${LIM_API_KEY:-}" ]]; then
  echo "Set LIM_API_KEY in Replit Secrets before starting a Limrun build." >&2
  exit 2
fi

# A simulator build does not need a developer team or local signing identity.
# Keep any personal Local.xcconfig out of the cloud build, then restore it.
local_config="Config/Local.xcconfig"
backup="$(mktemp)"
had_local_config=false

if [[ -f "$local_config" ]]; then
  cp "$local_config" "$backup"
  had_local_config=true
fi

restore_local_config() {
  if [[ "$had_local_config" == true ]]; then
    cp "$backup" "$local_config"
  else
    rm -f "$local_config"
  fi
  rm -f "$backup"
}
trap restore_local_config EXIT

cat > "$local_config" <<'CONFIG'
DEVELOPMENT_TEAM =
APP_BUNDLE_ID = com.codenamejo.limrun
CONFIG

# Use Xcode 27 so the iOS 27 SDK APIs in LocalModel.swift compile. Limrun
# generates the ignored .xcodeproj from project.yml on the remote Mac before building,
# and applies ad-hoc signing (CODE_SIGN_IDENTITY=-) so simulator Keychain entitlements work.
lim xcode use xcode@27
lim xcode build . \
  --scheme CodenameJo \
  --configuration Debug \
  --ios \
  --hot-reload \
  --ignore '(^|/)\.env($|/)' \
  --ignore '(^|/)\.env\.local($|/)' \
  --ignore '(^|/)tools/limrun-preview($|/)'

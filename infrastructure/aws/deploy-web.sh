#!/usr/bin/env bash
# Deploys web app code to Amplify, including uncommitted edits to tracked files. Usage: infrastructure/aws/deploy-web.sh zerify-app|zerify-landing
set -euo pipefail
export PYTHONUTF8=1 PYTHONIOENCODING=utf-8 MSYS_NO_PATHCONV=1 AWS_PAGER="" CI=true AWS_AMPLIFY_TELEMETRY=0
command -v aws >/dev/null || PATH="$PATH:$(cygpath "$LOCALAPPDATA")/Programs/Amazon/AWSCLIV2"
export AWS_REGION=${AWS_REGION:-ap-southeast-2}
cd "$(git rev-parse --show-toplevel)"
case ${1:-} in
  zerify-app) dir=apps/frontend ;;
  zerify-landing) dir=apps/landing-page ;;
  *) echo "Usage: $0 zerify-app|zerify-landing" >&2; exit 2 ;;
esac
mapfile -t manifests < <(git ls-files 'package.json' '*/package.json')
ref=$(git stash create) # snapshot commit; does not change the working tree
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT
git -c core.autocrlf=false archive "${ref:-HEAD}" package-lock.json tsconfig.json turbo.json .nvmrc packages "$dir" "${manifests[@]}" | tar -xf - -C "$stage"
cp "$dir/amplify.jsonc" "$stage/$dir/"
cp .amplifyignore "$stage/"
du -sh "$stage" | cut -f1
cd "$stage"
for attempt in 1 2 3; do
  if aws amplifygen3 deploy --app "$1" --env production --filter "$dir" --logs --cli-read-timeout 600 --cli-connect-timeout 600 2>&1 | tee deploy.log; then
    # The CLI can exit 0 after a failed upload, so check for a real address too.
    url=$(aws amplifygen3 env list --app "$1" --output json | tr -d '\r' | grep -A40 '"EnvironmentName": "production"' | sed -n 's/.*"Url": "\([^"]*\)".*/\1/p' | head -1)
    if [ -n "$url" ] && ! grep -qiE 'did not complete|could not reach' deploy.log; then echo "URL=https://${url#https://}"; exit 0; fi
  fi
  grep -qiE 'did not complete|could not reach' deploy.log || break
  echo "Upload failed (attempt $attempt)" >&2; sleep 5
done
exit 1

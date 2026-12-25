#!/usr/bin/env bash
# Deploys the committed HEAD of the API. Usage: infrastructure/aws/deploy-backend.sh
# First create the stack from backend.yaml and store the settings with add-key.ps1 and set-database.ps1.
set -euo pipefail
export PYTHONUTF8=1 PYTHONIOENCODING=utf-8 MSYS_NO_PATHCONV=1 AWS_PAGER=""
command -v aws >/dev/null || PATH="$PATH:$(cygpath "$LOCALAPPDATA")/Programs/Amazon/AWSCLIV2"
export AWS_REGION=${AWS_REGION:-ap-southeast-2}
cd "$(git rev-parse --show-toplevel)"
output() {
  aws cloudformation describe-stacks --stack-name zerify-api \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text | tr -d '\r'
}
bucket=$(output ReleaseBucket) instance=$(output InstanceId)
release=$(date -u +%Y%m%d%H%M%S)-$(git rev-parse --short HEAD)
key=releases/$release.tar.gz

mapfile -t manifests < <(git ls-files 'package.json' '*/package.json')
git -c core.autocrlf=false archive --format=tar.gz HEAD \
  package-lock.json tsconfig.json apps/backend packages "${manifests[@]}" |
  aws s3 cp - "s3://$bucket/$key" --only-show-errors
# The installer is uploaded from disk, not from the release archive.
tr -d '\r' < infrastructure/aws/install-release.sh | aws s3 cp - "s3://$bucket/$key.sh" --only-show-errors

command=$(aws ssm send-command --instance-ids "$instance" --document-name AWS-RunShellScript \
  --comment "Deploy $release" --timeout-seconds 600 --query Command.CommandId --output text \
  --parameters "{\"executionTimeout\":[\"1800\"],\"commands\":[\"set -e\",\"d=\$(mktemp -d)\",\"aws s3 cp s3://$bucket/$key \$d/r.tgz --only-show-errors\",\"aws s3 cp s3://$bucket/$key.sh \$d/install.sh --only-show-errors\",\"mkdir \$d/src\",\"tar -xzf \$d/r.tgz -C \$d/src\",\"bash \$d/install.sh \$d/src $release\",\"rm -rf \$d\"]}" | tr -d '\r')
echo "Deploying $release (command $command)"
while :; do
  status=$(aws ssm get-command-invocation --command-id "$command" --instance-id "$instance" \
    --query Status --output text 2>/dev/null | tr -d '\r' || true)
  case $status in Success|Failed|Cancelled|TimedOut) break ;; esac
  sleep 10
done
aws ssm get-command-invocation --command-id "$command" --instance-id "$instance" \
  --query '[StandardOutputContent,StandardErrorContent]' --output text | tail -n 60
[ "$status" = Success ] && echo "API: $(output ApiUrl)/api/v1/health"

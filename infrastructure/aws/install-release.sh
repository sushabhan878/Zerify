#!/usr/bin/env bash
# Runs as root on the API instance: install-release.sh <bundle directory> <release id>
# Never runs database migrations.
set -euo pipefail
source_dir=$1 release=$2
node_version=v24.15.0
root=/opt/zerify
target=$root/releases/$release

mkdir -p "$root/releases"
exec 9>"$root/install.lock"
flock -n 9 || { echo "Another release is being installed; try again when it finishes." >&2; exit 1; }

if ! swapon --show | grep -q /swapfile; then
  dd if=/dev/zero of=/swapfile bs=1M count=4096 status=none
  chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  grep -q /swapfile /etc/fstab || echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi
command -v jq >/dev/null || dnf install -y -q jq
if [ "$(/usr/local/bin/node -v 2>/dev/null || true)" != "$node_version" ]; then
  tmp=$(mktemp -d) name=node-$node_version-linux-x64.tar.xz
  curl -fsSL -o "$tmp/$name" "https://nodejs.org/dist/$node_version/$name"
  curl -fsSL "https://nodejs.org/dist/$node_version/SHASUMS256.txt" | grep " $name\$" > "$tmp/sums"
  (cd "$tmp" && sha256sum -c sums)
  tar -xJf "$tmp/$name" -C /usr/local --strip-components=1
fi
export PATH=/usr/local/bin:$PATH
id zerify >/dev/null 2>&1 || useradd --system --create-home --shell /sbin/nologin zerify

rm -rf "$target"
cp -a "$source_dir" "$target"
chown -R zerify:zerify "$target"
runuser -u zerify -- env HOME=/home/zerify PATH="$PATH" NODE_OPTIONS=--max-old-space-size=1536 bash -c "
  cd '$target' &&
  npm ci --include=dev --workspace=@zerify/backend --no-audit --no-fund &&
  npm run build --workspace=@zerify/backend"

cat > "$root/start.sh" <<'START'
#!/usr/bin/env bash
# Loads /zerify/production/* from SSM Parameter Store, then starts the API.
set -euo pipefail
token=$(curl -fsS -X PUT http://169.254.169.254/latest/api/token -H 'X-aws-ec2-metadata-token-ttl-seconds: 60')
region=$(curl -fsS -H "X-aws-ec2-metadata-token: $token" http://169.254.169.254/latest/meta-data/placement/region)
settings=$(aws ssm get-parameters-by-path --region "$region" --path /zerify/production --with-decryption --output json |
  jq -r '.Parameters[] | "export \(.Name | split("/") | last)=\(.Value | @sh)"')
eval "$settings"
export NODE_ENV=production PORT=4000 TRUST_PROXY_HOPS=1
cd /opt/zerify/current/apps/backend
exec /usr/local/bin/node dist/main.js
START
chmod 755 "$root/start.sh"
cat > /etc/systemd/system/zerify-api.service <<'UNIT'
[Unit]
Description=Zerify API
After=network-online.target
Wants=network-online.target
[Service]
User=zerify
ExecStart=/opt/zerify/start.sh
Restart=always
RestartSec=5
[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable -q zerify-api

healthy() {
  for _ in $(seq 30); do
    curl -fsS http://127.0.0.1:4000/api/v1/health && return 0
    sleep 2
  done
  return 1
}
activate() {
  ln -sfn "$1" "$root/current" && systemctl restart zerify-api && healthy
}
# "verified" is the last release that passed its health check; "current" may be one that was interrupted.
previous=$(readlink "$root/verified" || readlink "$root/current" || true)
if ! activate "$target"; then
  journalctl -u zerify-api -n 40 --no-pager || true
  if [ -z "$previous" ] || [ ! -d "$previous" ]; then
    echo "Release $release failed and there is no earlier release to go back to. The API is down." >&2
  elif activate "$previous"; then
    echo "Release $release failed; went back to $previous, which is healthy" >&2
  else
    echo "Release $release failed and $previous did not recover. The API is down." >&2
  fi
  exit 1
fi
ln -sfn "$target" "$root/verified"
echo "Release $release is live"
# Keep the three newest releases.
ls -1dt "$root"/releases/* | tail -n +4 | xargs -r rm -rf

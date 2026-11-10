#!/bin/bash
set -euo pipefail

log() { printf '%s %s\n' "$(date +%H:%M:%S)" "$*"; }

if [[ "$(id -u)" -ne 0 ]]; then
  echo "run as root" >&2
  exit 1
fi

systemctl is-active --quiet magpie-native.service
systemctl is-active --quiet caddy.service

if command -v docker >/dev/null 2>&1; then
  docker rm -f magpie >/dev/null 2>&1 || true
  docker volume rm magpie_magpie-config >/dev/null 2>&1 || true
  docker rmi ghcr.io/yetone/magpie:latest >/dev/null 2>&1 || true
  docker ps -a || true
fi

systemctl stop docker.socket docker.service containerd.service 2>/dev/null || true
systemctl disable docker.socket docker.service containerd.service 2>/dev/null || true

export DEBIAN_FRONTEND=noninteractive
apt-get remove --purge -y \
  docker-ce \
  docker-ce-cli \
  docker-ce-rootless-extras \
  docker-buildx-plugin \
  docker-compose-plugin \
  docker-model-plugin \
  containerd.io \
  || dpkg --purge \
    docker-ce docker-ce-cli docker-ce-rootless-extras \
    docker-buildx-plugin docker-compose-plugin docker-model-plugin \
    containerd.io || true

rm -rf /var/lib/docker /var/lib/containerd /etc/docker /var/lib/docker-engine
rm -f /etc/apt/sources.list.d/docker.list /etc/apt/keyrings/docker.asc /etc/apt/keyrings/docker.gpg
rm -rf /home/admin/magpie

if getent group docker >/dev/null; then
  groupdel docker 2>/dev/null || true
fi

# leftover docker iptables chains are harmless after dockerd is gone; drop empty custom tables if present
iptables -F DOCKER 2>/dev/null || true
iptables -F DOCKER-FORWARD 2>/dev/null || true
iptables -F DOCKER-USER 2>/dev/null || true

echo "=== after ==="
systemctl is-active magpie-native.service
systemctl is-active caddy.service
systemctl is-active docker.service 2>/dev/null || echo "docker inactive/missing"
command -v docker >/dev/null && echo "docker binary still present: $(command -v docker)" || echo "docker binary gone"
dpkg -l | grep -Ei 'docker|containerd' || echo "no docker/containerd packages"
ss -tlnp | grep -E '3425|3430|443' || true
free -h
df -h /
log "docker removed"

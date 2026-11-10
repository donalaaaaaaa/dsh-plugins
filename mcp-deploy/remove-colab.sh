#!/bin/bash
set -euo pipefail
as_magpie() {
  sudo -u magpie-native env HOME=/srv/magpie-native/home \
    XDG_CONFIG_HOME=/srv/magpie-native/config \
    /srv/magpie-native/bin/magpie "$@"
}

as_magpie library mcp rm colab >/tmp/colab-rm.out 2>&1 || true
rm -rf /srv/magpie-native/mcp/colab
rm -f /home/admin/mcp-secrets/COLAB.md \
      /home/admin/mcp-secrets/colab-token.json \
      /home/admin/mcp-secrets/colab.env \
      /home/admin/mcp-secrets/colab.env.example
rm -rf /srv/magpie-native/home/.config/colab-cli \
       /srv/magpie-native/home/.colab-cli-oauth-config.json
/usr/local/sbin/mcp-apply-secrets
sleep 2
systemctl is-active --quiet magpie-native.service
as_magpie library
echo "=== status ==="
/usr/local/sbin/mcp-apply-secrets --status

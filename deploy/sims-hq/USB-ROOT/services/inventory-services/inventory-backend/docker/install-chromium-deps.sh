#!/usr/bin/env bash
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

apt-get update
apt-get install -y --no-install-recommends \
  chromium \
  ca-certificates xdg-utils dos2unix \
  fonts-liberation fonts-noto fonts-noto-cjk fonts-noto-color-emoji \
  libnss3 libnspr4 libxss1 libasound2 libatk1.0-0 libatk-bridge2.0-0 \
  libx11-6 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 libxext6 \
  libxshmfence1 libgbm1 libxkbcommon0 libgtk-3-0 libpango-1.0-0 \
  libpangocairo-1.0-0 libcups2 libdrm2 libxcb1 libxi6 libxtst6
apt-get clean
rm -rf /var/lib/apt/lists/*
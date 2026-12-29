#!/usr/bin/env bash
# Linux / Mac: oyunu kendi bilgisayarında açar (Windows'ta BASLAT.bat)
cd "$(dirname "$0")" || exit 1
command -v node >/dev/null || { echo "Node.js bulunamadı. https://nodejs.org adresinden kur."; exit 1; }
[ "$(node -p 'process.versions.node.split(".")[0]')" -ge 20 ] || { echo "Node.js sürümü eski. 20 ya da üstünü kur."; exit 1; }
for p in ws three esbuild @fontsource-variable/commissioner; do
  if [ ! -f "node_modules/$p/package.json" ]; then echo "İlk kurulum yapılıyor..."; npm install || exit 1; break; fi
done
export DEPO_TARAYICI=1
node scripts/build.mjs --if-needed && exec node server/index.js

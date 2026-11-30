#!/bin/sh
# Rebuild the personal fork's AppImage and install it for ~/.local/bin/t3code-fork.
set -e
cd "$(dirname "$0")"
export PATH="$HOME/.local/share/pnpm12/node_modules/.bin:$HOME/.local/share/vite-plus/bin:$PATH"
export T3CODE_GLIBC_BUILD_CEILING="$(ldd --version | head -1 | grep -oE '[0-9]+\.[0-9]+$')"
export T3CODE_SKIP_DEB=1
vp i
vp run dist:desktop:linux
version="$(node -p 'require("./apps/desktop/package.json").version')"
# Rename into place so a running copy keeps its old file.
cp "release/T3-Code-${version}-x86_64.AppImage" "$HOME/Applications/.t3code-fork.AppImage.new"
mv -f "$HOME/Applications/.t3code-fork.AppImage.new" "$HOME/Applications/t3code-fork.AppImage"
echo "Installed T3 Code fork ${version}. Restart it to pick up the new build."

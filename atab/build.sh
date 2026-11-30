#!/bin/sh
# Builds the ATAB T3 Code AppImage into release/.
#
#   sh atab/build.sh              build only
#   sh atab/build.sh --install    build, then install it for yourself as atab-t3code
#
# Needs Node 26 and pnpm 12 on PATH (or in ~/.local/share/pnpm12), Rust, and ImageMagick.
set -eu
cd "$(dirname "$0")/.."
export PATH="$HOME/.local/share/pnpm12/node_modules/.bin:$HOME/.local/share/vite-plus/bin:$PATH"
# The terminal module is compiled against this machine's glibc. Machines with an
# older glibc fall back to node-pty's bundled prebuild, which needs only glibc 2.28.
T3CODE_GLIBC_BUILD_CEILING="$(ldd --version | head -1 | grep -oE '[0-9]+\.[0-9]+$')"
export T3CODE_GLIBC_BUILD_CEILING
export T3CODE_SKIP_DEB=1
vp i
vp run dist:desktop:linux
version="$(node -p 'require("./apps/desktop/package.json").version')"
build="release/T3-Code-${version}-x86_64.AppImage"
echo "Built $build"

if [ "${1:-}" = "--install" ]; then
  mkdir -p "$HOME/Applications"
  # Rename into place, so a copy that is running keeps its old file.
  cp "$build" "$HOME/Applications/.atab-t3code.AppImage.new"
  mv -f "$HOME/Applications/.atab-t3code.AppImage.new" "$HOME/Applications/atab-t3code.AppImage"
  echo "Installed. Restart ATAB T3 Code to pick up the new build."
fi

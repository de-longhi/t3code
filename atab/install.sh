#!/bin/sh
# Installs (or updates) ATAB T3 Code: Atab's build of T3 Code with the grouped
# sidebar, group context, Codex-style annotations and wallpapers.
#
#   gh repo clone Atab-Group/ATAB-T3Code -- --depth 1 && sh ATAB-T3Code/atab/install.sh
#
# Needs: Linux x86_64, the GitHub CLI signed in with access to Atab-Group.
set -eu

REPO="Atab-Group/ATAB-T3Code"
APPS="$HOME/Applications"
APP="$APPS/atab-t3code.AppImage"
BIN="$HOME/.local/bin/atab-t3code"
ICON="$HOME/.local/share/icons/hicolor/512x512/apps/atab-t3code.png"
DESKTOP="$HOME/.local/share/applications/atab-t3code.desktop"
TAG="${1:-}"

[ "$(uname -s)-$(uname -m)" = "Linux-x86_64" ] || { echo "Only Linux x86_64 builds are published." >&2; exit 1; }
command -v gh >/dev/null || { echo "Install the GitHub CLI (gh) and run 'gh auth login' first." >&2; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

echo "Downloading ${TAG:-the latest} release from $REPO..."
# shellcheck disable=SC2086
gh release download $TAG --repo "$REPO" --pattern '*.AppImage' --dir "$work"
build="$(find "$work" -name '*.AppImage' | head -1)"
[ -n "$build" ] || { echo "The release has no AppImage." >&2; exit 1; }

mkdir -p "$APPS" "$(dirname "$BIN")" "$(dirname "$ICON")" "$(dirname "$DESKTOP")"
chmod +x "$build"
# Rename into place, so a copy that is running keeps its old file.
cp "$build" "$APPS/.atab-t3code.AppImage.new"
mv -f "$APPS/.atab-t3code.AppImage.new" "$APP"

gh api "repos/$REPO/contents/assets/prod/t3-black-web-icon-512x512.png" \
  -H 'Accept: application/vnd.github.raw' >"$ICON" 2>/dev/null || true

cat >"$BIN" <<'LAUNCHER'
#!/bin/sh
# ATAB T3 Code. Uses the same data as stock T3 Code (~/.t3), so only one of them can run.
APP="$HOME/Applications/atab-t3code.AppImage"
SETTINGS="${T3CODE_HOME:-$HOME/.t3}/userdata/client-settings.json"
MARKER="${T3CODE_HOME:-$HOME/.t3}/userdata/.atab-sidebar-seeded"

if pgrep -f '/opt/t3code|/usr/bin/t3code|/T3-Code-[^/]*\.AppImage' >/dev/null 2>&1; then
  msg="Quit the stock T3 Code first; both can't use the same data at once."
  notify-send "ATAB T3 Code" "$msg" 2>/dev/null || true
  echo "$msg" >&2
  exit 1
fi

# First run only: turn on the grouped sidebar with Atab's starting groups.
if [ ! -e "$MARKER" ] && [ -f "$SETTINGS" ] && command -v python3 >/dev/null; then
  python3 -I - "$SETTINGS" <<'PY' && touch "$MARKER"
import json, os, sys
path = sys.argv[1]
with open(path) as f:
    settings = json.load(f)
settings["boringSidebarEnabled"] = True
settings.setdefault("sidebarProjectSections", [
    {"name": "Arbor", "patterns": ["*arbor*"]},
    {"name": "Yourmart", "patterns": ["*yourmart*", "*ym*"]},
    {"name": "MP", "patterns": ["mp*"]},
    {"name": "Products", "patterns": ["Product-*", "*goalpha*", "*snap-a-slip*"]},
    {"name": "Internal", "patterns": ["atab-*"]},
])
with open(path + ".tmp", "w") as f:
    json.dump(settings, f, indent=2)
os.replace(path + ".tmp", path)
PY
fi

exec "$APP" "$@"
LAUNCHER
chmod +x "$BIN"

cat >"$DESKTOP" <<DESK
[Desktop Entry]
Type=Application
Name=ATAB T3 Code
Comment=Atab's build of T3 Code
Exec=$BIN %U
Icon=$ICON
Terminal=false
Categories=Development;
StartupWMClass=T3 Code (Beta)
DESK
update-desktop-database "$(dirname "$DESKTOP")" 2>/dev/null || true

# One backup of the existing T3 data before this build first opens it.
data="$HOME/.t3/userdata"
backup="$HOME/.t3/backups/pre-atab-t3code"
if [ -f "$data/statev2.sqlite" ] && [ ! -e "$backup" ] && command -v python3 >/dev/null; then
  mkdir -p "$backup"
  python3 -I - "$data" "$backup" <<'PY'
import shutil, sqlite3, sys
from pathlib import Path
src, dst = Path(sys.argv[1]), Path(sys.argv[2])
for db in src.glob("*.sqlite"):
    with sqlite3.connect(f"file:{db}?mode=ro", uri=True) as a, sqlite3.connect(dst / db.name) as b:
        a.backup(b)
for js in src.glob("*.json"):
    shutil.copy2(js, dst / js.name)
PY
  echo "Backed up your T3 data to $backup"
fi

echo "Installed ATAB T3 Code. Open it from your app launcher, or run: atab-t3code"

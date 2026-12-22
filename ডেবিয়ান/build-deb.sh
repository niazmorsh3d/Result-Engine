#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(dirname "$SCRIPT_DIR")"
BUILD_ROOT="/tmp/deb-build"
STAGE_DIR="$BUILD_ROOT/pkg-root"

echo "1) Building web bundle..."
env -C "$ROOT_DIR" npm run build

echo "2) Syncing www assets..."
rm -rf "$SCRIPT_DIR/www"
cp -r "$ROOT_DIR/dist" "$SCRIPT_DIR/www"

echo "3) Assembling lightweight Debian package tree..."
rm -rf "$STAGE_DIR"
mkdir -p "$STAGE_DIR/DEBIAN"
mkdir -p "$STAGE_DIR/opt/result-engine"
mkdir -p "$STAGE_DIR/usr/bin"
mkdir -p "$STAGE_DIR/usr/share/applications"
mkdir -p "$STAGE_DIR/usr/share/pixmaps"
for sz in 16 24 32 48 64 128 192 256 512; do
  mkdir -p "$STAGE_DIR/usr/share/icons/hicolor/${sz}x${sz}/apps"
done

# Compile native amd64 ELF launcher binary
gcc -O2 -s "$SCRIPT_DIR/launcher.c" -o "$STAGE_DIR/usr/bin/result-engine"
chmod 0755 "$STAGE_DIR/usr/bin/result-engine"

# Install offline web assets and GTK/WebKit2 runner
cp "$SCRIPT_DIR/app_runner.py" "$STAGE_DIR/opt/result-engine/app_runner.py"
chmod 0755 "$STAGE_DIR/opt/result-engine/app_runner.py"
cp "$ROOT_DIR/public/pwa-512x512.png" "$STAGE_DIR/opt/result-engine/icon.png"
cp -r "$SCRIPT_DIR/www" "$STAGE_DIR/opt/result-engine/www"

# Install crisp multi-size app icons for Debian installers, panels, docks, and menus
for sz in 16 24 32 48 64 256; do
  convert "$ROOT_DIR/public/pwa-512x512.png" -resize "${sz}x${sz}" "$STAGE_DIR/usr/share/icons/hicolor/${sz}x${sz}/apps/result-engine.png"
done
cp "$ROOT_DIR/public/icon.png" "$STAGE_DIR/usr/share/icons/hicolor/128x128/apps/result-engine.png"
cp "$ROOT_DIR/public/icon.png" "$STAGE_DIR/usr/share/pixmaps/result-engine.png"
cp "$ROOT_DIR/public/pwa-192x192.png" "$STAGE_DIR/usr/share/icons/hicolor/192x192/apps/result-engine.png"
cp "$ROOT_DIR/public/pwa-512x512.png" "$STAGE_DIR/usr/share/icons/hicolor/512x512/apps/result-engine.png"

cat > "$STAGE_DIR/usr/share/applications/result-engine.desktop" << 'EOF'
[Desktop Entry]
Name=Result Engine
Name[bn]=Result Engine
GenericName=School Result & Progress Report Engine
GenericName[bn]=স্কুল রেজাল্ট ও প্রগতিপত্র ইঞ্জিন
Comment=Offline School Result & Progress Report Engine (Class 6-10)
Comment[bn]=৬ষ্ঠ থেকে ১০ম শ্রেণির অফলাইন স্কুল রেজাল্ট ও প্রগতিপত্র ইঞ্জিন
Exec=/usr/bin/result-engine %U
Icon=result-engine
Terminal=false
Type=Application
Categories=Education;Office;
StartupNotify=true
StartupWMClass=result-engine
X-GNOME-UsesNotifications=true
EOF
chmod 0644 "$STAGE_DIR/usr/share/applications/result-engine.desktop"

mkdir -p "$STAGE_DIR/usr/share/doc/result-engine"
cat > "$STAGE_DIR/usr/share/doc/result-engine/copyright" << 'EOF'
Format: https://www.debian.org/doc/packaging-manuals/copyright-format/1.0/
Upstream-Name: Result Engine
Upstream-Contact: Niaz Morshed <niaz.morshed@resultengine.local>

Files: *
Copyright: 2026 Niaz Morshed
License: GPL-3+

License: GPL-3+
 This program is free software: you can redistribute it and/or modify
 it under the terms of the GNU General Public License as published by
 the Free Software Foundation, either version 3 of the License, or
 (at your option) any later version.
 .
 On Debian systems, the full text of the GNU General Public License
 version 3 can be found in `/usr/share/common-licenses/GPL-3`.
EOF
chmod 0644 "$STAGE_DIR/usr/share/doc/result-engine/copyright"

INSTALLED_SIZE=$(du -sk "$STAGE_DIR" | awk '{print $1}')

cat > "$STAGE_DIR/DEBIAN/control" << EOF
Package: result-engine
Version: 2026.12.21
Section: education
Priority: optional
Architecture: amd64
Maintainer: Niaz Morshed <niaz.morshed@resultengine.local>
Installed-Size: $INSTALLED_SIZE
Depends: libc6, python3
Recommends: python3-gi, gir1.2-webkit2-4.1 | gir1.2-webkit2-4.0
Description: Offline-first School Result & Progress Report Engine (GPL-3.0)
 Complete offline-first school result tabulation sheet and A4 progress report
 generator for Classes 6 to 10 with Nikosh font, custom pass/fail rules,
 light/dark themes, and Excel/Word/PDF export. Licensed under GNU GPL v3.0.
EOF

cat > "$STAGE_DIR/DEBIAN/postinst" << 'EOF'
#!/bin/sh
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
if command -v gtk-update-icon-cache >/dev/null 2>&1; then
  gtk-update-icon-cache -q -t -f /usr/share/icons/hicolor || true
fi
exit 0
EOF
chmod 0755 "$STAGE_DIR/DEBIAN/postinst"

cat > "$STAGE_DIR/DEBIAN/postrm" << 'EOF'
#!/bin/sh
set -e
if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database -q /usr/share/applications || true
fi
exit 0
EOF
chmod 0755 "$STAGE_DIR/DEBIAN/postrm"

echo "4) Building compact debug.deb..."
dpkg-deb --root-owner-group --build "$STAGE_DIR" "$SCRIPT_DIR/debug.deb"
echo "Done: $SCRIPT_DIR/debug.deb"
ls -lh "$SCRIPT_DIR/debug.deb"

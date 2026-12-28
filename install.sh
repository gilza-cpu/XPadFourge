#!/usr/bin/env bash
# XPadFourge installer: dependencies -> build -> local AppImage install.
#
# Usage:
#   ./install.sh                 install deps, build AppImage, install to ~/.local
#   ./install.sh --no-build      only install system dependencies
#   ./install.sh --skip-deps     build/install using installed dependencies
#   ./install.sh --no-install    build, but do not install the AppImage locally
#   ./install.sh --no-xboxctl    skip xboxctl installation
#   ./install.sh --with-driver   also install the bundled xone driver (DKMS)
#   ./install.sh --with-xmorpheo build and install xmorpheo (HID-BPF)
#
# Run as a regular user (the script uses sudo for system packages).

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

SKIP_DEPS=0
NO_BUILD=0
NO_INSTALL=0
WITH_XBOXCTL=1
WITH_DRIVER=0
WITH_XMORPHEO=0
INSTALL_DIR="${XDG_BIN_HOME:-$HOME/.local/bin}"

for arg in "$@"; do
  case "$arg" in
    -y|--yes) ;;
    --skip-deps) SKIP_DEPS=1 ;;
    --no-build) NO_BUILD=1 ;;
    --no-install) NO_INSTALL=1 ;;
    --no-xboxctl) WITH_XBOXCTL=0 ;;
    --with-driver) WITH_DRIVER=1 ;;
    --with-xmorpheo) WITH_XMORPHEO=1 ;;
    -h|--help)
      sed -n '2,20p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

say() { printf '\033[1;32m==>\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33mWARN:\033[0m %s\n' "$*" >&2; }

run_root() {
  if [ "$(id -u)" -eq 0 ]; then
    "$@"
  else
    sudo "$@"
  fi
}

if [ -r /etc/os-release ]; then
  # shellcheck disable=SC1091
  . /etc/os-release
fi

# ---------------------------------------------------------------------------
# 1. System packages
# ---------------------------------------------------------------------------
detect_pkg_manager() {
  if command -v pacman >/dev/null 2>&1; then echo pacman
  elif command -v apt-get >/dev/null 2>&1; then echo apt
  elif command -v dnf >/dev/null 2>&1; then echo dnf
  else echo unknown
  fi
}

install_system_deps() {
  local pm
  pm="$(detect_pkg_manager)"
  say "Пакетный менеджер: $pm (${PRETTY_NAME:-Linux})"

  case "$pm" in
    pacman)
      local pkgs=(
        base-devel curl wget git file nodejs npm pnpm rust
        webkit2gtk-4.1 gtk3 libsoup3 librsvg openssl
        libayatana-appindicator patchelf xdo
        dkms libarchive
      )
      if [ ! -d "/lib/modules/$(uname -r)/build" ]; then
        pkgs+=(linux-headers)
      fi
      if [ "$WITH_XMORPHEO" -eq 1 ]; then
        pkgs+=(clang bpftool libelf zlib)
      fi
      run_root pacman -S --needed --noconfirm "${pkgs[@]}"
      ;;
    apt)
      run_root apt-get update
      run_root apt-get install -y \
        build-essential curl wget git file pkg-config \
        libwebkit2gtk-4.1-dev libgtk-3-dev libsoup-3.0-dev \
        librsvg2-dev libayatana-appindicator3-dev libxdo-dev \
        libssl-dev patchelf dkms libarchive-tools
      if [ ! -d "/lib/modules/$(uname -r)/build" ]; then
        run_root apt-get install -y "linux-headers-$(uname -r)" || \
          warn "linux-headers-$(uname -r) не найден — установите headers для вашего ядра вручную"
      fi
      if [ "$WITH_XMORPHEO" -eq 1 ]; then
        run_root apt-get install -y clang bpftool libelf-dev zlib1g-dev
      fi
      # Node 20+ (Ubuntu 22.04/24.04 repos may have an older Node)
      local node_major=0
      if command -v node >/dev/null 2>&1; then
        node_major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)"
      fi
      if [ "$node_major" -lt 20 ]; then
        say "Устанавливаю Node.js 22 из NodeSource"
        curl -fsSL https://deb.nodesource.com/setup_22.x | run_root bash -
        run_root apt-get install -y nodejs
      fi
      ;;
    dnf)
      local pkgs=(
        gcc gcc-c++ make curl wget file git pkgconf-pkg-config
        webkit2gtk4.1-devel gtk3-devel libsoup3-devel
        librsvg2-devel openssl-devel libappindicator-gtk3-devel
        libxdo-devel patchelf nodejs npm dkms bsdtar
      )
      if [ ! -d "/lib/modules/$(uname -r)/build" ]; then
        pkgs+=(kernel-devel)
      fi
      if [ "$WITH_XMORPHEO" -eq 1 ]; then
        pkgs+=(clang bpftool elfutils-libelf-devel zlib-devel)
      fi
      run_root dnf install -y "${pkgs[@]}"
      ;;
    *)
      warn "Неизвестный дистрибутив. Установите вручную: Rust, Node.js 20+, pnpm и библиотеки Tauri 2 (webkit2gtk-4.1, gtk3, libsoup3, librsvg, openssl, libayatana-appindicator, libxdo, patchelf)."
      ;;
  esac

  # Rust (rustup) — no root needed
  if ! command -v cargo >/dev/null 2>&1; then
    say "Устанавливаю Rust через rustup"
    curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal
    # shellcheck disable=SC1091
    [ -f "$HOME/.cargo/env" ] && . "$HOME/.cargo/env"
  fi

  if ! command -v node >/dev/null 2>&1; then
    warn "Node.js не найден. Установите Node.js 20+ вручную."
  fi

  if ! command -v pnpm >/dev/null 2>&1; then
    if command -v npm >/dev/null 2>&1; then
      say "Устанавливаю pnpm"
      run_root npm install -g pnpm@10
    else
      warn "pnpm не найден, а npm отсутствует. Установите Node.js 20+ и pnpm вручную."
    fi
  fi
}

if [ "$SKIP_DEPS" -eq 0 ]; then
  install_system_deps
fi

if ! command -v pnpm >/dev/null 2>&1; then
  echo "Ошибка: pnpm не найден. Установите Node.js 20+ и pnpm." >&2
  exit 1
fi
if ! command -v cargo >/dev/null 2>&1; then
  echo "Ошибка: cargo не найден. Установите Rust (https://rustup.rs)." >&2
  exit 1
fi

# ---------------------------------------------------------------------------
# 2. xboxctl (firmware updates) and udev rules
# ---------------------------------------------------------------------------
install_xboxctl() {
  if command -v xboxctl >/dev/null 2>&1; then
    say "xboxctl уже установлен: $(xboxctl --version 2>/dev/null || echo unknown)"
  else
    say "Устанавливаю xboxctl"
    local tmp
    tmp="$(mktemp -d)"
    if curl -fsSL https://raw.githubusercontent.com/bb441db/xboxctl/main/install.sh -o "$tmp/install.sh"; then
      if run_root env XBOXCTL_INSTALL_DIR=/usr/local/bin sh "$tmp/install.sh"; then
        say "xboxctl установлен"
      else
        warn "Не удалось установить xboxctl — прошивка в приложении будет недоступна"
      fi
    else
      warn "Не удалось скачать установщик xboxctl"
    fi
    rm -rf "$tmp"
  fi

  say "Устанавливаю udev-правило xboxctl"
  cat > /tmp/xpadfourge-xboxctl.rules <<'EOF'
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{bDeviceClass}=="ff", ATTR{bDeviceSubClass}=="47", ATTR{bDeviceProtocol}=="d0", TAG+="uaccess"
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="045e", ATTR{idProduct}=="0b1d", TAG+="uaccess"
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="045e", ATTR{idProduct}=="0b45", TAG+="uaccess"
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="045e", ATTR{idProduct}=="0b46", TAG+="uaccess"
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="045e", ATTR{idProduct}=="0b4c", TAG+="uaccess"
SUBSYSTEM=="usb", ENV{DEVTYPE}=="usb_device", ATTR{idVendor}=="045e", ATTR{idProduct}=="0b4e", TAG+="uaccess"
EOF
  run_root install -m 0644 /tmp/xpadfourge-xboxctl.rules /etc/udev/rules.d/70-xboxctl.rules 2>/dev/null || \
    warn "Не удалось установить правило xboxctl"
  rm -f /tmp/xpadfourge-xboxctl.rules
  run_root udevadm control --reload-rules 2>/dev/null || true
  run_root udevadm trigger --subsystem-match=usb 2>/dev/null || true
}

install_led_rule() {
  say "Устанавливаю udev-правило подсветки Guide"
  cat > /tmp/xpadfourge-led.rules <<'EOF'
ACTION=="add", SUBSYSTEM=="leds", KERNEL=="gip*", RUN+="/bin/sh -c 'chmod 0666 /sys/class/leds/%k/mode /sys/class/leds/%k/brightness'"
EOF
  run_root install -m 0644 /tmp/xpadfourge-led.rules /etc/udev/rules.d/60-xpadfourge-led.rules 2>/dev/null || \
    warn "Не удалось установить udev-правило LED"
  rm -f /tmp/xpadfourge-led.rules
  run_root sh -c 'chmod 0666 /sys/class/leds/gip*/mode /sys/class/leds/gip*/brightness 2>/dev/null || true'
  run_root udevadm control --reload-rules 2>/dev/null || true
  run_root udevadm trigger --subsystem-match=leds 2>/dev/null || true
}

if [ "$SKIP_DEPS" -eq 0 ]; then
  if [ "$WITH_XBOXCTL" -eq 1 ]; then
    install_xboxctl || warn "xboxctl установлен с ошибками"
  fi
  install_led_rule || warn "udev-правило LED установлено с ошибками"
fi

# ---------------------------------------------------------------------------
# 3. Optional: bundled xone driver and xmorpheo
# ---------------------------------------------------------------------------
if [ "$WITH_DRIVER" -eq 1 ]; then
  if [ -x "$ROOT/driver/xone/install.sh" ]; then
    say "Устанавливаю драйвер xone (DKMS)"
    if run_root env XONE_VERSION=0.6.1-battery bash -c "cd '$ROOT/driver/xone' && ./install.sh"; then
      say "Скачиваю и устанавливаю прошивку донгла"
      run_root bash -c "cd '$ROOT/driver/xone' && ./install/firmware.sh --skip-disclaimer" || \
        warn "Прошивка донгла не установлена — проверьте bsdtar и доступ к сети"
    else
      warn "Установка xone не удалась — проверьте kernel headers и dkms"
    fi
  else
    warn "driver/xone/install.sh не найден"
  fi
fi

if [ "$WITH_XMORPHEO" -eq 1 ]; then
  say "Собираю и устанавливаю xmorpheo"
  tmp="$(mktemp -d)"
  if git clone --depth 1 https://github.com/xpadneo/xmorpheo.git "$tmp/xmorpheo"; then
    if (cd "$tmp/xmorpheo" && make && run_root make install); then
      say "xmorpheo установлен"
    else
      warn "Сборка xmorpheo не удалась (нужны clang, bpftool, libelf, zlib и ядро 6.11+ с HID-BPF)"
    fi
  else
    warn "Не удалось скачать xmorpheo"
  fi
  rm -rf "$tmp"
fi

# ---------------------------------------------------------------------------
# 4. Build
# ---------------------------------------------------------------------------
if [ "$NO_BUILD" -eq 0 ]; then
  say "Устанавливаю JS-зависимости"
  pnpm install --frozen-lockfile
  say "Собираю AppImage"
  pnpm tauri build --bundles appimage
else
  say "Сборка пропущена (--no-build)"
fi

# ---------------------------------------------------------------------------
# 5. Local install
# ---------------------------------------------------------------------------
if [ "$NO_BUILD" -eq 0 ] && [ "$NO_INSTALL" -eq 0 ]; then
  APPIMAGE="$(ls -1 "$ROOT"/src-tauri/target/release/bundle/appimage/*.AppImage 2>/dev/null | head -1 || true)"
  if [ -z "$APPIMAGE" ]; then
    warn "AppImage не найден; локальная установка пропущена"
  else
    say "Устанавливаю AppImage в $INSTALL_DIR"
    mkdir -p "$INSTALL_DIR" "$HOME/.local/share/applications" \
      "$HOME/.local/share/icons/hicolor/512x512/apps"
    cp "$APPIMAGE" "$INSTALL_DIR/.XPadFourge.AppImage.new"
    chmod +x "$INSTALL_DIR/.XPadFourge.AppImage.new"
    mv -f "$INSTALL_DIR/.XPadFourge.AppImage.new" "$INSTALL_DIR/XPadFourge.AppImage"
    cp "$ROOT/src-tauri/icons/icon.png" \
      "$HOME/.local/share/icons/hicolor/512x512/apps/xpadfourge.png"
    cat > "$HOME/.local/share/applications/xpadfourge.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=XPadFourge
Comment=Xbox controller configuration for Linux
Exec=$INSTALL_DIR/XPadFourge.AppImage %U
Icon=xpadfourge
Terminal=false
Categories=Utility;Game;
Keywords=Xbox;Gamepad;Controller;xone;xpadneo;
StartupWMClass=XPadFourge
EOF
    update-desktop-database "$HOME/.local/share/applications" >/dev/null 2>&1 || true
    say "Готово. Запуск: $INSTALL_DIR/XPadFourge.AppImage"
  fi
fi

say "Все шаги завершены."

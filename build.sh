#!/usr/bin/env bash
set -euo pipefail

# Determine if sudo is needed
SUDO=""
if [ "$(id -u)" -ne 0 ]; then
    if command -v sudo &> /dev/null; then
        SUDO="sudo"
    else
        echo "Error: This script must be run as root or have sudo installed." >&2
        exit 1
    fi
fi

echo "==> Updating package indices..."
$SUDO apt-get update -qq

echo "==> Installing workspace, media, and headless virtualization tools..."
# DEBIAN_FRONTEND=noninteractive avoids prompts during install
DEBIAN_FRONTEND=noninteractive $SUDO apt-get install -y -qq --no-install-recommends \
    curl \
    wget \
    unzip \
    git \
    jq \
    ripgrep \
    tree \
    xvfb \
    ffmpeg \
    imagemagick \
    sox \
    blender \
    python3 \
    python3-pip

echo "==> Installing GDScript linter and formatter..."
# Uses --break-system-packages for newer Debian/Ubuntu releases (PEP 668)
$SUDO pip3 install --no-cache-dir --break-system-packages gdtoolkit 2>/dev/null || \
$SUDO pip3 install --no-cache-dir gdtoolkit

echo "==> Installing Headless Godot Engine..."
GODOT_VERSION="4.2.2-stable"
GODOT_URL="https://github.com/godotengine/godot/releases/download/${GODOT_VERSION}/Godot_v${GODOT_VERSION}_linux.x86_64.zip"
TARGET_BIN="/usr/local/bin/godot"

if [ ! -f "$TARGET_BIN" ]; then
    TEMP_DIR=$(mktemp -d)
    curl -fsSL -o "${TEMP_DIR}/godot.zip" "$GODOT_URL"
    unzip -q "${TEMP_DIR}/godot.zip" -d "${TEMP_DIR}"
    $SUDO mv "${TEMP_DIR}/Godot_v${GODOT_VERSION}_linux.x86_64" "$TARGET_BIN"
    $SUDO chmod +x "$TARGET_BIN"
    rm -rf "${TEMP_DIR}"
    echo "Godot installed to $TARGET_BIN"
else
    echo "Godot binary already exists at $TARGET_BIN. Skipping download."
fi

echo "==> Cleaning up package caches..."
$SUDO apt-get clean
$SUDO rm -rf /var/lib/apt/lists/*

echo "==> Build environment setup complete."

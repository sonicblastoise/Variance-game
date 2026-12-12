#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

TARGET="wasm32-unknown-unknown"
OUT_DIR="$ROOT_DIR/web/pkg"
PROFILE="release"
CARGO_PROFILE_FLAG="--release"

if [ "${1:-}" = "--dev" ]; then
  PROFILE="debug"
  CARGO_PROFILE_FLAG=""
fi

echo "==> Checking rustup target $TARGET..."
rustup target add "$TARGET" >/dev/null 2>&1 || true

echo "==> Building tactics_game for $TARGET ($PROFILE)..."
cargo build -p tactics_game --target "$TARGET" $CARGO_PROFILE_FLAG

WASM_BIN="$ROOT_DIR/target/$TARGET/$PROFILE/tactics_game.wasm"
if [ ! -f "$WASM_BIN" ]; then
  echo "Error: expected WASM binary at $WASM_BIN" >&2
  exit 1
fi

if ! command -v wasm-bindgen >/dev/null 2>&1; then
  echo "Error: wasm-bindgen-cli not found. Install with: cargo install wasm-bindgen-cli" >&2
  exit 1
fi

echo "==> Running wasm-bindgen -> $OUT_DIR..."
rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"
wasm-bindgen \
  --out-dir "$OUT_DIR" \
  --out-name tactics_game \
  --target web \
  --no-typescript \
  "$WASM_BIN"

if command -v wasm-opt >/dev/null 2>&1; then
  echo "==> Optimizing WASM binary with wasm-opt -Oz..."
  wasm-opt -Oz -o "$OUT_DIR/tactics_game_bg.wasm" "$OUT_DIR/tactics_game_bg.wasm"
fi

echo "==> Syncing assets/ into web/assets/..."
rm -rf "$ROOT_DIR/web/assets"
cp -R "$ROOT_DIR/assets" "$ROOT_DIR/web/assets"

echo ""
echo "Build complete! Serve locally with:"
echo "  python3 -m http.server 8080 --directory web"
echo "Then open http://localhost:8080"

#!/usr/bin/env bash
set -euo pipefail

# shellcheck source=../quality/tool-versions.env
# shellcheck disable=SC1091
source .github/quality/tool-versions.env

tools_root=$(realpath -m "${QUALITY_TOOLS_DIR:-.tmp/quality-tools}")
bin_dir="$tools_root/bin"
mkdir -p "$bin_dir"

# Downloadt een release en pakt die pas uit nadat de vastgelegde SHA-256 klopt.
install_archive() {
  local url=$1 sha256=$2 archive
  archive="$tools_root/$(basename "$url")"
  curl --fail --silent --show-error --location --output "$archive" "$url"
  echo "${sha256}  ${archive}" | sha256sum --check --quiet
  tar -xf "$archive" -C "$tools_root"
  rm -f "$archive"
}

install_shellcheck() {
  local archive="shellcheck-v${SHELLCHECK_VERSION}.linux.x86_64.tar.xz"
  install_archive "https://github.com/koalaman/shellcheck/releases/download/v${SHELLCHECK_VERSION}/${archive}" "$SHELLCHECK_SHA256"
  cp "$tools_root/shellcheck-v${SHELLCHECK_VERSION}/shellcheck" "$bin_dir/shellcheck"
}

install_hurl() {
  local archive="hurl-${HURL_VERSION}-x86_64-unknown-linux-gnu.tar.gz"
  install_archive "https://github.com/Orange-OpenSource/hurl/releases/download/${HURL_VERSION}/${archive}" "$HURL_SHA256"
  cp "$tools_root/hurl-${HURL_VERSION}-x86_64-unknown-linux-gnu/bin/hurl" "$bin_dir/hurl"
}

install_trivy() {
  local archive="trivy_${TRIVY_VERSION}_Linux-64bit.tar.gz"
  install_archive "https://github.com/aquasecurity/trivy/releases/download/v${TRIVY_VERSION}/${archive}" "$TRIVY_SHA256"
  cp "$tools_root/trivy" "$bin_dir/trivy"
}

install_lighthouse() {
  npm install --global --prefix "$tools_root/node" \
    "lighthouse@${LIGHTHOUSE_VERSION}" --no-audit --no-fund
  ln -sf "$tools_root/node/bin/lighthouse" "$bin_dir/lighthouse"
}

if (($# == 0)); then
  requested_tools=(shellcheck hurl trivy lighthouse)
else
  requested_tools=("$@")
fi

for tool in "${requested_tools[@]}"; do
  case "$tool" in
    shellcheck) install_shellcheck ;;
    hurl) install_hurl ;;
    trivy) install_trivy ;;
    lighthouse) install_lighthouse ;;
    *)
      echo "Unknown quality tool: $tool" >&2
      exit 2
      ;;
  esac
done

if [[ -n "${GITHUB_PATH:-}" ]]; then
  echo "$bin_dir" >> "$GITHUB_PATH"
fi

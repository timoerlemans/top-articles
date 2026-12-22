#!/usr/bin/env bash
set -euo pipefail

chain_file=${1:?Usage: resolve-parent-context.sh <maintenance-run.json>}
output_file=${GITHUB_OUTPUT:?GITHUB_OUTPUT must point to a writable output file}

final_sha=$(jq -er '.finalSha | select(test("\\A[0-9a-f]{40}\\z"))' "$chain_file")
branch=$(jq -er '.branch | select(type == "string" and test("\\A[A-Za-z0-9_][A-Za-z0-9._/-]*\\z") and (contains("..") | not))' "$chain_file")

printf 'final_sha=%s\n' "$final_sha" >> "$output_file"
printf 'branch=%s\n' "$branch" >> "$output_file"

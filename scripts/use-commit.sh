#!/usr/bin/env bash
# Replaces public/ with the version from a commit that is already on main.
set -euo pipefail

commit="${1:-}"
if [[ ! "$commit" =~ ^[0-9a-f]{40}$ ]]; then
  echo "Use the full 40-character commit SHA." >&2
  exit 1
fi
if ! git merge-base --is-ancestor "$commit" origin/main; then
  echo "That commit isn't on main." >&2
  exit 1
fi
if ! git cat-file -e "$commit:public/_headers"; then
  echo "That commit has no public/_headers file." >&2
  exit 1
fi

rm -rf public
git checkout --quiet "$commit" -- public
echo "Using public/ from $commit"

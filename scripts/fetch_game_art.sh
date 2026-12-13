#!/usr/bin/env bash
# Copy the game's map data and pictures from the upstream project (pinned commit) into DEST (default
# ~/.freegarage). They show Grand Theft Auto VI, (c) Rockstar Games / Take-Two, so this repository does not ship them.
set -euo pipefail
dest=${1:-"$HOME/.freegarage"}
commit=4232e85db6fc4a2ecd35e8611f61f68902dd7c8b
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git -C "$tmp" init -q
git -C "$tmp" fetch -q --depth 1 https://github.com/NotHGM/save-garage "$commit"
git -C "$tmp" checkout -q FETCH_HEAD
mkdir -p "$dest/art" "$dest/map"
dest=$(cd "$dest" && pwd)          # absolute: the copy below runs from another folder
cp "$tmp"/ui/map/*.bin.gz "$tmp"/ui/map/land.webp "$dest/map/"
# only pictures: pictures.js and the FreeGarage icon and wordmark stay as they are
(cd "$tmp/ui/art" && find . -type f -name '*.webp' -exec sh -c 'mkdir -p "$0/$(dirname "$1")" && cp "$1" "$0/$1"' "$dest/art" {} \;)
echo "Game art is in $dest"

#!/usr/bin/env bash
set -euo pipefail

# WORLD FOOTBALL 3D — Direct GitHub Push Helper
# Usage: ./push-to-github.sh https://github.com/YOUR_USERNAME/WORLD-FOOTBALL-3D.git

REPO_URL="${1:-}"
if [ -z "$REPO_URL" ]; then
  echo "Usage: ./push-to-github.sh https://github.com/YOUR_USERNAME/WORLD-FOOTBALL-3D.git"
  exit 1
fi

git init
if command -v git-lfs >/dev/null 2>&1; then
  git lfs install
fi
git add .
git commit -m "Initial commit: WORLD FOOTBALL 3D (Unity 6 LTS + Android CI)"
git branch -M main
git remote remove origin 2>/dev/null || true
git remote add origin "$REPO_URL"
git push -u origin main

echo "Pushed to $REPO_URL (branch: main). GitHub Actions Android APK workflow will trigger automatically."

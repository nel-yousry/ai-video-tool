#!/bin/sh
# Fails if anything in the working tree or staged files looks like an API key or private key.
# Use as a git pre-commit hook:  ln -sf ../../scripts/scan-secrets.sh .git/hooks/pre-commit
cd "$(git rev-parse --show-toplevel)" || exit 1
PAT='(AIza[0-9A-Za-z_-]{30,}|AQ\.[0-9A-Za-z_-]{30,}|sk-ant-[0-9A-Za-z_-]{20,}|sk-proj-[0-9A-Za-z_-]{20,}|sk-or-v1-[0-9a-f]{20,}|gsk_[0-9A-Za-z]{20,}|csk-[0-9A-Za-z]{20,}|ghp_[0-9A-Za-z]{30,}|github_pat_[0-9A-Za-z_]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)'
hits=$(git ls-files -co --exclude-standard | grep -v '^vendor/' | grep -v 'scan-secrets.sh' | xargs grep -I -n -E "$PAT" 2>/dev/null)
bad=$(git ls-files -co --exclude-standard | grep -i -E '\.(xlsx|xls|csv|env|pem|key)$')
if [ -n "$hits" ] || [ -n "$bad" ]; then echo "BLOCKED: possible secret in repo"; echo "$hits" | cut -c1-80 | sed -E 's/(:[0-9]+:).*/\1 [redacted]/'; echo "$bad"; exit 1; fi
echo "scan ok"

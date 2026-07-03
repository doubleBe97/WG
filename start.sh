#!/usr/bin/env bash
# Install server deps, then start both server and client
cd "$(dirname "$0")"
pnpm install
pnpm run dev

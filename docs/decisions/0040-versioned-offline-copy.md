# 0040 – The offline copy is versioned as a whole

- **Status:** assumption
- **Date:** 2026-12-28

## Context
Without a build nothing tells the browser that files were added or changed. A cache filled file by file can mix two versions and fail offline.

## Decision
`npm run precache` writes `app/precache.json` and a hash over all app files into `app/sw.js`. A new hash makes the browser install a complete new copy. Online the network always comes first. A test compares both.

## Rationale
Offline always runs exactly one version. Nothing has to be remembered: the test names the command.

## Alternatives
- Constant cache name, refreshed while browsing: new files may be missing offline.

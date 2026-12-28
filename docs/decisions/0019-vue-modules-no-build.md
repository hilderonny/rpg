# 0019 – Vue as ES modules, no build step, no TypeScript

- **Status:** accepted
- **Date:** 2026-12-28

## Context
The owner rejected the assumption in 0018.

## Decision
- Vue.js is the only runtime library, used as plain JavaScript ES modules.
- No build step and no TypeScript. Types are documented in source comments (JSDoc).
- The repository folder is served as it is.

## Rationale
What is in the repository is what runs; nothing to compile.

## Alternatives
- TypeScript with Vite (0018): rejected by the owner.

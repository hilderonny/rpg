# 0017 – Development on main

- **Status:** accepted
- **Date:** 2026-12-28

## Context
One owner works on one line (0009).

## Decision
Commit and push directly to `main`, no pull requests. This overrides a branch name the session environment assigns.

## Rationale
Pull requests would be overhead for a single owner.

## Alternatives
- Branch and pull request per session.

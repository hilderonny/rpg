# 0016 – Published on GitHub Pages

- **Status:** accepted
- **Date:** 2026-12-28
- **Note:** there is no build output (0019); the job publishes the app folder.

## Context
The game must be installable on phones and tablets.

## Decision
The app is published on GitHub Pages from `main` after a green check. The deploy job (`docs/meta/github-pages.md`) is added in M1 together with the first build output.

## Rationale
Free HTTPS hosting without a server. Adding the job before there is a build would only fail.

## Alternatives
- Own server: maintenance without benefit.

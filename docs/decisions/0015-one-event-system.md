# 0015 – One event system: trigger, condition, action

- **Status:** accepted
- **Date:** 2026-12-28

## Context
Doors, portals, dialogues, items and achievements all react to something under some condition.

## Decision
From the object interaction stage on, all of them use one data-driven system of trigger, condition and action, edited by clicking, not by code.

## Rationale
Later stages add triggers, conditions and actions instead of new mechanisms.

## Alternatives
- A separate mechanism per feature: duplicated logic and editors.

# 0059 – One save per game, written automatically

- **Status:** superseded by 0101
- **Date:** 2026-12-30

## Context
M4 introduces the first save. The editor saves with a button (0046).

## Decision
- Playing saves by itself; one save per game. The card then offers "Weiterspielen", and "Von vorn beginnen" under "Mehr".
- The test run never reads or writes a save.
- The data model keeps a list of saves and a party (0022).

## Rationale
The simplest behaviour on a phone: close and go on later.

## Alternatives
- Several saves with a menu: possible later without a migration.

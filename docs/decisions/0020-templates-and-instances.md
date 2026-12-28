# 0020 – Objects and NPCs are templates with placed instances

- **Status:** accepted
- **Date:** 2026-12-28

## Context
The same door or NPC is placed many times; copies would have to be changed one by one.

## Decision
Objects and NPCs are defined once as a template and placed as instances. A template change affects all instances; an instance may override single values. In the data model from the start.

## Rationale
Retrofitting this into existing games would need a migration of every placed object.

## Alternatives
- Independent copies.

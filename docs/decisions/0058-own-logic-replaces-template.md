# 0058 – Own logic of a placed object replaces that of its template

- **Status:** accepted
- **Date:** 2026-12-30

## Context
Objects are templates with instances (0020). Which door a button opens differs from button to button.

## Decision
- The logic of a template knows only the object itself and the player.
- A placed object has a name and may override the values of properties. As soon as its logic is edited, it has its own, which replaces that of the template as a whole; "Zurück zur Vorlage" drops it.
- Picture, animation and "begehbar" always come from the template.

## Rationale
One rule that can be seen at a glance: either all from the template or all own.

## Alternatives
- Merging template and own blocks: hard to see what applies.

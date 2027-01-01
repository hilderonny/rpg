# 0095 – The user manual is a set of static pages beside the app

- **Status:** accepted
- **Date:** 2027-01-01

## Context
The owner wants a good online manual for the editor, in the repository, with screenshots, tutorials and examples (M16).

## Decision
- Plain HTML pages in `app/handbuch/`, in the look of the app, published with it. Online only: not part of the offline copy.
- 17 pages: getting started (2), tutorials (6), reference (8), examples (1).
- A tutorial leads through one small goal in the example game. Red numbers in the pictures match the numbered steps.
- Screenshots come from a script that really performs the steps, so they can be made anew and prove that the steps work.
- A button "?" at the right end of the editor bar opens the manual in a new tab; the start screen links to it too.
- Afterwards `README.md` becomes short and refers to the manual.

## Rationale
No build step (0019), and the browser can search, link and print the pages. A new tab keeps unsaved changes safe.

## Alternatives
- Markdown in the repository: looks like GitHub, not like the app.
- A help view inside the app: more code, covers the editor while one follows the steps.
- Manual in the offline copy: several megabytes of pictures on every phone.

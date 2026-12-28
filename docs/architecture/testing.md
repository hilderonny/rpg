# Testing

`npm run check` runs `tests/meta.test.mjs` (instructions) and `tests/unit/` (app) with Node only, no installed packages.

- `domain/`, `art/`, `storage/autosave.js` and `ui/texts.js` run without a browser. Pass in time and ids; use the mock timers of `node:test`.
- `structure.test.mjs` guards layers, relative URLs and the offline copy.
- Components and IndexedDB have no automatic test. Check them in the browser: `npm start`, sizes 1440x900, 820x1180, 390x844 and 360 px width; offline; export and import; reload right after a change.
- The service worker answers from the network first, so a reload always shows the current files.

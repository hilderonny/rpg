# Testing

`npm run check` runs `tests/meta.test.mjs` (instructions) and `tests/unit/` (app) with Node only, no installed packages.

- `domain/`, `art/` and `ui/texts.js` run without a browser. Pass in time and ids.
- `structure.test.mjs` guards layers, relative URLs and the offline copy.
- Components and IndexedDB have no automatic test. Check them in the browser: `npm start`, sizes 1440x900, 820x1180, 390x844 and 360 px width; offline; export and import; reload, back button and a second window with unsaved changes; a world of 2000 × 2000 with five layers.
- `manual.test.mjs` guards the pages of the manual. `node tools/manual.mjs` does their steps in a browser and makes their pictures (`manual.md`).
- The service worker answers from the network first, so a reload always shows the current files.

# Decisions

One file per decision: `NNNN-short-title.md` (four digits, no gaps, never renumbered). This index lists every file with its status; `tests/meta.test.mjs` checks both.

## Format
```markdown
# NNNN – <title>

- **Status:** accepted | assumption | superseded by NNNN
- **Date:** YYYY-MM-DD

## Context
## Decision
## Rationale
## Alternatives
```

- `accepted` = decided by the owner, binding.
- `assumption` = made by Claude while implementing; the owner may overturn it (then a new file replaces it).
- A changed decision gets a new file; the old one is kept with `Status: superseded by NNNN`. Never rewrite an accepted decision; add a `Note:` line pointing to the newer one.

## Index
| No. | Title | Status |
|---|---|---|
| [0001](0001-development-model-opus.md) | Development model is Claude Opus | accepted |
| [0002](0002-instruction-size-limits.md) | Size limits for instructions, enforced by test | accepted |
| [0003](0003-start-project-dialogue.md) | New projects start with `/start-project` in dialogue | accepted |
| [0004](0004-one-file-per-decision.md) | One file per decision with context and alternatives | accepted |
| [0005](0005-milestones-as-only-work-list.md) | Milestone table is the only work list | accepted |
| [0006](0006-lessons-learned-milestone.md) | Lessons learned is always the last milestone | superseded by 0089 |
| [0007](0007-token-efficiency.md) | Token efficiency: quiet checks, one session per milestone, targeted subagents | accepted |
| [0008](0008-hosting-asked-at-start.md) | Hosting is asked at the start; Pages projects get a deploy job and a link | accepted |
| [0009](0009-branching-asked-at-start.md) | Branching is asked at the start | accepted |
| [0010](0010-mockups-for-ui-milestones.md) | UI milestones are planned with mockups stored in the repository | accepted |
| [0011](0011-claude-projects.md) | Claude projects: the repository is the source | accepted |
| [0012](0012-editor-and-game-separate.md) | Editor and game are separate modes | accepted |
| [0013](0013-grid-movement.md) | All characters move field by field | accepted |
| [0014](0014-one-file-export.md) | Local data, one export file, game and save separated | accepted |
| [0015](0015-one-event-system.md) | One event system: trigger, condition, action | accepted |
| [0016](0016-github-pages.md) | Published on GitHub Pages | accepted |
| [0017](0017-push-to-main.md) | Development on main | accepted |
| [0018](0018-typescript-vite-canvas.md) | TypeScript, Vite, Canvas 2D, no game engine | superseded by 0019 |
| [0019](0019-vue-modules-no-build.md) | Vue as ES modules, no build step, no TypeScript | accepted |
| [0020](0020-templates-and-instances.md) | Objects and NPCs are templates with placed instances | accepted |
| [0021](0021-no-automatic-tile-borders.md) | No automatic tile borders | accepted |
| [0022](0022-party-in-save.md) | The save holds a party | accepted |
| [0023](0023-levels-in-positions.md) | Every position has a level | superseded by 0027 |
| [0024](0024-own-game-time.md) | Game time runs on its own and can pause per world | superseded by 0083 |
| [0025](0025-freely-stacked-layers.md) | Any number of layers per world decides what covers what | accepted |
| [0026](0026-large-characters-anchor.md) | Characters may cover several cells, with one anchor cell | accepted |
| [0027](0027-one-layer-list.md) | One layer list replaces height levels | superseded by 0044 |
| [0028](0028-properties-on-cells.md) | Properties belong to cells, tiles are only pictures | accepted |
| [0029](0029-large-characters-blocking.md) | Blocking cells of large characters are configurable | accepted |
| [0030](0030-progress-without-combat.md) | Equipment grants abilities, experience comes from discovery | accepted |
| [0031](0031-animation-as-tile-count.md) | Animation is a tile count on the cell | accepted |
| [0032](0032-stamps-and-directional-walkability.md) | Stamps, and walkability per direction | superseded by 0043 |
| [0033](0033-tileset-as-list.md) | A tileset is an ordered list of tiles | accepted |
| [0034](0034-delightful-ui-and-game-designs.md) | The UI is a pleasure to use; each game can get its own design later | accepted |
| [0035](0035-palette-indexed-pixels.md) | Pixels refer to a palette of 64 colours per game | superseded by 0038 |
| [0036](0036-no-dark-mode.md) | No dark mode | accepted |
| [0037](0037-tileset-usage-world-or-character.md) | Tilesets are for worlds or for characters | accepted |
| [0038](0038-rgba-palette.md) | The palette has 64 RGBA slots, transparent is one of them | accepted |
| [0039](0039-m1a-assumptions.md) | Behaviour of example game, export reminder and import | accepted |
| [0040](0040-versioned-offline-copy.md) | The offline copy is versioned as a whole | accepted |
| [0041](0041-no-eraser.md) | No eraser tool | accepted |
| [0042](0042-m1b-assumptions.md) | Details of painting, undo and stamps | accepted |
| [0043](0043-single-tiles-only.md) | No stamps, no large motifs | accepted |
| [0044](0044-one-character-layer.md) | One layer per world is where characters move | accepted |
| [0045](0045-walkability-by-leaving.md) | Direction of movement is set by leaving only | superseded by 0048 |
| [0046](0046-explicit-save.md) | Saving with a button, no undo | accepted |
| [0047](0047-cell-size-per-world.md) | A world has one fixed cell size | accepted |
| [0048](0048-cells-free-or-blocked.md) | Cells are walkable or blocked, cliffs are events | accepted |
| [0049](0049-world-editor-pen-only.md) | The world editor has only the pen | accepted |
| [0050](0050-m2a-assumptions.md) | Details of saving and the world editor | accepted |
| [0051](0051-m2b-assumptions.md) | Details of walkability, test run and playing | accepted |
| [0052](0052-character-looks.md) | A character has one animation per direction | accepted |
| [0053](0053-ground-and-npcs-later.md) | Kind of ground comes with M7, placed characters with M6 | accepted |
| [0054](0054-m3-assumptions.md) | Details of characters and their editor | accepted |
| [0055](0055-no-automatic-shadow.md) | No automatic shadow below characters | accepted |
| [0056](0056-logic-as-blocks.md) | Logic is built from own blocks | accepted |
| [0057](0057-properties-instead-of-states.md) | Objects have properties, not states | accepted |
| [0058](0058-own-logic-replaces-template.md) | Own logic of a placed object replaces that of its template | accepted |
| [0059](0059-one-automatic-save.md) | One save per game, written automatically | superseded by 0101 |
| [0060](0060-m4a-assumptions.md) | Details of objects and logic blocks | accepted |
| [0061](0061-all-objects-of-a-template.md) | One block changes all objects of a template | accepted |
| [0062](0062-m4b-assumptions.md) | Details of the save | accepted |
| [0063](0063-portal-as-block.md) | A portal is a logic block | accepted |
| [0064](0064-portal-details.md) | Details of portals | accepted |
| [0065](0065-m5-assumptions.md) | Details found while building portals | accepted |
| [0066](0066-m14-assumptions.md) | Details of pasting images | accepted |
| [0067](0067-characters-in-worlds.md) | Characters are placed like objects, behaviour comes from blocks | accepted |
| [0068](0068-dialogues-and-story-memory.md) | Dialogues are blocks, the player character remembers the story | accepted |
| [0069](0069-m6-details.md) | Details of characters in worlds and dialogues | accepted |
| [0070](0070-m6a-assumptions.md) | Details found while building characters in worlds | accepted |
| [0071](0071-m6b-assumptions.md) | Details found while building dialogues | accepted |
| [0072](0072-facing-at-the-flag.md) | The flag has a direction | accepted |
| [0073](0073-dialogue-frame-from-tiles.md) | Each game has its own dialogue design, framed by its own tiles | accepted |
| [0074](0074-m11-details.md) | Details of the dialogue design | accepted |
| [0075](0075-two-lines-per-text.md) | Texts have a field for each of their two lines | accepted |
| [0076](0076-m11-assumptions.md) | Details found while building the dialogue design | accepted |
| [0077](0077-text-inside-the-frame.md) | Texts and answers lie inside the frame | superseded by 0078 |
| [0078](0078-sizes-in-tiles.md) | Dialogues are three tiles high, each line of a choice one tile | accepted |
| [0079](0079-items-grant-properties.md) | Items grant properties of the player character | accepted |
| [0080](0080-obstacles-as-objects.md) | Water, gaps and cliffs are objects with logic | accepted |
| [0081](0081-several-looks.md) | Characters have several looks with their own pace | accepted |
| [0082](0082-m7-details.md) | Details of items, bumping and looks | accepted |
| [0083](0083-four-milestones-dropped.md) | No times of day, no AI, no link page, no sync | accepted |
| [0084](0084-link-page-after-m7.md) | The link from hilderonny.github.io comes right after M7 | accepted |
| [0085](0085-m7a-assumptions.md) | Details of building the bag | accepted |
| [0086](0086-m7b-assumptions.md) | Details of building bumping, jumping and looks | accepted |
| [0087](0087-no-arc-when-jumping.md) | Jumps are drawn flat, looks show the height | accepted |
| [0088](0088-no-levels-achievements-quests.md) | No player levels, achievements or quests | accepted |
| [0089](0089-no-lessons-learned-milestone.md) | No lessons-learned milestone | accepted |
| [0090](0090-looks-animated-while-standing.md) | Looks start at the first tile and can move while standing | accepted |
| [0091](0091-buttons-from-tiles.md) | Each game has its own touch buttons, made of tiles | accepted |
| [0092](0092-m17-assumptions.md) | Details found while building the touch buttons | accepted |
| [0093](0093-worlds-up-to-1000.md) | Worlds have up to 1000 x 1000 cells | superseded by 0096 |
| [0094](0094-copy-as-image.md) | Selections are copied as images | accepted |
| [0095](0095-manual-as-static-pages.md) | The user manual is a set of static pages beside the app | accepted |
| [0096](0096-worlds-up-to-2000.md) | Worlds have up to 2000 x 2000 cells | accepted |
| [0097](0097-m16a-assumptions.md) | Details found while building the manual | accepted |
| [0098](0098-m16b-assumptions.md) | Assumptions in the reference of the manual | accepted |
| [0099](0099-chiptune-from-midi.md) | Music from MIDI files, sounds from recipes, both made by an own synthesizer | accepted |
| [0100](0100-m19-assumptions.md) | Assumptions in sounds and music | assumption |
| [0101](0101-test-run-shares-the-save.md) | Test run shares the save, bookmarks | accepted |
| [0102](0102-bookmark-details.md) | Details of bookmarks | assumption |
| [0103](0103-part-of-a-song.md) | A part of a song can be chosen, the file stays whole | accepted |

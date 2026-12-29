// The tiles to paint a world with.
import { TileStrip } from './tile-strip.js';
import { NOTHING, useWorldEditor } from './world-state.js';

export const TileChoice = {
  components: { TileStrip },
  setup: () => ({ editor: useWorldEditor(), NOTHING }),
  template: `
    <TileStrip :tilesets="editor.fitting" :tileset="editor.tileset" :palette="editor.palette" :index="editor.tileIndex"
      :count="editor.brush?.count ?? 0" :is-empty="editor.tileIndex < 0" empty-title="Der Stift leert Felder"
      @tileset="editor.chooseTileset" @tile="editor.chooseTile" @empty="editor.chooseTile(NOTHING)">
      <h3>Hier fehlt ein passendes Tileset</h3>
      <p>Diese Welt braucht ein Tileset für Welten mit Tiles von {{ editor.world.cellWidth }} × {{ editor.world.cellHeight }} Punkten.</p>
    </TileStrip>`,
};

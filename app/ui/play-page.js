// Page for playing a stored game.
import { startOf } from '../domain/start.js';
import { GameView } from './game-view.js';
import { findGame } from './store.js';

export const PlayPage = {
  components: { GameView },
  props: { id: { type: String, required: true } },
  setup(props) {
    // As stored when playing begins: a change in another window does not disturb the running game
    const game = findGame(props.id)?.game;
    const start = game ? startOf(game) : null;
    return { game, start, leave: () => (location.hash = '#/') };
  },
  template: `
    <GameView v-if="start" :game="game" :start="start" @leave="leave"/>
    <main v-else class="desk">
      <header class="panel row bar"><a class="button" href="#/">‹ Spiele</a><h2>{{ game ? game.name : 'Spiel nicht gefunden' }}</h2></header>
      <p class="panel hint">{{ game ? 'Zum Spielen braucht es eine Welt.' : 'Dieses Spiel liegt nicht auf diesem Gerät.' }}</p>
    </main>`,
};

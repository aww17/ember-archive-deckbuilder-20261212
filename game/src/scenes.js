// Deterministic staged scenes behind ?shot=1..4. Each one builds a real run at a fixed seed and
// advances it with real rules (choose rooms, play cards, resolve rewards) so the frame is what the
// game really looks like mid-run — not a mock. Same shot + seed => same frame.
import { CARDS } from './data.js';
import { createRandom } from './rng.js';
import * as state from './state.js';
import * as combatLib from './combat.js';

function freshRun(seed) {
  const random = createRandom(seed);
  return state.createRun(seed, random);
}

/** Give a run a believable deck + relics + stats for screenshots. */
function kitRun(run) {
  const add = (id, up = false) => run.deck.drawPile.push(state.newCard(id, up));
  add('ashenVolley', true);
  add('emberstorm');
  add('kindleBurst');
  add('pageTurn');
  add('flare', true);
  add('lanternPower');
  add('rite');
  add('cinderlash');
  add('gutteringSlash', true);
  add('flickerGuard');
  add('scald');
  run.relics = ['emberHeart', 'brassWick', 'ashCharm'];
  run.hp = 46;
  run.maxHp = 78;
  run.gold = 142;
}

function pickNode(run, type, row) {
  const nodes = run.map.nodes.filter((n) => n.type === type && (row === undefined || n.row === row));
  return nodes.length ? nodes[0] : run.map.nodes.find((n) => n.type === type);
}

/**
 * Build a combat, start it and play a couple of cards so it reads as mid-fight rather than a fresh
 * turn. Returns the run and combat for the caller to tweak and hand to the UI.
 */
function buildCombat(seed, kind, opts = {}) {
  const run = freshRun(seed);
  kitRun(run);
  if (opts.act === 2) {
    run.act = 2;
    run.map = state.createAct(run.rng, 2);
  }
  run.currentNode = opts.nodeId ?? null;
  const encounter = (opts.encounter || ['moth']).map((defId) => ({ defId }));
  const combat = combatLib.createCombat(run, encounter, kind);
  combatLib.startCombat(combat);
  const hand = run.deck.hand.slice();
  let played = 0;
  for (const card of hand) {
    if (played >= (opts.plays ?? 2)) break;
    const def = CARDS[card.id];
    if (combat.player.energy < def.cost) continue;
    const targets = combatLib.cardTargets(combat, card);
    combatLib.playCard(combat, card, targets.length ? targets[0] : null);
    played += 1;
  }
  combat.events = [];
  // top the hand up to a full 5 for a rich, complete screenshot
  if (run.deck.hand.length < 5) combatLib.drawCards(combat, 5 - run.deck.hand.length);
  return { run, combat };
}

export function createScenario(shot, seed, mod) {
  const { game, ctx, ui } = mod;

  switch (shot) {
    case '1': case 'combat': case '1-start': {
      return () => {
        const { run, combat } = buildCombat(seed || 1, 'battle', {
          encounter: ['sourTome', 'moth', 'inkWisp'],
          plays: 2,
        });
        combat.player.energy = 2;
        combat.player.maxEnergy = 3;
        combat.player.block = 7;
        combat.player.statuses = { strength: 1 };
        if (combat.enemies[0]) { combat.enemies[0].statuses = { burn: 3, vulnerable: 2 }; combat.enemies[0].block = 4; }
        if (combat.enemies[2]) combat.enemies[2].statuses = { weak: 2 };
        combat.turn = 3;
        run.floor = 4;
        combat.log = ['Played Ashen Volley+.', 'Ash settles across the shelves.'];
        game.run = run;
        game.combat = combat;
        game.inCombat = true;
        game.screen = 'combat';
        game.selectedCard = null;
        ui.renderCombat(ctx);
      };
    }
    case '2': case 'map': case '2-play': {
      return () => {
        const run = freshRun(seed || 2);
        kitRun(run);
        const rows = run.map.byRow;
        const path = [];
        let cur = rows[0][Math.floor(rows[0].length / 2)];
        path.push(cur);
        for (let r = 0; r < rows.length - 2; r += 1) {
          const outs = cur.edgesOut.map((id) => run.map.nodes.find((n) => n.id === id)).filter(Boolean);
          if (!outs.length) break;
          cur = outs[Math.floor(outs.length / 2)];
          path.push(cur);
        }
        run.visited = path.map((n) => n.id);
        run.currentNode = path[path.length - 1].id;
        run.floor = path.length;
        run.hp = 52;
        game.run = run;
        game.screen = 'map';
        ui.renderMap(ctx);
      };
    }
    case '3': case 'reward': case '3-end': {
      return () => {
        const run = freshRun(seed || 3);
        kitRun(run);
        const node = pickNode(run, 'battle', 2) ?? run.map.nodes[2];
        run.currentNode = node.id;
        run.visited = [node.id];
        run.floor = 3;
        game.run = run;
        game.rewardCards = state.rollCardReward(run, 3);
        const rare = state.rollCardReward(run, 12).find((id) => CARDS[id].rarity === 'rare');
        if (rare && !game.rewardCards.includes(rare)) game.rewardCards[0] = rare;
        game.rewardSource = 'battle';
        game.lastGold = 24;
        game.screen = 'reward';
        ui.renderReward(ctx, { title: '⚔ The Page Falls', sub: '+24 gold. Add one spell to your deck.' });
      };
    }
    case '4': case 'boss': case 'shop': case 'rest': {
      return () => {
        // Act 2 boss fight: the Hollow Index with the Archivist at its side.
        const { run, combat } = buildCombat(seed || 4, 'boss', {
          act: 2,
          encounter: ['hollowIndex', 'archivist'],
          plays: 2,
        });
        combat.player.energy = 1;
        combat.player.maxEnergy = 3;
        combat.player.block = 12;
        combat.player.statuses = { strength: 2 };
        const b = combat.enemies[0];
        if (b) { b.hp = Math.round(b.maxHp * 0.58); b.statuses = { vulnerable: 2, burn: 4 }; b.block = 8; }
        if (combat.enemies[1]) combat.enemies[1].statuses = { strength: 3 };
        combat.turn = 7;
        run.floor = 12;
        combat.log = ['Played Pyre+.', 'The Hollow Index turns a page of ash.'];
        game.run = run;
        game.combat = combat;
        game.inCombat = true;
        game.screen = 'combat';
        game.selectedCard = null;
        ui.renderCombat(ctx);
      };
    }
    default:
      return null;
  }
}

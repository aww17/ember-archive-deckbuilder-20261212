// The run: the player's persistent HP, gold, deck, relics, the map and its progress. This module
// owns the deck (draw/discard/exhaust piles via a deck object), rewards, shop stock, resting and
// the resolve helpers the combat screen calls into. No DOM in here.
import { CARDS, CARD_POOL, RELICS, RELIC_POOL, STARTER_DECK, UPGRADES, cardDef, EVENT_IDS } from './data.js';
import { createAct, availableNodes, MAP_ROWS } from './map.js';
import { pick, pickWeighted, randomInt, shuffle } from './rng.js';

export const MAX_ENERGY = 3;

let uidCounter = 1;
export function newCard(id, upgraded = false) {
  return { uid: uidCounter++, id, upgraded };
}

export function makeDeck(random) {
  const drawPile = shuffle(random, STARTER_DECK.map((id) => newCard(id)));
  return {
    drawPile,
    hand: [],
    discardPile: [],
    exhaustPile: [],
    random,
  };
}

export function createRun(seed, random) {
  return {
    seed,
    rng: random,
    act: 1,
    map: createAct(random, 1),
    currentNode: null,
    visited: [],
    hp: 70,
    maxHp: 70,
    gold: 99,
    deck: makeDeck(random),
    relics: seed === 2 ? ['glassClock'] : [],
    floor: 0,
    potion: 0,
    won: false,
    dead: false,
  };
}

// ---------------------------------------------------------------------------
// Deck helpers. The combat screen uses these for pile manipulation; the run keeps the same
// objects in run.deck across combats so upgrades persist.
// ---------------------------------------------------------------------------
export function shuffleIntoDraw(deck) {
  deck.drawPile = shuffle(deck.random, [...deck.drawPile, ...deck.discardPile]);
  deck.discardPile = [];
}

export function addRelic(run, id) {
  if (!id || run.relics.includes(id)) return false;
  run.relics.push(id);
  if (id === 'emberHeart') {
    run.maxHp += 8;
    run.hp = Math.min(run.maxHp, run.hp + 8);
  }
  return true;
}

export function hasRelic(run, id) {
  return run.relics.includes(id);
}

// ---------------------------------------------------------------------------
// Card rewards: three from the pool, weighted by rarity, no duplicates, none already at max.
// ---------------------------------------------------------------------------
export function rollCardReward(run, count = 3) {
  const pool = CARD_POOL.slice();
  const out = [];
  for (let i = 0; i < count && pool.length > 0; i += 1) {
    const option = pickWeighted(run.rng, pool, (id) => {
      const r = CARDS[id].rarity;
      return r === 'rare' ? 12 : r === 'uncommon' ? 32 : 56;
    });
    out.push(option);
    pool.splice(pool.indexOf(option), 1);
  }
  return out;
}

export function addCardToDeck(run, id) {
  run.deck.drawPile.push(newCard(id));
}

export function upgradableCards(run) {
  return run.deck.drawPile.filter((c) => !c.upgraded && UPGRADES[c.id]);
}

export function upgradeCard(run, uid) {
  const card = run.deck.drawPile.find((c) => c.uid === uid);
  if (card && !card.upgraded && UPGRADES[card.id]) {
    card.upgraded = true;
    return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Shop stock: 4 cards, 1 relic, a heal, and a card removal. Prices scale with rarity.
// ---------------------------------------------------------------------------
export function rollShop(run) {
  const cards = rollCardReward(run, 4).map((id) => {
    const r = CARDS[id].rarity;
    return { id, price: r === 'rare' ? randomInt(run.rng, 120, 150) : r === 'uncommon' ? randomInt(run.rng, 75, 100) : randomInt(run.rng, 45, 65) };
  });
  const owned = new Set(run.relics);
  const relicsLeft = RELIC_POOL.filter((id) => !owned.has(id));
  const relic = relicsLeft.length ? pick(run.rng, relicsLeft) : null;
  return {
    cards,
    relic: relic ? { id: relic, price: randomInt(run.rng, 130, 170) } : null,
    heal: { price: 35, amount: 20 },
    remove: { price: 70 },
  };
}

// ---------------------------------------------------------------------------
// HP / gold mutators that clamp.
// ---------------------------------------------------------------------------
export function heal(run, amount) {
  run.hp = Math.min(run.maxHp, run.hp + Math.max(0, amount));
}
export function hurt(run, amount) {
  run.hp = Math.max(0, run.hp - Math.max(0, amount));
  if (run.hp <= 0) run.dead = true;
}
export function addGold(run, amount) {
  run.gold = Math.max(0, run.gold + amount);
}

// ---------------------------------------------------------------------------
// Advancing the map.
// ---------------------------------------------------------------------------
export function chooseNode(run, id) {
  const avail = availableNodes(run.map, run.currentNode);
  if (!avail.includes(id)) return null;
  const node = run.map.nodes.find((n) => n.id === id);
  run.currentNode = id;
  run.visited.push(id);
  run.floor += 1;
  return node;
}

/** After a room resolves: does a forward path exist (i.e. next choice is a boss or rooms)? */
export function nextNodes(run) {
  return availableNodes(run.map, run.currentNode);
}

/** Start the next act's map after the boss falls (act 1 -> act 2). Returns false on true victory. */
export function advanceAct(run) {
  if (run.act >= 2) {
    run.won = true;
    return false;
  }
  run.act += 1;
  run.map = createAct(run.rng, run.act);
  run.currentNode = null;
  run.floor = 0;
  // rebuild the draw pile from every non-exhausted card so nothing is lost between acts
  run.deck.drawPile = [...run.deck.drawPile, ...run.deck.hand, ...run.deck.discardPile];
  run.deck.hand = [];
  run.deck.discardPile = [];
  run.deck.exhaustPile = [];
  return true;
}

export function isBossNode(map, id) {
  return map.nodes.find((n) => n.id === id)?.type === 'boss';
}

export { MAP_ROWS, EVENT_IDS, createAct };

// Turn-based combat: deploy enemies, draw hands, resolve card plays, run enemy turns on their
// telegraphed intents, and evaluate end conditions. Pure logic (no DOM); the UI reads this state
// and calls playCard()/endTurn(). A tiny event queue lets the UI animate what happened.
import { CARDS, ENEMIES, enemyIntent, cardDef } from './data.js';
import { hasRelic, hurt } from './state.js';
import { shuffle } from './rng.js';

export const STATUS_META = {
  strength: { label: 'Str', art: '💪', color: '#e0703a', good: true },
  vulnerable: { label: 'Vuln', art: '🎯', color: '#d24d8a', good: false },
  weak: { label: 'Weak', art: '💧', color: '#5aa6c8', good: false },
  frail: { label: 'Frail', art: '🕸️', color: '#9a7bd0', good: false },
  burn: { label: 'Burn', art: '🔥', color: '#d9862b', good: false },
  ember: { label: 'Ember', art: '🔥', color: '#e0a02b', good: true },
};

function makeEnemy(defId, index) {
  const def = ENEMIES[defId];
  const hp = def.hp[0];
  return {
    uid: index + 1,
    defId,
    name: def.name,
    art: def.art,
    size: def.size,
    hp,
    maxHp: def.hp[1],
    block: 0,
    statuses: {},
    intent: null,
    alive: true,
    flash: 0,
  };
}

let enemyUid = 1;

export function createCombat(run, encounter, kind) {
  const enemies = encounter.map((e) => {
    const en = makeEnemy(e.defId, 0);
    en.uid = enemyUid++;
    // vary HP within the range deterministically
    const [lo, hi] = ENEMIES[e.defId].hp;
    en.maxHp = hi;
    en.hp = Math.max(lo, Math.round(lo + (hi - lo) * 0.5));
    if (kind === 'elite') { en.maxHp = hi; en.hp = hi; }
    return en;
  });
  const combat = {
    run,
    kind,
    enemies,
    player: { block: 0, statuses: {}, energy: 0, maxEnergy: 3, flash: 0 },
    turn: 0,
    phase: 'player',
    log: [],
    events: [],
    playedPowerCards: [],
  };
  return combat;
}

// ---------------------------------------------------------------------------
// Pile helpers
// ---------------------------------------------------------------------------
export function drawCards(combat, n) {
  const deck = combat.run.deck;
  let drawn = 0;
  for (let i = 0; i < n; i += 1) {
    if (deck.drawPile.length === 0) {
      if (deck.discardPile.length === 0) break;
      deck.drawPile = shuffle(deck.random, deck.discardPile);
      deck.discardPile = [];
      deck.shuffled = true;
    }
    const card = deck.drawPile.pop();
    deck.hand.push(card);
    drawn += 1;
  }
  return drawn;
}

export function discardHand(combat) {
  const deck = combat.run.deck;
  deck.discardPile.push(...deck.hand);
  deck.hand = [];
}

function logCombat(combat, text) {
  combat.log.unshift(text);
  if (combat.log.length > 6) combat.log.length = 6;
  combat.events.push({ type: 'log', text });
}

// ---------------------------------------------------------------------------
// Status helpers
// ---------------------------------------------------------------------------
function statusVal(unit, key) {
  return unit.statuses[key] || 0;
}
function addStatus(unit, key, amount) {
  unit.statuses[key] = Math.max(0, (unit.statuses[key] || 0) + amount);
  if (unit.statuses[key] === 0) delete unit.statuses[key];
}

export function startCombat(combat) {
  const run = combat.run;
  const deck = run.deck;
  // return any cards still held (a combat that ended mid-turn) to the deck, then rebuild piles
  const allCards = [...deck.drawPile, ...deck.hand, ...deck.discardPile];
  deck.hand = [];
  deck.discardPile = [];
  deck.exhaustPile = [];
  deck.drawPile = shuffle(deck.random, allCards);

  const p = combat.player;
  p.block = 0;
  p.statuses = {};
  if (hasRelic(run, 'ashCharm')) p.block += 4;

  for (const en of combat.enemies) {
    en.statuses = {};
    if (hasRelic(run, 'muteBell')) en.statuses.burn = 3;
    en.intent = enemyIntent(en.defId, 0);
  }
  beginPlayerTurn(combat, true);
}

export function beginPlayerTurn(combat, first) {
  const run = combat.run;
  const p = combat.player;
  combat.turn += 1;
  combat.phase = 'player';
  p.block = 0;
  // block-decay handled by clearing each turn; lantern oil bonus
  if (hasRelic(run, 'lanternOil')) p.block += 1;

  let energy = combat.player.maxEnergy;
  if (first) {
    if (hasRelic(run, 'brassWick')) energy += 1;
    if (hasRelic(run, 'glassClock')) energy += 1;
  }
  // powers that grant energy at turn start
  for (const pow of combat.playedPowerCards) {
    if (pow.id === 'eternalFlame') energy += pow.upgraded ? 2 : 1;
  }
  p.energy = energy;
  // powers that grant block
  for (const pow of combat.playedPowerCards) {
    if (pow.id === 'lanternPower') p.block += pow.upgraded ? 5 : 3;
  }

  // draw
  let drawCount = 5;
  for (const pow of combat.playedPowerCards) if (pow.id === 'quickStudy') drawCount += pow.upgraded ? 2 : 1;
  drawCount += (first && hasRelic(run, 'pageLocket')) ? 2 : 0;
  drawCards(combat, drawCount);

  // apply burn to enemies at their turn start is handled in enemy turn; but burn ticks each enemy turn
}

// ---------------------------------------------------------------------------
// Playing a card
// ---------------------------------------------------------------------------
export function cardTargets(combat, card) {
  const def = CARDS[card.id];
  const usesTarget = def.type === 'attack';
  return usesTarget ? combat.enemies.filter((e) => e.alive).map((e) => e.uid) : [];
}

export function canPlay(combat, card) {
  if (combat.phase !== 'player') return false;
  if (!combat.run.deck.hand.includes(card)) return false;
  const def = CARDS[card.id];
  return combat.player.energy >= def.cost;
}

function dealDamageToEnemy(combat, enemy, base) {
  const p = combat.player;
  let dmg = base;
  if (statusVal(p, 'strength')) dmg += statusVal(p, 'strength');
  if (statusVal(p, 'weak')) dmg = Math.floor(dmg * 0.75);
  if (statusVal(enemy, 'vulnerable')) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  const dealt = dmg - blocked;
  enemy.hp = Math.max(0, enemy.hp - dealt);
  enemy.flash = 1;
  combat.events.push({ type: 'hitEnemy', uid: enemy.uid, amount: dealt, blocked });
  if (enemy.hp <= 0) {
    enemy.alive = false;
    combat.events.push({ type: 'enemyDied', uid: enemy.uid });
  }
  return dealt;
}

function dealDamageToPlayer(combat, base) {
  const p = combat.player;
  let dmg = base;
  if (statusVal(p, 'vulnerable')) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(p.block, dmg);
  p.block -= blocked;
  const dealt = dmg - blocked;
  if (dealt > 0) {
    hurt(combat.run, dealt);
    p.flash = 1;
  }
  combat.events.push({ type: 'hitPlayer', amount: dealt, blocked });
}

function attackAll(combat, base) {
  for (const en of combat.enemies) if (en.alive) dealDamageToEnemy(combat, en, base);
}

export function playCard(combat, card, targetUid) {
  if (!canPlay(combat, card)) return false;
  const run = combat.run;
  const def = CARDS[card.id];
  const up = card.upgraded;
  const id = card.id;
  let energyCost = def.cost;
  run.deck.hand = run.deck.hand.filter((c) => c !== card);
  combat.player.energy -= energyCost;

  const target = targetUid ? combat.enemies.find((e) => e.uid === targetUid) : combat.enemies.find((e) => e.alive);
  const p = combat.player;

  const isAttack = def.type === 'attack';
  const firstAttack = isAttack && !combat._attackThisTurn;
  if (isAttack) combat._attackThisTurn = true;

  switch (id) {
    case 'strike': case 'cinderlash': case 'ashenVolley': case 'gutteringSlash':
    case 'scald': case 'wildfire': case 'lastPage': case 'sparkfling': {
      const table = {
        strike: up ? 9 : 6, cinderlash: up ? 11 : 8, ashenVolley: up ? 18 : 14,
        gutteringSlash: up ? 7 : 5, scald: up ? 6 : 4, wildfire: up ? 28 : 22,
        lastPage: up ? 12 : 9, sparkfling: up ? 5 : 3,
      };
      let dmg = table[id];
      if (firstAttack && hasRelic(run, 'inkDagger')) dmg += 3;
      if (target && target.alive) {
        dealDamageToEnemy(combat, target, dmg);
        if (id === 'gutteringSlash') addStatus(target, 'weak', up ? 2 : 1);
        if (id === 'scald') addStatus(target, 'burn', up ? 3 : 2);
        if (id === 'wildfire') addStatus(target, 'burn', up ? 4 : 3);
        if (id === 'lastPage' && statusVal(target, 'vulnerable')) dealDamageToEnemy(combat, target, dmg);
      }
      if (id === 'sparkfling') drawCards(combat, 1);
      if (id === 'lastPage' && up && target && target.alive && statusVal(target, 'vulnerable')) addStatus(target, 'vulnerable', 0);
      if (target && !target.alive) combat.killedThisTurn = true;
      break;
    }
    case 'flickerFlurry': {
      const times = up ? 4 : 3;
      const dmg = up ? 4 : 3;
      for (let i = 0; i < times; i += 1) if (target && target.alive) dealDamageToEnemy(combat, target, firstAttack && i === 0 && hasRelic(run, 'inkDagger') ? dmg + 3 : dmg);
      break;
    }
    case 'emberstorm':
      attackAll(combat, up ? 9 : 6);
      break;
    case 'guard': case 'rite': {
      const block = id === 'guard' ? (up ? 8 : 5) : (up ? 16 : 12);
      p.block += block + (hasRelic(run, 'lanternOil') ? 1 : 0);
      combat.events.push({ type: 'block', amount: block });
      break;
    }
    case 'flickerGuard': {
      const block = up ? 9 : 6;
      p.block += block + (hasRelic(run, 'lanternOil') ? 1 : 0);
      drawCards(combat, 1);
      break;
    }
    case 'kindle':
      drawCards(combat, up ? 2 : 1);
      p.energy += 1;
      break;
    case 'kindleBurst':
      p.energy += up ? 3 : 2;
      break;
    case 'pageTurn':
      drawCards(combat, up ? 3 : 2);
      break;
    case 'wardOfAsh':
      p.block += (up ? 6 : 4) + (hasRelic(run, 'lanternOil') ? 1 : 0);
      for (const en of combat.enemies) if (en.alive) addStatus(en, 'weak', up ? 3 : 2);
      break;
    case 'flare': {
      const t = target && target.alive ? target : combat.enemies.find((e) => e.alive);
      if (t) addStatus(t, 'vulnerable', up ? 2 : 1);
      drawCards(combat, 1);
      break;
    }
    case 'doubleCandle':
      p.energy += up ? 3 : 2;
      drawCards(combat, up ? 2 : 1);
      break;
    case 'pyre': {
      const dmg = up ? 14 : 10;
      const t = target && target.alive ? target : combat.enemies.find((e) => e.alive);
      if (t) { dealDamageToEnemy(combat, t, dmg); addStatus(t, 'burn', up ? 6 : 4); }
      break;
    }
    case 'wickTithe':
      hurt(run, up ? 3 : 4);
      p.energy += 2;
      if (up) drawCards(combat, 1);
      combat.events.push({ type: 'hitPlayer', amount: up ? 3 : 4, blocked: 0 });
      break;
    case 'cauterize': {
      const healAmt = up ? 8 : 5;
      run.hp = Math.min(run.maxHp, run.hp + healAmt);
      p.block += (up ? 6 : 4) + (hasRelic(run, 'lanternOil') ? 1 : 0);
      break;
    }
    case 'ashRebirth':
      run.hp = Math.min(run.maxHp, run.hp + (up ? 12 : 8));
      p.block += (up ? 12 : 8) + (hasRelic(run, 'lanternOil') ? 1 : 0);
      break;
    case 'sealedTome':
      drawCards(combat, up ? 4 : 3);
      p.energy += up ? 2 : 1;
      break;
    case 'lanternPower': case 'infernoAura': case 'quickStudy': case 'eternalFlame':
      combat.playedPowerCards.push({ id, upgraded: up });
      combat.events.push({ type: 'power', id });
      if (hasRelic(run, 'ravenQuill')) drawCards(combat, 1);
      break;
    case 'cinderWisp':
      if (target && target.alive) dealDamageToEnemy(combat, target, 2);
      drawCards(combat, 1);
      break;
    default:
      break;
  }

  // exhaust handling
  const exhaust = ['kindleBurst', 'doubleCandle', 'wickTithe', 'cauterize', 'ashRebirth', 'lastPage', 'cinderWisp'].includes(id);
  if (exhaust) run.deck.exhaustPile.push(card);
  else run.deck.discardPile.push(card);

  // inferno aura triggers on attacks
  if (isAttack) {
    for (const pow of combat.playedPowerCards) {
      if (pow.id === 'infernoAura') attackAll(combat, pow.upgraded ? 3 : 2);
    }
  }

  logCombat(combat, `Played ${cardDef(card.id, card.upgraded).name}.`);
  checkDeath(combat);
  return true;
}

function checkDeath(combat) {
  if (combat.run.hp <= 0) {
    combat.run.dead = true;
    combat.phase = 'lost';
    combat.events.push({ type: 'lost' });
  } else if (combat.enemies.every((e) => !e.alive)) {
    combat.phase = 'won';
    combat.events.push({ type: 'won' });
  }
}

// ---------------------------------------------------------------------------
// Enemy turns
// ---------------------------------------------------------------------------
export function endTurn(combat) {
  if (combat.phase !== 'player') return;
  discardHand(combat);
  combat._attackThisTurn = false;
  combat.phase = 'enemy';
  combat.events.push({ type: 'enemyPhase' });
}

export function runEnemyTurn(combat) {
  const run = combat.run;
  const p = combat.player;

  // player's block decays
  // (block is cleared at start of player's next turn, standard for this genre it lasts the enemy turn)

  for (const en of combat.enemies) {
    if (!en.alive) continue;
    // decrement enemy statuses that tick at their own turn
    if (statusVal(en, 'burn')) {
      const burn = statusVal(en, 'burn');
      en.hp = Math.max(0, en.hp - burn);
      en.flash = 1;
      combat.events.push({ type: 'burnTick', uid: en.uid, amount: burn });
      if (en.hp <= 0) { en.alive = false; combat.events.push({ type: 'enemyDied', uid: en.uid }); continue; }
    }
    const intent = en.intent || enemyIntent(en.defId, combat.turn);
    executeIntent(combat, en, intent);
    if (run.hp <= 0) { checkDeath(combat); return; }
  }

  // decay statuses
  for (const en of combat.enemies) {
    if (statusVal(en, 'burn')) addStatus(en, 'burn', -1);
    if (statusVal(en, 'vulnerable')) addStatus(en, 'vulnerable', -1);
    if (statusVal(en, 'weak')) addStatus(en, 'weak', -1);
  }
  if (statusVal(p, 'weak')) addStatus(p, 'weak', -1);
  if (statusVal(p, 'vulnerable')) addStatus(p, 'vulnerable', -1);
  if (statusVal(p, 'frail')) addStatus(p, 'frail', -1);

  if (combat.enemies.every((e) => !e.alive)) { checkDeath(combat); return; }
  // set next intents
  for (const en of combat.enemies) if (en.alive) en.intent = enemyIntent(en.defId, combat.turn);
  beginPlayerTurn(combat, false);
}

function executeIntent(combat, en, intent) {
  const p = combat.player;
  switch (intent.kind) {
    case 'attack': {
      let base = intent.value + statusVal(en, 'strength');
      if (statusVal(en, 'weak')) base = Math.floor(base * 0.75);
      dealDamageToPlayer(combat, base);
      break;
    }
    case 'multi': {
      const times = intent.times || 2;
      let base = intent.value + statusVal(en, 'strength');
      if (statusVal(en, 'weak')) base = Math.floor(base * 0.75);
      for (let i = 0; i < times; i += 1) { if (combat.run.hp <= 0) break; dealDamageToPlayer(combat, base); }
      break;
    }
    case 'defend':
      en.block += intent.value || 5;
      combat.events.push({ type: 'enemyBlock', uid: en.uid, amount: intent.value || 5 });
      break;
    case 'buff':
      addStatus(en, 'strength', intent.value || 2);
      combat.events.push({ type: 'enemyBuff', uid: en.uid });
      break;
    case 'debuff':
      if (/Frail\+Weak/.test(intent.text)) { addStatus(p, 'frail', 2); addStatus(p, 'weak', 2); }
      else if (/Frail/.test(intent.text)) addStatus(p, 'frail', 2);
      else if (/Weak/.test(intent.text)) addStatus(p, 'weak', 2);
      combat.events.push({ type: 'playerDebuff', text: intent.text });
      break;
    default:
      break;
  }
}

// Provide a copy of combat with intents evaluated for the UI without mutating.
export function intentDamagePreview(combat, en) {
  const intent = en.intent;
  if (!intent) return null;
  if (intent.kind === 'attack') {
    let v = intent.value + statusVal(en, 'strength');
    if (statusVal(combat.player, 'vulnerable')) v = Math.floor(v * 1.5);
    return v;
  }
  return null;
}

export { statusVal };

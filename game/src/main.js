// Boot, the screen/controller glue and the seeded scene builder for ?shot=1..4. The controller
// owns the current screen, the run and (during combat) the combat object; it renders through ui.js
// and applies the rules from state.js / combat.js.
import { createRandom } from './rng.js';
import { CARDS, RELICS, EVENTS, EVENT_IDS, encounterFor, cardDef } from './data.js';
import * as state from './state.js';
import * as combatLib from './combat.js';
import * as ui from './ui.js';
import { initBackdrop, fitStage } from './ui.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { createScenario } from './scenes.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 900000) + 1000;

const game = {
  screen: 'title',
  run: null,
  combat: null,
  selectedCard: null,
  rewardCards: [],
  rewardSource: null,
  shop: null,
  eventId: null,
  inCombat: false,
  muted: false,
  overlayOpen: false,
  pendingSeed: seed,
  pendingRoom: null,
  enemyAnimating: false,
};

setMuted(false);

// ---------------------------------------------------------------------------
// Controller surface used by ui.js
// ---------------------------------------------------------------------------
const ctx = {
  get run() { return game.run; },
  get combat() { return game.combat; },
  get selectedCard() { return game.selectedCard; },
  get rewardCards() { return game.rewardCards; },
  get shop() { return game.shop; },
  get eventId() { return game.eventId; },
  get muted() { return game.muted; },
  get inCombat() { return game.inCombat; },
  get pendingSeed() { return game.pendingSeed; },
  deckSize() { return deckAllCards(game.run).length; },

  beginRun() {
    startRun(game.pendingSeed);
    game.pendingSeed = seed === game.pendingSeed ? Math.floor(Math.random() * 900000) + 1000 : game.pendingSeed;
  },
  toTitle() {
    game.screen = 'title';
    ui.renderTitle(ctx);
  },
  enterNode(id) { enterNode(id); },
  clickCard(card) {
    if (!game.combat || game.combat.phase !== 'player') return;
    const targets = combatLib.cardTargets(game.combat, card);
    if (game.selectedCard === card) {
      if (targets.length === 0) { playSelected(card, null); }
      else { game.selectedCard = null; ui.updateCombat(ctx); }
      return;
    }
    game.selectedCard = card;
    if (targets.length === 0) { playSelected(card, null); return; }
    if (targets.length === 1) { playSelected(card, targets[0]); return; }
    sfx('click');
    ui.updateCombat(ctx);
  },
  chooseTarget(uid) { if (game.selectedCard) playSelected(game.selectedCard, uid); },
  endTurn() { doEndTurn(); },
  openDeck() { openDeckView(); },
  toggleMap() { toggleMap(); },
  closeMap() { closeMapOverlay(); },
  openHelp() { game.overlayOpen = true; ui.renderHelp(ctx); },
  toggleMute() {
    game.muted = !game.muted;
    setMuted(game.muted);
    if (!game.muted) sfx('click');
    refreshTopBar();
    ui.toast(game.muted ? 'Sound off' : 'Sound on');
  },
  chooseReward(id) { takeReward(id); },
  skipReward() { finishReward(); },
  doRest(kind, amount) {
    if (kind === 'heal') state.heal(game.run, amount);
    concludeRoom();
  },
  openUpgrade() {
    const cards = state.upgradableCards(game.run);
    if (cards.length === 0) { ui.toast('No cards left to upgrade.'); return; }
    game.overlayOpen = true;
    game.overlayKind = 'upgrade';
    ui.renderCardGridOverlay(ctx, '⚗️ Study a Page', 'Choose a card to upgrade (+). Click it to ignite and return to the map.', cards, (card) => {
      state.upgradeCard(game.run, card.uid);
      sfx('upgrade');
      ui.clearOverlays();
      game.overlayOpen = false;
      concludeRoom();
    });
  },
  buyCard(idx) { buyCard(idx); },
  buyRelic() { buyRelic(); },
  buyHeal() { buyHeal(); },
  openRemove() {
    const cards = [...game.run.deck.drawPile];
    if (cards.length === 0) { ui.toast('No cards to remove.'); return; }
    game.overlayOpen = true;
    game.overlayKind = 'remove';
    ui.renderCardGridOverlay(ctx, '✂️ Unbind a Page', 'Choose a card to remove from your deck permanently.', cards, (card) => {
      game.run.deck.drawPile = game.run.deck.drawPile.filter((c) => c.uid !== card.uid);
      game.run.gold -= game.shop.remove.price;
      game.shop.remove.sold = true;
      sfx('coin');
      ui.clearOverlays();
      game.overlayOpen = false;
      ui.renderShop(ctx);
    });
  },
  leaveRoom() { concludeRoom(); },
  chooseEventOption(i) { resolveEventOption(i); },
  closeOverlay() {
    if (game.overlayKind === 'map') {
      closeMapOverlay();
    } else if (game.overlayKind === 'upgrade' && game.roomConcluded) {
      return;
    } else {
      ui.clearOverlays();
      game.overlayOpen = false;
      game.overlayKind = null;
    }
  },
};

function deckAllCards(run) {
  if (!run) return [];
  return [...run.deck.drawPile, ...run.deck.hand, ...run.deck.discardPile, ...run.deck.exhaustPile];
}

// ---------------------------------------------------------------------------
// Run setup and flow
// ---------------------------------------------------------------------------
function startRun(seedValue) {
  const random = createRandom(seedValue);
  game.run = state.createRun(seedValue, random);
  game.combat = null;
  game.selectedCard = null;
  game.inCombat = false;
  game.overlayOpen = false;
  game.overlayKind = null;
  game.pendingSeed = seedValue;
  game.screen = 'map';
  ui.renderMap(ctx);
  ui.toast(`Run started · seed ${seedValue}`);
}

function enterNode(id) {
  const node = state.chooseNode(game.run, id);
  if (!node) return;
  game.pendingRoom = node.type;
  game.shop = null;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    const encounter = encounterFor(game.run.rng, node.type, game.run.act, node.row);
    game.combat = combatLib.createCombat(game.run, encounter, node.type);
    combatLib.startCombat(game.combat);
    game.inCombat = true;
    game.selectedCard = null;
    game.enemyAnimating = false;
    game.screen = 'combat';
    ui.renderCombat(ctx);
  } else if (node.type === 'rest') {
    game.screen = 'rest';
    ui.renderRest(ctx);
  } else if (node.type === 'shop') {
    game.shop = state.rollShop(game.run);
    game.screen = 'shop';
    ui.renderShop(ctx);
  } else if (node.type === 'event') {
    game.eventId = EVENT_IDS[Math.floor(game.run.rng() * EVENT_IDS.length)];
    game.screen = 'event';
    ui.renderEvent(ctx);
  }
}

function playSelected(card, targetUid) {
  if (!game.combat) return;
  const def = cardDef(card.id, card.upgraded);
  if (game.combat.player.energy < def.cost) { ui.toast('Not enough Ember.'); return; }
  const ok = combatLib.playCard(game.combat, card, targetUid);
  if (!ok) return;
  game.selectedCard = null;
  if (def.type === 'attack') sfx('attack');
  else sfx('play');
  ui.updateCombat(ctx);
  processEvents();
  checkCombatEnd();
}

function doEndTurn() {
  if (!game.combat || game.combat.phase !== 'player' || game.enemyAnimating) return;
  game.selectedCard = null;
  sfx('endTurn');
  combatLib.endTurn(game.combat);
  ui.updateCombat(ctx);
  const flash = document.createElement('div');
  flash.className = 'phase-flash enemy';
  flash.textContent = 'Enemy Turn';
  document.getElementById('stage').append(flash);
  setTimeout(() => flash.remove(), 900);
  game.enemyAnimating = true;
  setTimeout(() => {
    combatLib.runEnemyTurn(game.combat);
    game.enemyAnimating = false;
    if (game.combat.run.hp <= 0) { sfx('lose'); }
    else if (game.combat.enemies.some((e) => e.alive && e.intent && e.intent.kind === 'attack')) sfx('playerHit');
    ui.updateCombat(ctx);
    processEvents();
    checkCombatEnd();
  }, 520);
}

function processEvents() {
  const combat = game.combat;
  if (!combat) return;
  const events = combat.events;
  combat.events = [];
  for (const ev of events) {
    if (ev.type === 'hitEnemy') {
      const node = document.querySelector(`.enemy[data-uid="${ev.uid}"]`);
      if (node) {
        const body = node.querySelector('.body');
        if (body) { body.classList.add('hit'); setTimeout(() => body.classList.remove('hit'), 320); }
        ui.floatDamageAt(node, ev.amount > 0 ? `-${ev.amount}` : 'blocked', '');
      }
      sfx('enemyHit');
    } else if (ev.type === 'hitPlayer') {
      const node = document.getElementById('player-zone');
      if (node) ui.floatDamageAt(node, ev.amount > 0 ? `-${ev.amount}` : 'blocked', ev.amount > 0 ? '' : 'block');
    } else if (ev.type === 'block') {
      const node = document.getElementById('player-zone');
      if (node) ui.floatDamageAt(node, `+${ev.amount} 🛡`, 'block');
      sfx('block');
    } else if (ev.type === 'burnTick') {
      const node = document.querySelector(`.enemy[data-uid="${ev.uid}"]`);
      if (node) ui.floatDamageAt(node, `🔥${ev.amount}`, '');
    } else if (ev.type === 'won') {
      sfx('win');
    } else if (ev.type === 'lost') {
      sfx('lose');
    }
  }
}

function checkCombatEnd() {
  const combat = game.combat;
  if (!combat) return;
  if (combat.run.dead || combat.phase === 'lost') {
    setTimeout(() => { game.screen = 'end'; ui.renderEnd(ctx); }, 700);
    return;
  }
  if (combat.phase === 'won') {
    const node = game.run.map.nodes.find((n) => n.id === game.run.currentNode);
    const wasBoss = node && node.type === 'boss';
    game.finishing = { boss: wasBoss, type: node?.type };
    setTimeout(() => afterCombatVictory(wasBoss, node), 600);
  }
}

function afterCombatVictory(wasBoss, node) {
  game.inCombat = false;
  game.combat = null;
  // gold reward
  let gold = 0;
  if (node?.type === 'battle') gold = 18 + Math.floor(game.run.rng() * 14);
  else if (node?.type === 'elite') gold = 40 + Math.floor(game.run.rng() * 20);
  else if (node?.type === 'boss') gold = 80;
  state.addGold(game.run, gold);
  game.lastGold = gold;

  if (wasBoss) {
    showVictoryReward(true);
    return;
  }
  showVictoryReward(false);
}

function showVictoryReward(isBoss) {
  game.rewardSource = isBoss ? 'boss' : 'battle';
  if (isBoss) {
    // grant the seed-specific relic pool by choosing a random unowned relic
    game.rewardCards = state.rollCardReward(game.run, 3);
    game.bossRelic = pickBossRelic(game.run);
  } else {
    game.rewardCards = state.rollCardReward(game.run, 3);
  }
  game.screen = 'reward';
  ui.renderReward(ctx, {
    title: isBoss ? '☠ The Warden Falls' : (game.run.map.nodes.find((n) => n.id === game.run.currentNode)?.type === 'elite' ? '💀 Elite Vanquished' : '⚔ The Page Falls'),
    sub: `${isBoss ? `Gain a relic: ${game.bossRelic ? RELICS[game.bossRelic].name : '—'}! ` : `+${game.lastGold} gold. `}Add one spell to your deck.`,
  });
}

function pickBossRelic(run) {
  const owned = new Set(run.relics);
  const candidates = Object.keys(RELICS).filter((id) => !owned.has(id));
  if (candidates.length === 0) return null;
  return candidates[Math.floor(run.rng() * candidates.length)];
}

function takeReward(id) {
  state.addCardToDeck(game.run, id);
  if (game.bossRelic) {
    state.addRelic(game.run, game.bossRelic);
    game.bossRelic = null;
  }
  finishReward();
}

function finishReward() {
  if (game.rewardSource === 'boss') {
    const wasBoss = game.rewardSource === 'boss';
    game.rewardSource = null;
    if (wasBoss) {
      // act advance or true win
      const advanced = state.advanceAct(game.run);
      if (!advanced) { game.screen = 'end'; ui.renderEnd(ctx); return; }
      game.screen = 'map';
      ui.renderMap(ctx, { prompt: `Act ${game.run.act}: ${game.run.act === 2 ? 'The Index of Ash' : ''}` });
      return;
    }
  }
  concludeRoom();
}

function concludeRoom() {
  game.screen = 'map';
  game.combat = null;
  game.inCombat = false;
  game.finishing = null;
  ui.renderMap(ctx);
}

// ---------------------------------------------------------------------------
// Shop purchases
// ---------------------------------------------------------------------------
function buyCard(idx) {
  const entry = game.shop.cards[idx];
  if (!entry || entry.sold) return;
  if (game.run.gold < entry.price) { ui.toast('Not enough gold.'); return; }
  game.run.gold -= entry.price;
  state.addCardToDeck(game.run, entry.id);
  entry.sold = true;
  sfx('coin');
  ui.renderShop(ctx);
}
function buyRelic() {
  const entry = game.shop.relic;
  if (!entry || entry.sold) return;
  if (game.run.gold < entry.price) { ui.toast('Not enough gold.'); return; }
  game.run.gold -= entry.price;
  state.addRelic(game.run, entry.id);
  entry.sold = true;
  sfx('upgrade');
  ui.renderShop(ctx);
}
function buyHeal() {
  const entry = game.shop.heal;
  if (!entry || entry.sold) return;
  if (game.run.gold < entry.price) { ui.toast('Not enough gold.'); return; }
  if (game.run.hp >= game.run.maxHp) { ui.toast('Already at full health.'); return; }
  game.run.gold -= entry.price;
  state.heal(game.run, entry.amount);
  entry.sold = true;
  sfx('heal');
  ui.renderShop(ctx);
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------
function resolveEventOption(i) {
  const ev = EVENTS[game.eventId];
  const opt = ev.options[i];
  const run = game.run;
  switch (opt.effect) {
    case 'eventGainCard': {
      const id = state.rollCardReward(run, 1)[0];
      state.addCardToDeck(run, id);
      ui.toast(`Read aloud: gained ${cardDef(id).name}!`);
      break;
    }
    case 'eventHeal':
      state.heal(run, Math.round(run.maxHp * 0.18));
      ui.toast('The warmth mends you.');
      break;
    case 'eventHealLess':
      state.heal(run, Math.round(run.maxHp * 0.1));
      ui.toast('The reader smiles as your light steadies.');
      break;
    case 'eventRelicForHp': {
      const relicId = pickBossRelic(run);
      state.hurt(run, 8);
      if (relicId) { state.addRelic(run, relicId); ui.toast(`Relic gained: ${RELICS[relicId].name}! (-8 HP)`); }
      else { ui.toast('Nothing new in the coals. (-8 HP)'); }
      break;
    }
    case 'eventGold':
      state.addGold(run, 30);
      ui.toast('You scoop ash and a few coins. (+30 gold)');
      break;
    case 'eventGoldForHp':
      state.hurt(run, Math.round(run.maxHp * 0.12));
      state.addGold(run, 55);
      ui.toast('Bitter ink burns, but pays. (-HP, +55 gold)');
      break;
    case 'eventDrawUpgrade': {
      const cards = state.upgradableCards(run);
      if (cards.length) { state.upgradeCard(run, cards[0].uid); ui.toast(`Upgraded ${cardDef(cards[0].id, true).name}!`); }
      else { state.addGold(run, 20); ui.toast('Nothing to study. (+20 gold)'); }
      break;
    }
    case 'eventTradeCard': {
      const id = state.rollCardReward(run, 1)[0];
      state.addCardToDeck(run, id);
      ui.toast(`Traded for ${cardDef(id).name}.`);
      break;
    }
    default:
      ui.toast('You move on.');
  }
  if (run.dead) { game.screen = 'end'; ui.renderEnd(ctx); return; }
  setTimeout(() => concludeRoom(), 400);
}

// ---------------------------------------------------------------------------
// Overlays
// ---------------------------------------------------------------------------
function openDeckView() {
  game.overlayOpen = true;
  game.overlayKind = 'deck';
  const cards = sortDeck(deckAllCards(game.run));
  sfx('click');
  ui.renderCardGridOverlay(ctx, '📚 Your Deck', `${cards.length} cards · weak pages can be trimmed at shops`, cards, null, { empty: 'The deck is empty.' });
}

function sortDeck(cards) {
  const order = { attack: 0, skill: 1, power: 2 };
  return cards.slice().sort((a, b) => (order[cardDef(a.id).type] - order[cardDef(b.id).type]) || cardDef(a.id).name.localeCompare(cardDef(b.id).name));
}

function toggleMap() {
  if (game.screen === 'combat' && game.combat) {
    if (document.querySelector('.overlay[data-map]')) { closeMapOverlay(); return; }
    game.overlayOpen = true;
    game.overlayKind = 'map';
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.dataset.map = '1';
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeMapOverlay();
    });
    const panel = document.createElement('div');
    panel.style.cssText = 'position:relative;width:1100px;height:700px;background:#161922;border:1px solid rgba(217,178,90,0.35);border-radius:18px;overflow:hidden;';
    overlay.append(panel);
    document.getElementById('toast-layer').append(overlay);
    ui.renderMapInto(panel, ctx, { prompt: 'The tower map (view only during battle).' });
    const closeBtn = document.createElement('button');
    closeBtn.className = 'btn-secondary';
    closeBtn.style.cssText = 'position:absolute;top:12px;right:14px;z-index:50';
    closeBtn.textContent = '✕ Close';
    closeBtn.onclick = () => closeMapOverlay();
    panel.append(closeBtn);
  } else if (game.screen === 'map') {
    ui.renderMap(ctx);
  }
}

function closeMapOverlay() {
  const overlay = document.querySelector('.overlay[data-map]');
  if (overlay) overlay.remove();
  game.overlayOpen = false;
  game.overlayKind = null;
}

function refreshTopBar() {
  if (['combat', 'shop'].includes(game.screen)) ui.updateTopBar(ctx);
}

// ---------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (document.querySelector('#toast-layer .overlay')) { ctx.closeOverlay(); e.preventDefault(); }
    return;
  }
  if (document.querySelector('#toast-layer .overlay')) return;
  if (game.screen === 'title') {
    if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); ctx.beginRun(); }
    return;
  }
  if (game.screen !== 'combat' || !game.combat) {
    if (e.code === 'KeyM' && game.screen === 'map') ui.renderMap(ctx);
    return;
  }
  if (game.combat.phase !== 'player' || game.enemyAnimating) return;
  if (e.code === 'KeyE' || e.code === 'Space') { e.preventDefault(); doEndTurn(); return; }
  if (e.code === 'KeyM') { e.preventDefault(); toggleMap(); return; }
  const m = /^Digit([1-9])$/.exec(e.code);
  if (m) {
    const idx = Number(m[1]) - 1;
    const card = game.run.deck.hand[idx];
    if (card) { e.preventDefault(); ctx.clickCard(card); }
  }
});

window.addEventListener('resize', fitStage);

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
initBackdrop();
fitStage();

if (shot) {
  // Build the deterministic scene (a believable mid-run state) and paint it, then hand the page
  // to the controller in "scripted" mode. Shots are real renders of game code with the run at a
  // fixed seed; the same ?shot every load.
  const scenario = createScenario(shot, seed, { game, ctx, state, combatLib, ui });
  if (scenario) {
    scenario();
  } else {
    startRun(seed);
    ui.renderMap(ctx);
  }
  // signal screenshot readiness after two frames
  let painted = 0;
  function mark() {
    painted += 1;
    if (painted >= 2) { window.__shotReady = true; }
    else requestAnimationFrame(mark);
  }
  requestAnimationFrame(mark);
} else {
  ui.renderTitle(ctx);
  window.__gameReady = true;
}

// Expose a small debug handle for the operator's scene capture.
window.__ember = { game, ctx };

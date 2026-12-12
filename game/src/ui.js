// DOM rendering and interaction for every screen. The UI owns no rules: it reads run/combat
// state, paints it as rich DOM/CSS, and calls into state.js/combat.js for changes. A single
// `app` div is re-rendered per screen change; combat has its own incremental update path so hand
// cards can animate into place and not lose hover when a card is played.
import { CARDS, RELICS, ROOM_META, EVENTS, ACT_NAMES, RARITY_LABEL, cardDef } from './data.js';
import { MAP_ROWS } from './map.js';
import { availableNodes } from './map.js';
import * as state from './state.js';
import * as combatLib from './combat.js';
import { sfx } from './audio.js';

const app = () => document.getElementById('app');
const stage = () => document.getElementById('stage');

export function h(tag, attrs, children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  if (children !== null && children !== undefined) {
    const list = Array.isArray(children) ? children : [children];
    for (const c of list) {
      if (c === null || c === undefined || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
  }
  return el;
}

export function sfxIf(name) {
  sfx(name);
}

// ============================================================
// Backdrop: CSS gradients + a few animated embers as DOM nodes.
// ============================================================
export function initBackdrop() {
  const bd = document.getElementById('backdrop');
  bd.innerHTML = '';
  bd.append(h('div', { class: 'bd-void' }));
  const tower = h('div', { class: 'bd-tower' });
  for (let i = 0; i < 26; i += 1) {
    tower.append(h('div', {
      class: 'bd-window',
      style: {
        left: `${8 + Math.random() * 80}%`,
        top: `${8 + Math.random() * 84}%`,
        opacity: String(0.25 + Math.random() * 0.5),
      },
    }));
  }
  bd.append(tower);
  for (let i = 0; i < 34; i += 1) {
    const ember = h('div', {
      class: 'bd-ember',
      style: { left: `${Math.random() * 100}%`, bottom: `${-10 + Math.random() * 100}%`, opacity: '0.7' },
    });
    bd.append(ember);
  }
  bd.append(h('div', { class: 'bd-vignette' }));
}

// ============================================================
// Scale the fixed 1280x800 stage into the viewport.
// ============================================================
export function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  stage().style.transform = `translate(-50%, -50%) scale(${scale})`;
}

// ============================================================
// Small shared pieces
// ============================================================
export function rarityClass(rarity) {
  return rarity === 'starter' ? 'starter' : rarity;
}

export function typeLabel(type) {
  return type === 'attack' ? 'Attack' : type === 'skill' ? 'Skill' : 'Power';
}

export function typeGlyph(type) {
  return type === 'attack' ? '⚔' : type === 'skill' ? '🛡' : '✦';
}

/** One card as a 150x210 node. `size` scales a compact version for the deck view. */
export function renderCard(card, opts = {}) {
  const def = cardDef(card.id, card.upgraded);
  const cls = ['card', rarityClass(def.rarity), def.type];
  if (opts.extraClass) cls.push(...opts.extraClass.split(' '));
  const el = h('div', {
    class: cls.join(' '),
    dataset: { uid: String(card.uid) },
  });
  el.append(h('div', { class: 'cost-gem', html: String(def.cost) }));
  el.append(h('div', { class: 'card-name', html: def.name }));
  el.append(h('div', { class: 'card-art', html: def.art }));
  el.append(h('div', { class: 'type-banner', html: `${typeGlyph(def.type)} ${typeLabel(def.type)}` }));
  el.append(h('div', { class: 'card-text', html: def.text }));
  return el;
}

export function renderTinyCard(card) {
  const wrap = h('div', { class: 'deck-view-card' });
  wrap.append(renderCard(card));
  return wrap;
}

// ============================================================
// Top bar
// ============================================================
export function renderTopBar(ctx, opts = {}) {
  const run = ctx.run;
  const hpPct = Math.max(0, Math.min(1, run.hp / run.maxHp)) * 100;
  const bar = h('div', { class: 'topbar' });
  bar.append(h('div', {
    class: 'brand',
    html: `🔥 Ember Archive <small>${opts.tag ?? ACT_NAMES[run.act - 1] ?? ''}</small>`,
  }));
  const hpWrap = h('div', { class: 'hp-wrap' });
  hpWrap.append(h('span', { class: 'hp-heart', html: '❤️' }));
  const hpBar = h('div', { class: 'hp-bar' });
  hpBar.append(h('div', { class: `hp-fill${hpPct < 30 ? ' low' : ''}`, style: { width: `${hpPct}%` } }));
  hpBar.append(h('div', { class: 'hp-text', html: `${run.hp} / ${run.maxHp}` }));
  hpWrap.append(hpBar);
  bar.append(hpWrap);
  bar.append(h('div', { class: 'stat gold', html: `<span class="ic">🪙</span>${run.gold}` }));
  bar.append(h('div', { class: 'stat floor', html: `<span class="ic">🗼</span>Floor ${run.floor} · Act ${run.act}/2` }));
  bar.append(h('div', { class: 'spacer' }));

  const relicWrap = h('div', { class: 'relics' });
  if (run.relics.length === 0) {
    relicWrap.append(h('div', { class: 'relic empty', html: '—' }));
  }
  for (const id of run.relics) {
    const relic = RELICS[id];
    const node = h('div', { class: 'relic', html: relic.art });
    node.append(h('div', { class: 'tip', html: `<b>${relic.name}</b>${relic.text}` }));
    relicWrap.append(node);
  }
  bar.append(relicWrap);

  bar.append(h('button', { class: 'tbtn', onclick: () => ctx.openDeck(), html: `<span>📚</span>Deck ${ctx.deckSize()}` }));
  bar.append(h('button', { class: 'tbtn icon', title: 'View map (M)', onclick: () => ctx.toggleMap(), html: '🗺️' }));
  bar.append(h('button', { class: 'tbtn icon', title: ctx.muted ? 'Unmute' : 'Mute', onclick: () => ctx.toggleMute(), html: ctx.muted ? '🔇' : '🔊' }));
  bar.append(h('button', { class: 'tbtn icon', title: 'Help (?)', onclick: () => ctx.openHelp(), html: '❓' }));
  return bar;
}

// ============================================================
// Title screen
// ============================================================
export function renderTitle(ctx) {
  app().innerHTML = '';
  const screen = h('div', { class: 'screen title-screen' });
  const card = h('div', { class: 'title-card' });

  const left = h('div', { class: 'title-left' });
  left.append(h('div', { class: 'logo-mark', html: '🏮' }));
  left.append(h('h1', { class: 'game-title', html: 'Ember Archive' }));
  left.append(h('div', { class: 'game-sub', html: 'A lantern-keeper climbs the burning tower' }));
  left.append(h('p', {
    class: 'title-tag',
    html: 'Living books and ash spirits guard a library set alight. Climb its floors, gather ember-spells, and burn your way to the Pyre Warden at the top.',
  }));
  left.append(h('button', { class: 'big-btn', onclick: () => { sfx('click'); ctx.beginRun(); }, html: '🔥 Begin the Climb' }));
  left.append(h('div', { class: 'title-seed', html: `Seed <b>${ctx.pendingSeed}</b>` }));

  const right = h('div', { class: 'howto' });
  right.append(h('h3', { html: 'How to Play' }));
  const ul = h('ul');
  const rows = [
    ['1-9', 'Select & play a hand card. Click a card, then an enemy for attacks.'],
    ['E / ␣', 'End your turn. Enemies act on their telegraphed intent.'],
    ['M', 'Toggle the tower map. Escape closes any overlay.'],
    ['🗺️', 'Climb the map: battles, elites, rests, shops and events up to the boss.'],
    ['🛡 🔥', 'Block absorbs damage. Fire (Burn) lingers; upgrade cards at rests.'],
  ];
  for (const [k, text] of rows) {
    ul.append(h('li', null, [h('span', { class: 'k', html: k }), h('span', { html: text })]));
  }
  right.append(ul);

  card.append(left, right);
  screen.append(card);
  app().append(screen);
}

// ============================================================
// Map screen
// ============================================================
export function renderMap(ctx, opts = {}) {
  app().innerHTML = '';
  app().append(buildMapScreen(ctx, opts));
}

/** Render a self-contained map screen into an arbitrary element (used by the in-combat map overlay). */
export function renderMapInto(container, ctx, opts = {}) {
  container.innerHTML = '';
  container.append(buildMapScreen(ctx, { ...opts, embedded: true }));
}

function buildMapScreen(ctx, opts) {
  const run = ctx.run;
  const screen = h('div', { class: 'screen map-screen' });

  const head = h('div', { class: 'map-head' });
  const titleRow = h('div', { class: 'map-title-row' }, [
    h('h2', { html: '🗼 The Tower Map' }),
    h('div', { class: 'act-badge', html: `<b>${ACT_NAMES[run.act - 1] ?? 'The Tower'}</b>Act ${run.act} of 2` }),
  ]);
  head.append(titleRow);
  head.append(h('p', { html: opts.prompt ?? 'Choose your next room — paths glow teal where you may climb.' }));
  const legend = h('div', { class: 'map-legend' });
  for (const [, meta] of Object.entries(ROOM_META)) {
    legend.append(h('div', { class: 'lg' }, [
      h('span', { class: 'dot', style: { background: meta.tint } }),
      h('span', { html: meta.label }),
    ]));
  }
  head.append(legend);
  head.append(h('div', { class: 'map-hint', html: '<b class="teal">teal glow</b> = available next &nbsp;·&nbsp; <b class="gold">gold trail</b> = visited ✓ &nbsp;·&nbsp; <b>◆</b> you are here &nbsp;·&nbsp; climb to the boss' }));
  screen.append(head);

  const wrap = h('div', { class: 'map-wrap' });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'map-svg');
  // viewBox matches the map-wrap's fixed 1280x584 box, so 1 user unit == 1 CSS pixel and lines
  // align exactly with the absolutely-positioned nodes
  svg.setAttribute('viewBox', '0 0 1280 584');
  svg.setAttribute('preserveAspectRatio', 'none');
  wrap.append(svg);

  const avail = availableNodes(run.map, run.currentNode);
  const visitedSet = new Set(run.visited);

  // edges
  for (const node of run.map.nodes) {
    for (const targetId of node.edgesOut) {
      const to = run.map.nodes.find((n) => n.id === targetId);
      if (!to) continue;
      // available: an edge leaving the current node (or a start edge) to a glowing next node
      const isAvailableEdge = avail.includes(to.id) && (node.id === run.currentNode || run.currentNode === null);
      // visited trail: both ends walked already
      const isVisitedEdge = visitedSet.has(node.id) && visitedSet.has(to.id) &&
        Math.abs(run.visited.indexOf(node.id) - run.visited.indexOf(to.id)) === 1;
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      path.setAttribute('x1', String(node.x));
      path.setAttribute('y1', String(node.y));
      path.setAttribute('x2', String(to.x));
      path.setAttribute('y2', String(to.y));
      path.setAttribute('stroke-linecap', 'round');
      if (isAvailableEdge) {
        path.setAttribute('stroke', '#5fd6cc');
        path.setAttribute('stroke-width', '3.4');
        path.setAttribute('stroke-dasharray', '7 6');
      } else if (isVisitedEdge) {
        path.setAttribute('stroke', 'rgba(217,178,90,0.65)');
        path.setAttribute('stroke-width', '3');
        path.setAttribute('stroke-dasharray', '2 5');
      } else {
        path.setAttribute('stroke', 'rgba(120,128,148,0.34)');
        path.setAttribute('stroke-width', '2.2');
      }
      svg.append(path);
    }
  }

  // nodes
  for (const node of run.map.nodes) {
    const meta = ROOM_META[node.type];
    const isCurrent = node.id === run.currentNode;
    const isVisited = visitedSet.has(node.id) && !isCurrent;
    const isAvailable = avail.includes(node.id);
    const cls = ['mnode'];
    if (node.type === 'boss') cls.push('boss');
    if (isCurrent) cls.push('current');
    else if (isVisited) cls.push('visited');
    if (isAvailable) cls.push('available');
    const nodeEl = h('div', {
      class: cls.join(' '),
      style: { left: `${node.x}px`, top: `${node.y}px` },
      title: meta.label,
    });
    const disc = h('div', { class: 'disc', html: meta.art });
    disc.style.borderColor = isAvailable ? '' : '';
    nodeEl.append(disc);
    nodeEl.append(h('div', { class: 'mlabel', html: meta.label }));
    if (isAvailable) {
      nodeEl.addEventListener('click', () => { sfx('click'); ctx.enterNode(node.id); });
    }
    wrap.append(nodeEl);
  }

  screen.append(wrap);
  if (opts.embedded) {
    screen.style.paddingTop = '4px';
    return screen;
  }
  if (ctx.inCombat) {
    screen.append(h('button', {
      class: 'tbtn', style: { position: 'absolute', right: '20px', top: '16px', zIndex: '30' },
      onclick: () => ctx.closeMap(), html: '✕ Back to Battle',
    }));
  }
  return screen;
}

// ============================================================
// Combat screen
// ============================================================
export function renderCombat(ctx) {
  app().innerHTML = '';
  const screen = h('div', { class: 'screen combat-screen' });
  screen.append(renderTopBar(ctx, { tag: `${ACT_NAMES[ctx.run.act - 1]}` }));
  const field = h('div', { class: 'battlefield' });
  field.id = 'battlefield';
  screen.append(field);

  field.append(h('div', { class: 'turn-banner', id: 'turn-banner', html: 'Your Turn' }));

  // player zone
  const pz = h('div', { class: 'player-zone', id: 'player-zone' });
  const keeper = h('div', { class: 'keeper' });
  keeper.append(h('div', { class: 'lantern-glow' }));
  keeper.append(document.createTextNode('🧙'));
  pz.append(keeper);
  pz.append(h('div', { class: 'pedestal' }));
  pz.append(h('div', { class: 'keeper-name', html: 'The Lantern-Keeper' }));
  const pBlock = h('div', { id: 'player-block', style: { marginTop: '6px', minHeight: '26px' } });
  pz.append(pBlock);
  const pHp = h('div', { class: 'hp-bar player-hp' });
  pHp.append(h('div', { class: 'hp-fill', id: 'player-hp-fill' }));
  pHp.append(h('div', { class: 'hp-text', id: 'player-hp-text' }));
  pz.append(pHp);
  field.append(pz);

  // combat log lives in the battlefield, bottom-left above the energy panel
  field.append(h('div', { class: 'log-box', id: 'log-box' }));

  // enemy zone
  const ez = h('div', { class: 'enemy-zone', id: 'enemy-zone' });
  field.append(ez);

  // energy panel: big and clear, above/left of the piles
  const energyPanel = h('div', { class: 'energy-panel', id: 'energy-panel' });
  energyPanel.append(h('div', { class: 'energy-orb-row', id: 'energy-row' }));
  energyPanel.append(h('div', { class: 'energy-label', id: 'energy-label' }));

  // hand area
  const handArea = h('div', { class: 'hand-area', id: 'hand-area' });
  handArea.append(h('div', { class: 'hand', id: 'hand' }));
  handArea.append(energyPanel);
  const drawPile = h('div', { class: 'pile draw', id: 'draw-pile' });
  drawPile.append(h('div', { class: 'stack' }));
  drawPile.append(h('div', { class: 'picon', html: '🂠' }));
  drawPile.append(h('div', { class: 'pcount', id: 'draw-count' }));
  drawPile.append(h('div', { class: 'plabel', html: 'Draw' }));
  handArea.append(drawPile);

  const discardPile = h('div', { class: 'pile discard', id: 'discard-pile' });
  discardPile.append(h('div', { class: 'picon', html: '🗂️' }));
  discardPile.append(h('div', { class: 'pcount', id: 'discard-count' }));
  discardPile.append(h('div', { class: 'plabel', html: 'Discard' }));
  handArea.append(discardPile);

  const exhaustPile = h('div', { class: 'pile exhaust', id: 'exhaust-pile' });
  exhaustPile.append(h('div', { class: 'picon', html: '💨' }));
  exhaustPile.append(h('div', { class: 'pcount', id: 'exhaust-count' }));
  exhaustPile.append(h('div', { class: 'plabel', html: 'Exhaust' }));
  handArea.append(exhaustPile);

  const endBtn = h('button', { class: 'end-turn', id: 'end-turn', onclick: () => ctx.endTurn() }, [
    h('span', { html: 'End Turn' }),
    h('small', { html: 'E / Space' }),
  ]);
  handArea.append(endBtn);

  const hint = h('div', { class: 'controls-hint', html: '<kbd>1</kbd>–<kbd>9</kbd> card &nbsp; <kbd>E</kbd>/<kbd>Space</kbd> end turn &nbsp; <kbd>M</kbd> map &nbsp; <kbd>Esc</kbd> close' });
  handArea.append(hint);
  // the hand area anchors to the stage bottom (sibling of the battlefield), so it fills 800px
  screen.append(handArea);

  app().append(screen);
  updateCombat(ctx);
}

/** Repaint dynamic combat DOM from ctx.combat. Handled as full enemy/hand re-render for simplicity. */
export function updateCombat(ctx) {
  const combat = ctx.combat;
  if (!combat) return;
  const run = ctx.run;
  const field = document.getElementById('battlefield');
  if (!field) return;

  // enemies
  const ez = document.getElementById('enemy-zone');
  if (ez) {
    ez.innerHTML = '';
    for (const en of combat.enemies) {
      const cls = ['enemy', en.size];
      if (!en.alive) cls.push('dead');
      const node = h('div', { class: cls.join(' '), dataset: { uid: String(en.uid) } });
      const intent = en.alive ? en.intent : null;
      if (intent) {
        node.append(renderIntentPill(combat, en, intent));
      }
      const body = h('div', { class: `body${en.flash ? ' hit' : ''}`, html: en.art });
      node.append(body);
      if (en.block > 0) {
        node.append(h('div', { class: 'block-chip', html: `🛡 ${en.block}` }));
      }
      node.append(h('div', { class: 'pedestal' }));
      node.append(h('div', { class: 'nameplate', html: en.name }));
      const hpRow = h('div', { class: 'hp-row' });
      const hpBar = h('div', { class: 'hp-bar' });
      const pct = Math.max(0, en.hp / en.maxHp) * 100;
      hpBar.append(h('div', { class: `hp-fill${pct < 30 ? ' low' : ''}`, style: { width: `${pct}%` } }));
      hpBar.append(h('div', { class: 'hp-text', html: `${en.hp}/${en.maxHp}` }));
      hpRow.append(hpBar);
      node.append(hpRow);
      node.append(renderStatusChips(en.statuses, true));
      if (en.alive && combat.phase === 'player' && ctx.selectedCard && combatLib.cardTargets(combat, ctx.selectedCard).includes(en.uid)) {
        node.classList.add('targetable');
        node.addEventListener('click', () => ctx.chooseTarget(en.uid));
      }
      ez.append(node);
    }
  }

  // player status / energy
  const pBlock = document.getElementById('player-block');
  if (pBlock) {
    pBlock.innerHTML = '';
    if (combat.player.block > 0) pBlock.append(h('span', { class: 'block-chip', html: `🛡 ${combat.player.block}` }));
  }
  const pStatus = document.getElementById('player-status');
  if (pStatus) pStatus.remove();
  const playerStatusChips = renderStatusChips(combat.player.statuses, false);
  playerStatusChips.id = 'player-status';
  const pz = document.getElementById('player-zone');
  if (pz) pz.append(playerStatusChips);

  const hpFill = document.getElementById('player-hp-fill');
  const hpText = document.getElementById('player-hp-text');
  const hpPct = Math.max(0, run.hp / run.maxHp) * 100;
  if (hpFill) { hpFill.style.width = `${hpPct}%`; hpFill.classList.toggle('low', hpPct < 30); }
  if (hpText) hpText.textContent = `${run.hp} / ${run.maxHp}`;

  const energyRow = document.getElementById('energy-row');
  if (energyRow) {
    energyRow.innerHTML = '';
    const total = Math.max(combat.player.maxEnergy, combat.player.energy);
    for (let i = 0; i < total; i += 1) {
      const filled = i < combat.player.energy;
      energyRow.append(h('div', { class: `orb${filled ? '' : ' spent'}${i >= combat.player.maxEnergy ? ' extra' : ''}` }));
    }
  }
  const energyLabel = document.getElementById('energy-label');
  if (energyLabel) energyLabel.innerHTML = `<b>${combat.player.energy}</b> / ${combat.player.maxEnergy} ENERGY`;

  const banner = document.getElementById('turn-banner');
  if (banner) banner.textContent = combat.phase === 'enemy' ? 'Enemy Turn' : combat.phase === 'player' ? `Turn ${combat.turn}` : combat.phase === 'won' ? 'Victory' : 'Defeated';
  const logBox = document.getElementById('log-box');
  if (logBox) {
    logBox.innerHTML = '';
    for (const line of combat.log.slice(0, 2)) logBox.append(h('div', { html: line }));
  }

  // piles counts
  const deck = run.deck;
  const dc = document.getElementById('draw-count');
  if (dc) dc.textContent = String(deck.drawPile.length);
  const xc = document.getElementById('discard-count');
  if (xc) xc.textContent = String(deck.discardPile.length);
  const ec = document.getElementById('exhaust-count');
  if (ec) ec.textContent = String(deck.exhaustPile.length);

  // hand
  renderHand(ctx);
  const endBtn = document.getElementById('end-turn');
  if (endBtn) endBtn.classList.toggle('disabled', combat.phase !== 'player');

  // top bar refresh (hp/gold might have changed)
  updateTopBar(ctx);
}

function renderIntentPill(combat, en, intent) {
  const glyphs = { attack: '⚔', defend: '🛡', buff: '▲', debuff: '✦', multi: '⚔' };
  const cls = ['intent-pill', intent.kind === 'multi' ? 'attack' : intent.kind];
  let label;
  switch (intent.kind) {
    case 'attack': {
      const dmg = combatLib.intentDamagePreview(combat, en);
      label = `Attack ${dmg}`;
      break;
    }
    case 'multi':
      label = `Attack ${combatLib.intentDamagePreview(combat, en)}×${intent.times || 2}`;
      break;
    case 'defend':
      label = `Guard ${intent.value || 5}`;
      break;
    case 'buff':
      label = intent.text || 'Buff';
      break;
    case 'debuff':
      label = intent.text || 'Hex';
      break;
    default:
      label = '???';
  }
  return h('div', { class: cls.join(' ') }, [
    h('span', { class: 'ig', html: glyphs[intent.kind] || '✦' }),
    h('span', { html: label }),
  ]);
}

export function renderStatusChips(statuses, isEnemy) {
  const wrap = h('div', { class: 'status-chips' });
  const meta = combatLib.STATUS_META;
  for (const [key, val] of Object.entries(statuses)) {
    if (!val) continue;
    const m = meta[key];
    if (!m) continue;
    const cls = ['sc'];
    if (!m.good) cls.push('bad');
    wrap.append(h('span', { class: cls.join(' '), title: `${m.label} ${val}` }, [
      h('span', { class: 'sc-ic', html: m.art }),
      h('span', { html: `${m.label} ${val}` }),
    ]));
  }
  return wrap;
}

function renderHand(ctx) {
  const hand = document.getElementById('hand');
  if (!hand) return;
  const deck = ctx.run.deck;
  const combat = ctx.combat;
  hand.innerHTML = '';
  const n = deck.hand.length;
  const regionW = 684;
  const cardW = 132;
  // spacing shrinks with hand size but never below a readable gap; cards never leave the region
  const spacing = n > 1 ? Math.min(cardW - 6, (regionW - cardW) / (n - 1)) : 0;
  const totalW = cardW + spacing * (n - 1);
  const startX = Math.max(0, (regionW - totalW) / 2);
  const mid = (n - 1) / 2;
  deck.hand.forEach((card, i) => {
    const def = cardDef(card.id, card.upgraded);
    const playable = combat.phase === 'player' && combat.player.energy >= def.cost;
    const el = renderCard(card, { extraClass: `${playable ? 'playable' : 'unplayable'}${ctx.selectedCard === card ? ' selected' : ''}` });
    const x = startX + i * spacing;
    const lift = Math.abs(i - mid) * 5;
    const rot = (i - mid) * 1.6;
    el.style.left = `${x}px`;
    el.style.bottom = `${-lift}px`;
    el.style.transform = `rotate(${rot}deg)`;
    el.style.zIndex = String(10 + i);
    el.append(h('div', { class: 'key-hint', html: String(i + 1) }));
    el.addEventListener('click', () => ctx.clickCard(card));
    el.addEventListener('mouseenter', () => { if (playable) el.style.zIndex = '40'; });
    el.addEventListener('mouseleave', () => { el.style.zIndex = String(10 + i); });
    if (ctx.selectedCard && combatLib.cardTargets(combat, ctx.selectedCard).length > 0 && ctx.selectedCard === card) {
      el.classList.add('targetable');
    }
    hand.append(el);
  });
}

export function updateTopBar(ctx) {
  const bar = document.querySelector('.topbar');
  if (!bar) return;
  const fresh = renderTopBar(ctx, { tag: ACT_NAMES[ctx.run.act - 1] });
  bar.replaceWith(fresh);
}

// ============================================================
// Reward screen
// ============================================================
export function renderReward(ctx, opts = {}) {
  app().innerHTML = '';
  const screen = h('div', { class: 'screen reward-screen' });
  screen.append(renderTopBar(ctx, { tag: ACT_NAMES[ctx.run.act - 1] }));
  const inner = h('div', { class: 'reward-inner' });
  screen.append(inner);
  inner.append(h('div', { class: 'reward-title', html: opts.title ?? '⚔ The Page Falls' }));
  inner.append(h('div', { class: 'reward-sub', html: opts.sub ?? 'Add one spell to your deck.' }));
  const row = h('div', { class: 'reward-row' });
  const rewards = ctx.rewardCards;
  for (const id of rewards) {
    const card = { uid: -1, id, upgraded: false };
    const wrap = h('div', { class: 'reward-card', dataset: { id } });
    const el = renderCard(card);
    el.addEventListener('click', () => { sfx('upgrade'); ctx.chooseReward(id); });
    wrap.append(el);
    row.append(wrap);
  }
  inner.append(row);
  const btns = h('div', { class: 'btn-row' });
  btns.append(h('button', { class: 'btn-secondary', onclick: () => { sfx('click'); ctx.skipReward(); }, html: 'Skip →' }));
  inner.append(btns);
  app().append(screen);
}

// ============================================================
// Rest screen
// ============================================================
export function renderRest(ctx) {
  app().innerHTML = '';
  const screen = h('div', { class: 'screen rest-screen' });
  const run = ctx.run;
  screen.append(h('div', { class: 'rest-title', html: 'A Warm Nook' }));
  screen.append(h('div', { class: 'rest-campfire', html: '🔥' }));
  const healAmt = Math.round(run.maxHp * 0.3) + (state.hasRelic(run, 'pyreCoal') ? 10 : 0);
  screen.append(h('div', { class: 'rest-sub', html: `A banked fire in a collapsed reading room. Tend it, or study a page by its light.<br>HP ${run.hp}/${run.maxHp}.` }));
  const choices = h('div', { class: 'choice-cards' });
  const healBtn = h('div', { class: 'choice-btn', onclick: () => { sfx('heal'); ctx.doRest('heal', healAmt); } }, [
    h('span', { class: 'cb-ic', html: '❤️' }),
    h('div', { class: 'cb-title', html: 'Mend' }),
    h('div', { class: 'cb-desc', html: `Heal ${healAmt} HP${state.hasRelic(run, 'pyreCoal') ? ' (Pyre Coal +10)' : ''}.` }),
  ]);
  const upBtn = h('div', { class: 'choice-btn', onclick: () => { sfx('click'); ctx.openUpgrade(); } }, [
    h('span', { class: 'cb-ic', html: '⚗️' }),
    h('div', { class: 'cb-title', html: 'Study' }),
    h('div', { class: 'cb-desc', html: 'Upgrade one card in your deck (+).' }),
  ]);
  choices.append(healBtn, upBtn);
  screen.append(choices);
  app().append(screen);
}

// ============================================================
// Shop screen
// ============================================================
export function renderShop(ctx) {
  app().innerHTML = '';
  const run = ctx.run;
  const shop = ctx.shop;
  const screen = h('div', { class: 'screen shop-screen' });
  screen.append(renderTopBar(ctx, { tag: ACT_NAMES[run.act - 1] }));
  const head = h('div', { class: 'shop-head' });
  head.append(h('h2', { html: '🪙 The Ash Peddler' }));
  head.append(h('p', { html: 'A hooded merchant trades in unsold spells and salvaged relics.' }));
  screen.append(head);

  const body = h('div', { class: 'shop-body' });

  const cardSection = h('div', null, [h('div', { class: 'shop-section-title', html: 'Spells for sale' })]);
  const cardRow = h('div', { class: 'shop-cards' });
  shop.cards.forEach((entry, idx) => {
    const wrap = h('div', { class: 'shop-card' });
    const el = renderCard({ uid: -1, id: entry.id, upgraded: false });
    wrap.append(el);
    if (entry.sold) {
      wrap.append(h('div', { class: 'price-tag sold', html: 'Sold ✓' }));
    } else {
      const can = run.gold >= entry.price;
      wrap.append(h('div', { class: `price-tag${can ? '' : ' too-poor'}`, onclick: () => ctx.buyCard(idx), html: `🪙 ${entry.price}` }));
    }
    cardRow.append(wrap);
  });
  cardSection.append(cardRow);
  body.append(cardSection);

  const side = h('div', { class: 'shop-side' });
  if (shop.relic && !shop.relic.sold) {
    const r = RELICS[shop.relic.id];
    const canAfford = run.gold >= shop.relic.price;
    side.append(h('div', { class: 'shop-item' }, [
      h('div', { class: 'si-ic', html: r.art }),
      h('div', null, [h('div', { class: 'si-name', html: r.name }), h('div', { class: 'si-desc', html: r.text })]),
      h('div', { class: `price-tag${canAfford ? '' : ' too-poor'}`, onclick: () => ctx.buyRelic(), html: `🪙 ${shop.relic.price}` }),
    ]));
  }
  if (shop.heal && !shop.heal.sold) {
    const can = run.gold >= shop.heal.price && run.hp < run.maxHp;
    side.append(h('div', { class: 'shop-item' }, [
      h('div', { class: 'si-ic', html: '🍵' }),
      h('div', null, [h('div', { class: 'si-name', html: 'Tonic' }), h('div', { class: 'si-desc', html: `Heal ${shop.heal.amount} HP.` })]),
      h('div', { class: `price-tag${can ? '' : ' too-poor'}`, onclick: () => ctx.buyHeal(), html: `🪙 ${shop.heal.price}` }),
    ]));
  }
  if (shop.remove && !shop.remove.sold) {
    const can = run.gold >= shop.remove.price;
    side.append(h('div', { class: 'shop-item' }, [
      h('div', { class: 'si-ic', html: '✂️' }),
      h('div', null, [h('div', { class: 'si-name', html: 'Unbind a Page' }), h('div', { class: 'si-desc', html: 'Remove a card from your deck.' })]),
      h('div', { class: `price-tag${can ? '' : ' too-poor'}`, onclick: () => ctx.openRemove(), html: `🪙 ${shop.remove.price}` }),
    ]));
  }
  body.append(side);
  screen.append(body);
  const btns = h('div', { style: { textAlign: 'center', paddingBottom: '18px' } });
  btns.append(h('button', { class: 'btn-secondary', onclick: () => { sfx('click'); ctx.leaveRoom(); }, html: 'Leave the shop →' }));
  screen.append(btns);
  app().append(screen);
}

// ============================================================
// Event screen
// ============================================================
export function renderEvent(ctx) {
  app().innerHTML = '';
  const ev = EVENTS[ctx.eventId];
  const screen = h('div', { class: 'screen event-screen' });
  const card = h('div', { class: 'event-card' });
  card.append(h('div', { class: 'event-art', html: ev.art }));
  card.append(h('div', { class: 'event-title', html: ev.title }));
  card.append(h('div', { class: 'event-text', html: ev.text }));
  const opts = h('div', { class: 'event-options' });
  ev.options.forEach((opt, i) => {
    opts.append(h('div', { class: 'event-opt', onclick: () => { sfx('click'); ctx.chooseEventOption(i); }, html: opt.label }));
  });
  card.append(opts);
  screen.append(card);
  app().append(screen);
}

// ============================================================
// End screens
// ============================================================
export function renderEnd(ctx) {
  app().innerHTML = '';
  const run = ctx.run;
  const won = run.won;
  const screen = h('div', { class: 'screen end-screen' });
  screen.append(h('div', { class: 'end-art', html: won ? '🏆' : '💀' }));
  screen.append(h('div', { class: `end-big ${won ? 'end-victory' : 'end-dead'}`, html: won ? 'The Tower is Yours' : 'Ashes to Ashes' }));
  screen.append(h('div', { class: 'end-sub', html: won
    ? 'You climbed the burning archive and bested its wardens. The flame endures.'
    : 'Your lantern gutters out among the shelves. The archive keeps its secrets.' }));
  const stats = h('div', { class: 'end-stats' });
  const add = (val, label) => stats.append(h('div', { class: 'end-stat' }, [h('b', { html: String(val) }), h('span', { html: label })]));
  add(run.floor, 'Floor');
  add(run.gold, 'Gold left');
  add(run.deck.drawPile.length + run.deck.discardPile.length + run.deck.hand.length, 'Cards');
  add(run.relics.length, 'Relics');
  screen.append(stats);
  const btns = h('div', { class: 'btn-row' });
  btns.append(h('button', { class: 'big-btn', onclick: () => { sfx('click'); ctx.beginRun(); }, html: '🔥 Climb Again' }));
  btns.append(h('button', { class: 'btn-secondary', onclick: () => { sfx('click'); ctx.toTitle(); }, html: 'Title' }));
  screen.append(btns);
  screen.append(h('div', { class: 'title-seed', style: { marginTop: '16px' }, html: `Run seed <b>${run.seed}</b>` }));
  app().append(screen);
}

// ============================================================
// Overlays: deck view, upgrade picker, remove picker, help
// ============================================================
export function renderCardGridOverlay(ctx, title, sub, cards, onPick, opts = {}) {
  const overlay = h('div', { class: 'overlay', onclick: (e) => { if (e.target === overlay) ctx.closeOverlay(); } });
  const panel = h('div', { class: 'panel', style: { position: 'relative' } });
  panel.append(h('h2', { html: title }));
  panel.append(h('div', { class: 'panel-sub', html: sub }));
  panel.append(h('button', { class: 'btn-secondary panel-close', onclick: () => ctx.closeOverlay(), html: '✕' }));
  const grid = h('div', { class: 'card-grid' });
  if (cards.length === 0) {
    grid.append(h('div', { class: 'panel-sub', html: opts.empty ?? 'Nothing here.' }));
  }
  for (const card of cards) {
    // a compact fixed-size wrapper keeps every grid row fully visible and scrolls as a whole
    const wrap = h('div', { class: 'deck-view-card' });
    const node = renderCard(card, { extraClass: onPick ? 'clickable' : '' });
    wrap.append(node);
    if (onPick) {
      node.style.cursor = 'pointer';
      wrap.style.cursor = 'pointer';
      wrap.addEventListener('click', () => onPick(card));
    }
    grid.append(wrap);
  }
  panel.append(grid);
  overlay.append(panel);
  document.body.querySelector('#toast-layer').append(overlay);
  return overlay;
}

export function renderHelp(ctx) {
  const overlay = h('div', { class: 'overlay', onclick: (e) => { if (e.target === overlay) ctx.closeOverlay(); } });
  const panel = h('div', { class: 'panel', style: { position: 'relative', width: '720px' } });
  panel.append(h('h2', { html: 'How to Play Ember Archive' }));
  panel.append(h('button', { class: 'btn-secondary panel-close', onclick: () => ctx.closeOverlay(), html: '✕' }));
  const body = h('div', { style: { fontSize: '13.5px', lineHeight: '1.6', color: '#cfd3dd' } });
  body.innerHTML = `
    <p>You are the Lantern-Keeper climbing a burning library tower. Each floor is a room on the map; climb to the boss at the top.</p>
    <p><b style="color:#6fd6cc">Combat</b> is turn-based. You have <b style="color:#f4a541">Ember</b> (energy) each turn. Click a card to select it, then click an enemy if it targets one, or press <kbd>1</kbd>–<kbd>9</kbd>. Enemies show their next move as an intent: <b>⚔ Attack</b>, <b>🛡 Guard</b>, <b>✦ Hex</b>. End your turn with <kbd>E</kbd> or <kbd>Space</kbd>.</p>
    <p><b style="color:#6fd6cc">Statuses:</b> <b>Block</b> (🛡 teal) absorbs damage and resets each turn. <b>Burn</b> (🔥) deals damage at the enemy's turn. <b>Weak</b> cuts attack damage 25%, <b>Vulnerable</b> raises damage taken 50%, <b>Frail</b> cuts Block gained. <b>Strength</b> adds damage.</p>
    <p><b style="color:#6fd6cc">The Map</b> branches: Battle, Elite (harder, relic reward), Rest (heal or upgrade a card), Shop (spend gold), Event (a choice), and the Boss.</p>
    <p><b style="color:#6fd6cc">Controls:</b> <kbd>1</kbd>–<kbd>9</kbd> play cards · <kbd>E</kbd>/<kbd>Space</kbd> end turn · <kbd>M</kbd> toggle map · <kbd>Esc</kbd> close overlays · mouse for everything.</p>
  `;
  panel.append(body);
  overlay.append(panel);
  document.body.querySelector('#toast-layer').append(overlay);
  return overlay;
}

export function clearOverlays() {
  document.querySelectorAll('#toast-layer .overlay').forEach((n) => n.remove());
}

export function toast(message) {
  const layer = document.getElementById('toast-layer');
  if (!layer) return;
  const existing = layer.querySelector('.toast');
  if (existing) existing.remove();
  const el = h('div', { class: 'toast', html: message });
  layer.append(el);
  setTimeout(() => el.remove(), 2200);
}

export function floatDamageAt(targetEl, text, cls = '') {
  if (!targetEl) return;
  const stageEl = stage();
  const rect = targetEl.getBoundingClientRect();
  const stageRect = stageEl.getBoundingClientRect();
  const scale = stageRect.width / 1280;
  const left = (rect.left - stageRect.left + rect.width / 2) / scale;
  const top = (rect.top - stageRect.top) / scale;
  const el = h('div', { class: `float-dmg ${cls}`, style: { left: `${left}px`, top: `${top}px` }, html: text });
  stageEl.append(el);
  setTimeout(() => el.remove(), 950);
}

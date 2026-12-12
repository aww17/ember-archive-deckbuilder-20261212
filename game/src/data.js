// All authored content: cards, relics, the enemy library, the map's room labels and the events.
// Pure data plus a few pure helpers, so combat and map modules can import it without cycles.

export const STARTER_DECK = [
  'strike', 'strike', 'strike', 'strike', 'strike',
  'guard', 'guard', 'guard', 'guard',
  'kindle',
];

// ---------------------------------------------------------------------------
// Cards. cost/type/rarity drive the frame, banner and gem. `art` is the emoji glyph scene.
// `text` is the printed rules; `play` is resolved in combat.js by card id.
// ---------------------------------------------------------------------------
export const CARDS = {
  // ---- starter ----
  strike: { name: 'Ember Jab', cost: 1, type: 'attack', rarity: 'starter', art: '✴️', text: 'Deal 6 damage.', flavor: 'A quick toss of sparks.' },
  guard: { name: 'Ward', cost: 1, type: 'skill', rarity: 'starter', art: '🛡️', text: 'Gain 5 Block.', flavor: 'The keeper\'s steady hand.' },
  kindle: { name: 'Kindle', cost: 1, type: 'skill', rarity: 'starter', art: '🔥', text: 'Draw 1 card. Gain 1 Ember.', flavor: 'Feed the wick, feed the mind.' },

  // ---- common ----
  sparkfling: { name: 'Sparkfling', cost: 0, type: 'attack', rarity: 'common', art: '✨', text: 'Deal 3 damage. Draw 1 card.', flavor: 'A crackle for every page.' },
  cinderlash: { name: 'Cinder Lash', cost: 1, type: 'attack', rarity: 'common', art: '➰', text: 'Deal 8 damage.', flavor: 'Ash whips around the wrist.' },
  ashenVolley: { name: 'Ashen Volley', cost: 2, type: 'attack', rarity: 'common', art: '🏹', text: 'Deal 14 damage.', flavor: 'A hail of burning letters.' },
  gutteringSlash: { name: 'Guttering Slash', cost: 1, type: 'attack', rarity: 'common', art: '🗡️', text: 'Deal 5 damage. Apply 1 Weak.', flavor: 'The flame sputters into their eyes.' },
  flickerGuard: { name: 'Flicker Guard', cost: 1, type: 'skill', rarity: 'common', art: '🕯️', text: 'Gain 6 Block. Draw 1 card.', flavor: 'A lantern between you and the dark.' },
  scald: { name: 'Scald', cost: 1, type: 'attack', rarity: 'common', art: '💧', text: 'Deal 4 damage. Apply 2 Burn.', flavor: 'Boiling ink splashes.' },
  kindleBurst: { name: 'Kindle Burst', cost: 1, type: 'skill', rarity: 'common', art: '💥', text: 'Gain 2 Ember. Exhaust.', flavor: 'Spend a page to burn brighter.' },
  pageTurn: { name: 'Page Turn', cost: 1, type: 'skill', rarity: 'common', art: '📖', text: 'Draw 2 cards.', flavor: 'Skip ahead in the story.' },
  wardOfAsh: { name: 'Ward of Ash', cost: 1, type: 'skill', rarity: 'common', art: '🌫️', text: 'Gain 4 Block. Apply 2 Weak to ALL enemies.', flavor: 'Choking haze blinds them all.' },
  flare: { name: 'Flare', cost: 0, type: 'skill', rarity: 'common', art: '🌟', text: 'Apply 1 Vulnerable to an enemy. Draw 1 card.', flavor: 'A searing mark to aim by.' },

  // ---- uncommon ----
  emberstorm: { name: 'Ember Storm', cost: 2, type: 'attack', rarity: 'uncommon', art: '🌪️', text: 'Deal 6 damage to ALL enemies.', flavor: 'The tower convulses.' },
  rite: { name: 'Rite of Springs', cost: 2, type: 'skill', rarity: 'uncommon', art: '🛐', text: 'Gain 12 Block.', flavor: 'Old shelves hold safe words.' },
  doubleCandle: { name: 'Double Candle', cost: 1, type: 'skill', rarity: 'uncommon', art: '🕯️', text: 'Gain 2 Ember. Draw 1 card. Exhaust.', flavor: 'Two flames, one wick.' },
  pyre: { name: 'Pyre', cost: 2, type: 'attack', rarity: 'uncommon', art: '🪔', text: 'Deal 10 damage. Apply 4 Burn.', flavor: 'Stack the pages and light them.' },
  flickerFlurry: { name: 'Flicker Flurry', cost: 1, type: 'attack', rarity: 'uncommon', art: '🎇', text: 'Deal 3 damage 3 times.', flavor: 'Three sparks, three stings.' },
  lanternPower: { name: 'Lantern Heart', cost: 1, type: 'power', rarity: 'uncommon', art: '🏮', text: 'At the start of each turn, gain 3 Block.', flavor: 'The lantern learns to hold.' },
  infernoAura: { name: 'Inferno Aura', cost: 1, type: 'power', rarity: 'uncommon', art: '🔆', text: 'Whenever you play an Attack, deal 2 damage to ALL enemies.', flavor: 'The air itself smoulders.' },
  quickStudy: { name: 'Quick Study', cost: 1, type: 'power', rarity: 'uncommon', art: '🎓', text: 'Draw 1 extra card at the start of each turn.', flavor: 'Read fast. Burn faster.' },
  wickTithe: { name: 'Wick Tithe', cost: 0, type: 'skill', rarity: 'uncommon', art: '🪙', text: 'Lose 4 HP. Gain 2 Ember. Exhaust.', flavor: 'Pay the flame in blood.' },
  cauterize: { name: 'Cauterize', cost: 1, type: 'skill', rarity: 'uncommon', art: '🩹', text: 'Heal 5 HP. Gain 4 Block. Exhaust.', flavor: 'Seal the wound with heat.' },

  // ---- rare ----
  wildfire: { name: 'Wildfire', cost: 3, type: 'attack', rarity: 'rare', art: '🔥', text: 'Deal 22 damage. Apply 3 Burn.', flavor: 'The whole wing goes up.' },
  ashRebirth: { name: 'Ash Rebirth', cost: 2, type: 'skill', rarity: 'rare', art: '🕊️', text: 'Heal 8 HP. Gain 8 Block. Exhaust.', flavor: 'Rise from your own cinders.' },
  eternalFlame: { name: 'Eternal Flame', cost: 2, type: 'power', rarity: 'rare', art: '♾️', text: 'At the start of each turn, gain 1 Ember.', flavor: 'A fire that refuses to die.' },
  sealedTome: { name: 'Sealed Tome', cost: 2, type: 'skill', rarity: 'rare', art: '📕', text: 'Draw 3 cards. Gain 1 Ember.', flavor: 'Knowledge, unbound at last.' },
  lastPage: { name: 'Last Page', cost: 2, type: 'attack', rarity: 'rare', art: '📜', text: 'Deal 9 damage. If the enemy has Vulnerable, deal 9 more. Exhaust.', flavor: 'End their chapter.' },

  // ---- upgrade-only token ----
  cinderWisp: { name: 'Cinder Wisp', cost: 0, type: 'attack', rarity: 'common', art: '🫧', text: 'Deal 2 damage. Draw 1 card. Exhaust.', flavor: 'A mote that remembers being a page.' },
};

/** Upgrade overlay: id of the upgraded version, printed with a "+". */
export const UPGRADES = {
  strike: { name: 'Ember Jab+', text: 'Deal 9 damage.' },
  guard: { name: 'Ward+', text: 'Gain 8 Block.' },
  kindle: { name: 'Kindle+', text: 'Draw 2 cards. Gain 1 Ember.' },
  sparkfling: { name: 'Sparkfling+', text: 'Deal 5 damage. Draw 1 card.' },
  cinderlash: { name: 'Cinder Lash+', text: 'Deal 11 damage.' },
  ashenVolley: { name: 'Ashen Volley+', text: 'Deal 18 damage.' },
  gutteringSlash: { name: 'Guttering Slash+', text: 'Deal 7 damage. Apply 2 Weak.' },
  flickerGuard: { name: 'Flicker Guard+', text: 'Gain 9 Block. Draw 1 card.' },
  scald: { name: 'Scald+', text: 'Deal 6 damage. Apply 3 Burn.' },
  kindleBurst: { name: 'Kindle Burst+', text: 'Gain 3 Ember. Exhaust.' },
  pageTurn: { name: 'Page Turn+', text: 'Draw 3 cards.' },
  wardOfAsh: { name: 'Ward of Ash+', text: 'Gain 6 Block. Apply 3 Weak to ALL enemies.' },
  flare: { name: 'Flare+', text: 'Apply 2 Vulnerable to an enemy. Draw 1 card.' },
  emberstorm: { name: 'Ember Storm+', text: 'Deal 9 damage to ALL enemies.' },
  rite: { name: 'Rite of Springs+', text: 'Gain 16 Block.' },
  doubleCandle: { name: 'Double Candle+', text: 'Gain 3 Ember. Draw 2 cards. Exhaust.' },
  pyre: { name: 'Pyre+', text: 'Deal 14 damage. Apply 6 Burn.' },
  flickerFlurry: { name: 'Flicker Flurry+', text: 'Deal 4 damage 4 times.' },
  lanternPower: { name: 'Lantern Heart+', text: 'At the start of each turn, gain 5 Block.' },
  infernoAura: { name: 'Inferno Aura+', text: 'Whenever you play an Attack, deal 3 damage to ALL enemies.' },
  quickStudy: { name: 'Quick Study+', text: 'Draw 2 extra cards at the start of each turn.' },
  wickTithe: { name: 'Wick Tithe+', text: 'Lose 3 HP. Gain 2 Ember. Draw 1 card. Exhaust.' },
  cauterize: { name: 'Cauterize+', text: 'Heal 8 HP. Gain 6 Block. Exhaust.' },
  wildfire: { name: 'Wildfire+', text: 'Deal 28 damage. Apply 4 Burn.' },
  ashRebirth: { name: 'Ash Rebirth+', text: 'Heal 12 HP. Gain 12 Block. Exhaust.' },
  eternalFlame: { name: 'Eternal Flame+', text: 'At the start of each turn, gain 2 Ember.' },
  sealedTome: { name: 'Sealed Tome+', text: 'Draw 4 cards. Gain 2 Ember.' },
  lastPage: { name: 'Last Page+', text: 'Deal 12 damage. If the enemy has Vulnerable, deal 12 more. Exhaust.' },
};

export const CARD_POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter' && id !== 'cinderWisp');

export function cardDef(id, upgraded) {
  const base = CARDS[id];
  const up = upgraded ? UPGRADES[id] : null;
  return {
    id,
    cost: base.cost,
    type: base.type,
    rarity: base.rarity,
    art: base.art,
    flavor: base.flavor,
    name: up ? up.name : base.name,
    text: up ? up.text : base.text,
    upgraded: Boolean(upgraded),
  };
}

export const RARITY_LABEL = { starter: 'Starter', common: 'Common', uncommon: 'Uncommon', rare: 'Rare', special: 'Relic' };

// ---------------------------------------------------------------------------
// Relics: passive effects keyed by id, resolved where they matter in combat/run.
// ---------------------------------------------------------------------------
export const RELICS = {
  emberHeart: { name: 'Ember Heart', art: '❤️‍🔥', text: 'Max HP +8. Heal 8 when gained.' },
  brassWick: { name: 'Brass Wick', art: '🕯️', text: 'Start each combat with 1 extra Ember on your first turn.' },
  ashCharm: { name: 'Ash Charm', art: '🧿', text: 'Gain 4 Block at the start of each combat.' },
  inkDagger: { name: 'Ink Dagger', art: '🖋️', text: 'The first Attack each turn deals 3 extra damage.' },
  pageLocket: { name: 'Page Locket', art: '📿', text: 'At the start of each combat, draw 2 extra cards.' },
  glassClock: { name: 'Glass Clock', art: '⏳', text: 'On the first turn of each combat, gain 1 extra Ember.' },
  pyreCoal: { name: 'Pyre Coal', art: '🪨', text: 'Whenever you enter a Rest, heal 10 extra HP.' },
  muteBell: { name: 'Hush Bell', art: '🔔', text: 'Enemies start combat with 3 Burn.' },
  lanternOil: { name: 'Lantern Oil', art: '🧴', text: 'Whenever you gain Block, gain 1 extra Block.' },
  ravenQuill: { name: 'Raven Quill', art: '🪶', text: 'Whenever you play a Power, draw 1 card.' },
};

export const RELIC_POOL = Object.keys(RELICS);

// ---------------------------------------------------------------------------
// Enemies. `acts(round)` returns the next intent; `intent` is shown above the enemy.
// Intents: { kind: 'attack'|'defend'|'buff'|'debuff'|'multi'|'unknown', value?, times?, text }
// ---------------------------------------------------------------------------
export const ENEMIES = {
  moth: { name: 'Moth Larva', art: '🐛', hp: [11, 15], size: 'small' },
  bookworm: { name: 'Bookworm', art: '🐛', hp: [13, 17], size: 'small' },
  candleSlime: { name: 'Candle Slime', art: '🕯️', hp: [14, 18], size: 'small' },
  ashSpirit: { name: 'Ash Spirit', art: '👻', hp: [16, 21], size: 'mid' },
  sourTome: { name: 'Sour Tome', art: '📕', hp: [20, 26], size: 'mid' },
  inkWisp: { name: 'Ink Wisp', art: '🫧', hp: [12, 16], size: 'small' },
  // elites
  archivist: { name: 'The Archivist', art: '🦉', hp: [52, 60], size: 'elite' },
  censor: { name: 'Ash Censor', art: '📯', hp: [46, 54], size: 'elite' },
  // boss
  pyreWarden: { name: 'Pyre Warden', art: '🔥', hp: [120, 120], size: 'boss' },
  hollowIndex: { name: 'The Hollow Index', art: '📚', hp: [140, 140], size: 'boss' },
};

/** Encounter table by row depth within the act (0-based battle rows). */
export function encounterFor(random, kind, act, depth) {
  const add = (id) => ({ defId: id });
  if (kind === 'boss') {
    const boss = act >= 2 ? 'hollowIndex' : 'pyreWarden';
    const extra = act >= 2 ? ['archivist'] : [];
    return [add(boss), ...extra.map(add)];
  }
  if (kind === 'elite') {
    const elites = ['archivist', 'censor'];
    const elite = elites[Math.floor(random() * elites.length)];
    const minion = act >= 2 ? ['ashSpirit', 'inkWisp'] : ['moth', 'bookworm'];
    return [add(elite), add(minion[Math.floor(random() * minion.length)])];
  }
  // normal battles: a small set that scales with act and depth
  const pool = act >= 2
    ? ['ashSpirit', 'sourTome', 'inkWisp', 'candleSlime']
    : ['moth', 'bookworm', 'candleSlime', 'ashSpirit'];
  const count = depth >= 2 ? 2 + Math.floor(random() * 2) : 1 + Math.floor(random() * 2);
  const out = [];
  for (let i = 0; i < count; i += 1) out.push(add(pool[Math.floor(random() * pool.length)]));
  return out;
}

/** Which intent a given enemy will perform on `round` (0-based) — deterministic, no RNG stream use. */
export function enemyIntent(defId, round) {
  const cycle = round % 4;
  switch (defId) {
    case 'moth':
      return cycle === 3
        ? { kind: 'defend', value: 5, text: 'Curl Up' }
        : { kind: 'attack', value: 4 + (cycle % 2) * 2, text: 'Nibble' };
    case 'bookworm':
      return cycle === 2
        ? { kind: 'debuff', text: 'Hex: Weak' }
        : { kind: 'attack', value: 5, text: 'Chew' };
    case 'candleSlime':
      return cycle === 2
        ? { kind: 'defend', value: 6, text: 'Harden' }
        : { kind: 'attack', value: 6, text: 'Drip' };
    case 'inkWisp':
      return cycle === 1
        ? { kind: 'debuff', text: 'Hex: Weak' }
        : { kind: 'attack', value: 3, times: 2, text: 'Splatter' };
    case 'ashSpirit':
      return cycle === 3
        ? { kind: 'buff', value: 2, text: 'Wail: +2 Str' }
        : { kind: 'attack', value: 7, text: 'Grasp' };
    case 'sourTome':
      return cycle === 2
        ? { kind: 'debuff', text: 'Hex: Frail' }
        : { kind: 'attack', value: 9, text: 'Bite' };
    case 'archivist':
      if (cycle === 0) return { kind: 'debuff', text: 'Hex: Weak' };
      if (cycle === 2) return { kind: 'defend', value: 10, text: 'Reorganize' };
      return { kind: 'attack', value: 11, text: 'Catalog Slam' };
    case 'censor':
      if (cycle === 1) return { kind: 'buff', value: 3, text: 'Herald: +3 Str' };
      if (cycle === 3) return { kind: 'attack', value: 4, times: 3, text: 'Redact' };
      return { kind: 'attack', value: 12, text: 'Silence' };
    case 'pyreWarden':
      if (cycle === 0) return { kind: 'attack', value: 16, text: 'Cinder Cleave' };
      if (cycle === 1) return { kind: 'debuff', text: 'Smother: Weak' };
      if (cycle === 2) return { kind: 'buff', value: 4, text: 'Fan the Flames' };
      return { kind: 'attack', value: 7, times: 3, text: 'Pyre Barrage' };
    case 'hollowIndex':
      if (cycle === 0) return { kind: 'attack', value: 20, text: 'Erase' };
      if (cycle === 1) return { kind: 'defend', value: 14, text: 'Bind' };
      if (cycle === 2) return { kind: 'debuff', text: 'Hex: Frail+Weak' };
      return { kind: 'attack', value: 5, times: 4, text: 'Footnote Barrage' };
    default:
      return { kind: 'attack', value: 5, text: 'Hit' };
  }
}

export const INTENT_GLYPH = { attack: '⚔', defend: '🛡', buff: '▲', debuff: '✦', multi: '⚔', unknown: '?' };

// ---------------------------------------------------------------------------
// Map room metadata and the events.
// ---------------------------------------------------------------------------
export const ROOM_META = {
  battle: { label: 'Battle', art: '⚔️', tint: '#c9503a' },
  elite: { label: 'Elite', art: '💀', tint: '#a3352b' },
  rest: { label: 'Rest', art: '🔥', tint: '#d98a2b' },
  shop: { label: 'Shop', art: '🪙', tint: '#c8a24a' },
  event: { label: 'Event', art: '❓', tint: '#5aa6a0' },
  boss: { label: 'Boss', art: '☠️', tint: '#7a2d6b' },
};

export const EVENTS = {
  whisperingShelf: {
    title: 'The Whispering Shelf',
    art: '📚',
    text: 'A shelf of books murmurs your name. Their spines are warm to the touch.',
    options: [
      { label: 'Read a page aloud', effect: 'eventGainCard' },
      { label: 'Press your palms to the wood', effect: 'eventHeal' },
      { label: 'Walk on', effect: 'eventNothing' },
    ],
  },
  sealedBrazier: {
    title: 'The Sealed Brazier',
    art: '🔥',
    text: 'A brazier burns without fuel behind a rope of ash. Something glints in the coals.',
    options: [
      { label: 'Reach into the coals', effect: 'eventRelicForHp' },
      { label: 'Warm yourself', effect: 'eventHeal' },
      { label: 'Leave it banked', effect: 'eventGold' },
    ],
  },
  inkFountain: {
    title: 'The Ink Fountain',
    art: '⛲',
    text: 'Black ink spills upward from a broken well. It hisses as it nears your lantern.',
    options: [
      { label: 'Drink deep', effect: 'eventGoldForHp' },
      { label: 'Skim the surface', effect: 'eventDrawUpgrade' },
      { label: 'Shield your flame', effect: 'eventNothing' },
    ],
  },
  lostReader: {
    title: 'The Lost Reader',
    art: '🕯️',
    text: 'A pale reader crouches among fallen shelves, clutching a single unburnt card.',
    options: [
      { label: 'Trade a card for theirs', effect: 'eventTradeCard' },
      { label: 'Give them your light', effect: 'eventHealLess' },
      { label: 'Pass by quietly', effect: 'eventNothing' },
    ],
  },
};

export const EVENT_IDS = Object.keys(EVENTS);

export const ACT_NAMES = ['The Burning Stacks', 'The Index of Ash'];

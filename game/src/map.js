// The branching tower map: five battle rows that climb to a single boss. Generation follows the
// classic "connected columns" method: a few columns of nodes, edges only between neighbouring
// columns with no crossings, every node owning at least one in- and one out-edge, then rows of
// room types assigned by weight so every path reads as battle -> elite/rest/shop/event -> boss.
import { pickWeighted, randomInt, shuffle } from './rng.js';

export const MAP_ROWS = 6; // rows 0..4 are rooms, row 5 is the boss
export const MAP_COLS = 5;
export const ACTS = 2;

function makeRows(random) {
  const rows = [];
  for (let r = 0; r < MAP_ROWS - 1; r += 1) {
    // three or four nodes per row, spread across the columns without touching the edges every row
    const count = randomInt(random, 3, 4);
    const positions = shuffle(random, [0, 1, 2, 3, 4]).slice(0, count).sort((a, b) => a - b);
    rows.push(positions);
  }
  const bossCol = 2;
  rows.push([bossCol]);
  return rows;
}

function connect(random, rows) {
  // Connect each node to nearby columns in the next row only (never a long diagonal). Every node
  // keeps at least one out-edge and one in-edge; the single boss node always ends up reachable.
  const edges = [];
  for (let r = 0; r < rows.length - 1; r += 1) {
    const top = rows[r];
    const bot = rows[r + 1];
    const local = [];
    const has = (a, b) => local.some(([x, y]) => x === a && y === b);
    const nearestBot = (col) => {
      let best = 0;
      let bestD = Infinity;
      for (let b = 0; b < bot.length; b += 1) {
        const d = Math.abs(bot[b] - col);
        if (d < bestD) { bestD = d; best = b; }
      }
      return { b: best, d: bestD };
    };
    // each top node -> nearest next-row neighbour
    for (let a = 0; a < top.length; a += 1) {
      const { b } = nearestBot(top[a]);
      local.push([a, b]);
    }
    // any next-row node with no incoming edge gets the nearest top node
    for (let b = 0; b < bot.length; b += 1) {
      if (local.some(([, y]) => y === b)) continue;
      let bestA = 0;
      let bestD = Infinity;
      for (let a = 0; a < top.length; a += 1) {
        const d = Math.abs(top[a] - bot[b]);
        if (d < bestD) { bestD = d; bestA = a; }
      }
      local.push([bestA, b]);
    }
    // add some branching: link an extra neighbour within one column for a few nodes
    for (let a = 0; a < top.length; a += 1) {
      if (random() > 0.42) continue;
      for (let b = 0; b < bot.length; b += 1) {
        if (!has(a, b) && Math.abs(top[a] - bot[b]) <= 1) { local.push([a, b]); break; }
      }
    }
    edges.push(local);
  }
  return edges;
}

const TYPE_WEIGHTS = {
  battle: 52, event: 20, shop: 8, rest: 14, elite: 6,
};

function assignTypes(random, rows) {
  const last = MAP_ROWS - 2;
  // types[r] is an object keyed by column, so sparse rows never alias positions.
  const types = rows.map(() => ({}));
  for (let r = 0; r <= last; r += 1) {
    for (const col of rows[r]) {
      if (r === 0) { types[r][col] = 'battle'; continue; }
      let t;
      if (r === 1) t = random() < 0.35 ? 'event' : 'battle';
      else t = pickWeighted(random, Object.keys(TYPE_WEIGHTS), (k) => TYPE_WEIGHTS[k]);
      types[r][col] = t;
    }
  }
  // Row just below the boss always offers a rest so the player can prepare.
  for (const col of rows[last]) {
    if (types[last][col] === 'battle') types[last][col] = 'rest';
  }
  const flat = [];
  for (let r = 1; r < last; r += 1) for (const col of rows[r]) flat.push([r, col]);
  const ensure = (type) => {
    if (flat.some(([r, c]) => types[r][c] === type)) return;
    if (flat.length === 0) return;
    const [r, c] = flat[Math.floor(random() * flat.length)];
    types[r][c] = type;
  };
  ensure('shop');
  ensure('elite');
  ensure('event');
  ensure('rest');
  types[MAP_ROWS - 1][rows[MAP_ROWS - 1][0]] = 'boss';
  return types;
}

export function createAct(random, act) {
  const rows = makeRows(random);
  const edges = connect(random, rows);
  const types = assignTypes(random, rows);
  const nodes = [];
  const byRow = rows.map((cols) => cols.map(() => null));
  let id = 0;
  for (let r = 0; r < rows.length; r += 1) {
    for (const col of rows[r]) {
      const node = { id, row: r, col, type: types[r][col], x: 0, y: 0, edgesOut: [], edgesIn: [], data: {} };
      nodes.push(node);
      byRow[r][rows[r].indexOf(col)] = node;
      id += 1;
    }
  }
  for (let r = 0; r < edges.length; r += 1) {
    for (const [a, b] of edges[r]) {
      const from = byRow[r][a];
      const to = byRow[r + 1][b];
      if (from && to && !from.edgesOut.includes(to.id)) {
        from.edgesOut.push(to.id);
        to.edgesIn.push(from.id);
      }
    }
  }
  // layout in map-wrap pixel space (1280 wide, ~676 tall): roomy margins so no node or label clips
  const W = 860;
  const x0 = 210;
  const y0 = 504;
  const y1 = 74;
  for (const node of nodes) {
    node.x = x0 + (node.col / (MAP_COLS - 1)) * W;
    node.y = y0 - (node.row / (MAP_ROWS - 1)) * (y0 - y1);
  }
  return { act, nodes, byRow, rows };
}

export function newRunMap(random) {
  return createAct(random, 1);
}

/** Nodes the player may click next given the current node (or none = choose a row-0 node). */
export function availableNodes(map, currentId) {
  if (currentId === null || currentId === undefined) {
    return map.nodes.filter((n) => n.row === 0).map((n) => n.id);
  }
  const current = map.nodes.find((n) => n.id === currentId);
  return current ? current.edgesOut.slice() : [];
}

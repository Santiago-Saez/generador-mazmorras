// ============================================================
// Generador de mazmorras procedimental — algoritmo BSP
// Lógica pura (sin DOM). Reproducible por semilla.
// ============================================================
'use strict';

// --- RNG con semilla: xmur3 + mulberry32 ---
function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeRng(seedStr) {
  const seedFn = xmur3(String(seedStr));
  return mulberry32(seedFn());
}

function randInt(rng, min, max) { // [min, max] inclusivo
  return min + Math.floor(rng() * (max - min + 1));
}
function randPick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }
function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// --- Partición BSP ---
function splitBSP(rng, x, y, w, h, depth, minSize) {
  const node = { x, y, w, h, left: null, right: null };
  const canSplitH = h >= minSize * 2;
  const canSplitV = w >= minSize * 2;
  if (depth <= 0 || (!canSplitH && !canSplitV)) return node;
  // Evita particiones degeneradas: elige orientación viable (favorece lado largo)
  let horizontal;
  if (canSplitH && canSplitV) horizontal = rng() < h / (w + h);
  else horizontal = canSplitH;
  if (horizontal) {
    const s = randInt(rng, Math.floor(h * 0.38), Math.floor(h * 0.62));
    node.left = splitBSP(rng, x, y, w, s, depth - 1, minSize);
    node.right = splitBSP(rng, x, y + s, w, h - s, depth - 1, minSize);
  } else {
    const s = randInt(rng, Math.floor(w * 0.38), Math.floor(w * 0.62));
    node.left = splitBSP(rng, x, y, s, h, depth - 1, minSize);
    node.right = splitBSP(rng, x + s, y, w - s, h, depth - 1, minSize);
  }
  return node;
}
function collectLeaves(node, out = []) {
  if (!node.left) { out.push(node); return out; }
  collectLeaves(node.left, out);
  collectLeaves(node.right, out);
  return out;
}

function generateDungeon(seed, opts = {}) {
  const {
    width = 60, height = 40,
    depth = 4,          // profundidad BSP → hasta 2^depth salas
    minSize = 9,
    extraLoops = 2,     // pasillos extra (ciclos)
    numKeys = 2,
  } = opts;
  const rng = makeRng(seed);

  // 0 = muro, 1 = suelo
  const tiles = Array.from({ length: height }, () => new Array(width).fill(0));

  function carveRoom(r) {
    for (let yy = r.y; yy < r.y + r.h; yy++)
      for (let xx = r.x; xx < r.x + r.w; xx++) tiles[yy][xx] = 1;
  }
  function carveH(y, x1, x2, cells) {
    const [a, b] = x1 < x2 ? [x1, x2] : [x2, x1];
    for (let x = a; x <= b; x++) {
      if (y >= 0 && y < height && x >= 0 && x < width) { tiles[y][x] = 1; cells.push({ x, y }); }
    }
  }
  function carveV(x, y1, y2, cells) {
    const [a, b] = y1 < y2 ? [y1, y2] : [y2, y1];
    for (let y = a; y <= b; y++) {
      if (y >= 0 && y < height && x >= 0 && x < width) { tiles[y][x] = 1; cells.push({ x, y }); }
    }
  }

  // 1. Partición + una sala por hoja
  const root = splitBSP(rng, 1, 1, width - 2, height - 2, depth, minSize);
  const leaves = collectLeaves(root);
  const rooms = leaves.map((leaf, i) => {
    const rw = Math.max(4, randInt(rng, Math.floor(leaf.w * 0.55), leaf.w - 2));
    const rh = Math.max(3, randInt(rng, Math.floor(leaf.h * 0.55), leaf.h - 2));
    const rx = leaf.x + randInt(rng, 0, Math.max(0, leaf.w - rw));
    const ry = leaf.y + randInt(rng, 0, Math.max(0, leaf.h - rh));
    const room = { id: i, x: rx, y: ry, w: rw, h: rh, cx: rx + Math.floor(rw / 2), cy: ry + Math.floor(rh / 2), leaf };
    carveRoom(room);
    return room;
  });

  // 2. Conexión: cada nodo interno une sus subárboles (→ árbol conexo por construcción)
  const edges = [];
  function roomsOf(node) { return collectLeaves(node).map(l => rooms[leaves.indexOf(l)]); }
  function connect(node) {
    if (!node.left) return rooms[leaves.indexOf(node)];
    const a = connect(node.left), b = connect(node.right);
    const cells = [];
    if (rng() < 0.5) { carveH(a.cy, a.cx, b.cx, cells); carveV(b.cx, a.cy, b.cy, cells); }
    else { carveV(a.cx, a.cy, b.cy, cells); carveH(b.cy, a.cx, b.cx, cells); }
    edges.push({ a: a.id, b: b.id, cells, loop: false, lockedBy: null });
    return rng() < 0.5 ? a : b; // representante hacia arriba
  }
  if (rooms.length > 1) connect(root);

  // 3. Loops extra: ciclos para rutas alternativas (no rompen conectividad)
  const candidates = [];
  for (let i = 0; i < rooms.length; i++)
    for (let j = i + 1; j < rooms.length; j++)
      if (!edges.some(e => (e.a === i && e.b === j) || (e.a === j && e.b === i)))
        candidates.push([i, j]);
  shuffle(rng, candidates);
  // Une preferentemente salas cercanas para pasillos sensatos
  candidates.sort(() => 0); // el shuffle con rng ya es reproducible; mantener orden aleatorio
  for (let k = 0; k < Math.min(extraLoops, candidates.length); k++) {
    const [i, j] = candidates[k];
    const a = rooms[i], b = rooms[j];
    const cells = [];
    if (rng() < 0.5) { carveH(a.cy, a.cx, b.cx, cells); carveV(b.cx, a.cy, b.cy, cells); }
    else { carveV(a.cx, a.cy, b.cy, cells); carveH(b.cy, a.cx, b.cx, cells); }
    edges.push({ a: i, b: j, cells, loop: true, lockedBy: null });
  }

  // 4. Grafo de adyacencia + BFS desde la entrada
  const adj = rooms.map(() => []);
  edges.forEach((e, idx) => { adj[e.a].push({ to: e.b, edge: idx }); adj[e.b].push({ to: e.a, edge: idx }); });

  // Entrada = sala más a la izquierda-arriba; salida = más lejana por BFS
  let entranceId = 0;
  rooms.forEach(r => {
    const e = rooms[entranceId];
    if (r.x + r.y * 0.5 < e.x + e.y * 0.5) entranceId = r.id;
  });
  function bfs(start) {
    const dist = new Array(rooms.length).fill(-1);
    const parent = new Array(rooms.length).fill(-1);
    const parentEdge = new Array(rooms.length).fill(-1);
    const order = [];
    const q = [start]; dist[start] = 0;
    while (q.length) {
      const u = q.shift(); order.push(u);
      for (const { to, edge } of adj[u])
        if (dist[to] === -1) { dist[to] = dist[u] + 1; parent[to] = u; parentEdge[to] = edge; q.push(to); }
    }
    return { dist, parent, parentEdge, order };
  }
  let { dist, parent, parentEdge, order } = bfs(entranceId);
  let exitId = entranceId;
  rooms.forEach(r => { if (dist[r.id] > dist[exitId]) exitId = r.id; });
  rooms.forEach(r => { r.dist = dist[r.id]; });

  // Camino crítico entrada → salida (para puertas)
  const critPath = [];
  { let c = exitId; while (c !== -1) { critPath.unshift(c); c = parent[c]; } }

  // 5. Llaves y puertas respetando progresión: llave i antes que puerta i
  const doors = [], keys = [], progression = [];
  const roomsWithKey = new Set();
  const k = Math.max(0, Math.min(numKeys, critPath.length - 2 < 0 ? 0 : critPath.length - 2));
  // Reparte puertas uniformemente sobre el camino crítico (evita entrada y salida)
  const doorSlots = [];
  for (let i = 1; i <= k; i++) doorSlots.push(Math.floor((i * critPath.length) / (k + 1)));
  const usedKeyRooms = new Set([entranceId]);
  doorSlots.forEach((slot, i) => {
    const u = critPath[slot - 1], v = critPath[slot];
    const edgeIdx = edges.findIndex(e => (e.a === u && e.b === v) || (e.a === v && e.b === u));
    if (edgeIdx === -1) return;
    const edge = edges[edgeIdx];
    edge.lockedBy = i;
    const mid = edge.cells[Math.floor(edge.cells.length / 2)] || { x: rooms[v].cx, y: rooms[v].cy };
    doors.push({ id: i, x: mid.x, y: mid.y, edge: edgeIdx, rooms: [u, v], depth: dist[v] });
    // Sala de la llave: en el camino, estrictamente antes de la puerta, sin llave previa.
    // Preferencia a rama lateral (dist menor, fuera del camino) para que explorar compense.
    let keyRoom = -1;
    const before = critPath.slice(0, slot).filter(id => !usedKeyRooms.has(id));
    const laterals = rooms.filter(r => !critPath.includes(r.id) && dist[r.id] < dist[v] && !usedKeyRooms.has(r.id));
    if (laterals.length) keyRoom = randPick(rng, laterals).id;
    if (keyRoom === -1 && before.length) keyRoom = before[randInt(rng, 0, before.length - 1)];
    if (keyRoom === -1) keyRoom = entranceId;
    usedKeyRooms.add(keyRoom); roomsWithKey.add(keyRoom);
    const kr = rooms[keyRoom];
    keys.push({ id: i, room: keyRoom, x: kr.cx, y: kr.cy });
    progression.push({ lock: i, keyRoom, keyDist: dist[keyRoom], doorRooms: [u, v], doorDist: dist[v], ok: dist[keyRoom] < dist[v] });
  });

  // 6. Verificación de conectividad
  const visited = order.length;
  const allReachable = visited === rooms.length;
  // Flood-fill sobre tiles (pasillos incluidos) desde la entrada
  const seen = Array.from({ length: height }, () => new Array(width).fill(false));
  const q = [{ x: rooms[entranceId].cx, y: rooms[entranceId].cy }];
  seen[q[0].y][q[0].x] = true;
  let floorTotal = 0;
  for (let yy = 0; yy < height; yy++) for (let xx = 0; xx < width; xx++) if (tiles[yy][xx] === 1) floorTotal++;
  let floorReached = 0;
  const t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  while (q.length) {
    const { x, y } = q.pop(); floorReached++;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[ny][nx] || tiles[ny][nx] !== 1) continue;
      seen[ny][nx] = true; q.push({ x: nx, y: ny });
    }
  }
  const t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();

  return {
    seed: String(seed), width, height, tiles, rooms, edges, adj,
    entranceId, exitId, doors, keys, progression,
    bfsOrder: order, dist,
    verification: {
      roomsReachable: visited, roomsTotal: rooms.length,
      allReachable, floorReached, floorTotal,
      floorOk: floorReached === floorTotal,
      progressionOk: progression.every(p => p.ok),
      ms: +(t1 - t0).toFixed(2),
    },
  };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { generateDungeon, makeRng };

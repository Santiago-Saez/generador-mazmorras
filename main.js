// Vista: render del mapa + grafo + paneles. Re-generación por semilla.
'use strict';
const $ = id => document.getElementById(id);
const mapC = $('map'), gtx = mapC.getContext('2d');
const graphC = $('graph'), g2 = graphC.getContext('2d');

function currentOpts() {
  return {
    depth: +$('in-depth').value,
    numKeys: +$('in-keys').value,
    extraLoops: +$('in-loops').value,
  };
}
function regenerate(randomize = false) {
  if (randomize) $('seed').value = 'seed-' + Math.floor(Math.random() * 1e6);
  $('v-depth').textContent = $('in-depth').value;
  $('v-keys').textContent = $('in-keys').value;
  $('v-loops').textContent = $('in-loops').value;
  const d = generateDungeon($('seed').value.trim() || '0', currentOpts());
  window._dungeon = d;
  drawMap(d);
  drawAbstract(d);
  drawPanels(d);
  return d;
}

function drawMap(d) {
  const tw = mapC.width / d.width, th = mapC.height / d.height;
  gtx.clearRect(0, 0, mapC.width, mapC.height);
  // tiles
  for (let y = 0; y < d.height; y++) for (let x = 0; x < d.width; x++) {
    gtx.fillStyle = d.tiles[y][x] ? '#d8dee7' : '#111722';
    gtx.fillRect(x * tw, y * th, tw + 0.5, th + 0.5);
  }
  // bordes de sala sutiles
  gtx.strokeStyle = 'rgba(37,99,235,.35)'; gtx.lineWidth = 1;
  for (const r of d.rooms) gtx.strokeRect(r.x * tw, r.y * th, r.w * tw, r.h * th);

  // grafo sobre el mapa
  if ($('in-graph').checked) {
    for (const e of d.edges) {
      const a = d.rooms[e.a], b = d.rooms[e.b];
      gtx.strokeStyle = e.lockedBy !== null ? '#ef4444' : '#0284c7';
      gtx.lineWidth = e.lockedBy !== null ? 3 : 2;
      gtx.setLineDash(e.loop ? [6, 4] : []);
      gtx.beginPath();
      gtx.moveTo((a.cx + .5) * tw, (a.cy + .5) * th);
      gtx.lineTo((b.cx + .5) * tw, (b.cy + .5) * th);
      gtx.stroke();
    }
    gtx.setLineDash([]);
    for (const r of d.rooms) {
      gtx.fillStyle = '#0ea5e9';
      gtx.beginPath(); gtx.arc((r.cx + .5) * tw, (r.cy + .5) * th, 5, 0, 7); gtx.fill();
      gtx.fillStyle = '#fff';
      if ($('in-ids').checked) {
        gtx.font = 'bold 8px monospace'; gtx.textAlign = 'center'; gtx.textBaseline = 'middle';
        gtx.fillText(r.id, (r.cx + .5) * tw, (r.cy + .5) * th);
      }
    }
  }
  // entrada / salida
  const ent = d.rooms[d.entranceId], ext = d.rooms[d.exitId];
  gtx.fillStyle = '#16a34a';
  gtx.fillRect(ent.x * tw, ent.y * th, ent.w * tw, ent.h * th);
  gtx.fillStyle = '#a78bfa';
  gtx.fillRect(ext.x * tw, ext.y * th, ext.w * tw, ext.h * th);
  // puertas
  gtx.textAlign = 'center'; gtx.textBaseline = 'middle';
  for (const dr of d.doors) {
    gtx.fillStyle = '#ef4444';
    gtx.fillRect(dr.x * tw - 1, dr.y * th - 1, tw + 2, th + 2);
    gtx.fillStyle = '#fff'; gtx.font = `bold ${Math.max(10, tw * 0.7)}px sans-serif`;
    gtx.fillText('🔒', (dr.x + .5) * tw, (dr.y + .5) * th);
  }
  // llaves
  for (const k of d.keys) {
    gtx.fillStyle = '#facc15';
    gtx.beginPath(); gtx.arc((k.x + .5) * tw, (k.y + .5) * th, Math.max(6, tw * 0.55), 0, 7); gtx.fill();
    gtx.fillStyle = '#000'; gtx.font = 'bold 10px sans-serif';
    gtx.fillText('K' + k.id, (k.x + .5) * tw, (k.y + .5) * th);
  }
  // etiquetas E / S
  gtx.fillStyle = '#fff'; gtx.font = 'bold 11px sans-serif';
  gtx.fillText('E', (ent.cx + .5) * tw, (ent.cy - 0.4) * th);
  gtx.fillText('S', (ext.cx + .5) * tw, (ext.cy - 0.4) * th);
}

function drawAbstract(d) {
  const show = $('in-abstract').checked;
  $('abstract-card').style.display = show ? '' : 'none';
  if (!show) return;
  const W = graphC.width, H = graphC.height;
  g2.clearRect(0, 0, W, H);
  const maxDist = Math.max(...d.dist, 1);
  const levels = new Map();
  d.rooms.forEach(r => {
    if (!levels.has(r.dist)) levels.set(r.dist, []);
    levels.get(r.dist).push(r.id);
  });
  const pos = {};
  for (const [lv, ids] of levels) {
    ids.forEach((id, i) => {
      pos[id] = { x: 30 + (lv / Math.max(1, maxDist)) * (W - 60), y: 24 + (i + 0.5) / ids.length * (H - 48) };
    });
  }
  for (const e of d.edges) {
    const a = pos[e.a], b = pos[e.b];
    g2.strokeStyle = e.lockedBy !== null ? '#ef4444' : '#38bdf8';
    g2.lineWidth = 1.5; g2.setLineDash(e.loop ? [4, 3] : []);
    g2.beginPath(); g2.moveTo(a.x, a.y); g2.lineTo(b.x, b.y); g2.stroke();
  }
  g2.setLineDash([]);
  for (const r of d.rooms) {
    const p = pos[r.id];
    g2.fillStyle = r.id === d.entranceId ? '#16a34a' : r.id === d.exitId ? '#a78bfa' : '#0ea5e9';
    g2.beginPath(); g2.arc(p.x, p.y, 10, 0, 7); g2.fill();
    g2.fillStyle = '#fff'; g2.font = 'bold 9px monospace'; g2.textAlign = 'center'; g2.textBaseline = 'middle';
    g2.fillText(r.id, p.x, p.y);
  }
  g2.fillStyle = '#9aa7b8'; g2.font = '11px sans-serif'; g2.textAlign = 'left';
  g2.fillText('← entrada (nivel 0)      niveles BFS      salida →', 10, H - 8);
}

function drawPanels(d) {
  const v = d.verification;
  $('stats').innerHTML = `
    <h3>Verificación de conectividad (BFS)</h3>
    <div class="stat-grid">
      <span>Semilla</span><b>${escapeHtml(d.seed)}</b>
      <span>Salas</span><b>${d.rooms.length}</b>
      <span>Pasillos / aristas</span><b>${d.edges.length}</b>
      <span>BFS desde entrada E=${d.entranceId}</span><b>${v.roomsReachable}/${v.roomsTotal}</b>
      <span>Flood-fill tiles</span><b>${v.floorReached}/${v.floorTotal}</b>
      <span>Tiempo recorrido</span><b>${v.ms} ms</b>
    </div>
    <p>Grafo: <span class="${v.allReachable ? 'ok' : 'bad'}">${v.allReachable ? '✓ CONEXO — todas las salas alcanzables' : '✗ DESCONEXO'}</span><br/>
    Tiles: <span class="${v.floorOk ? 'ok' : 'bad'}">${v.floorOk ? '✓ todo el suelo pisado' : '✗ suelo aislado'}</span><br/>
    Progresión: <span class="${v.progressionOk ? 'ok' : 'bad'}">${v.progressionOk ? '✓ llaves antes que sus puertas' : '✗ orden roto'}</span></p>
    <p style="color:var(--mut)">Orden BFS: ${d.bfsOrder.join(' → ')}</p>`;
  $('adj').innerHTML = d.rooms.map(r => {
    const ns = d.adj[r.id].map(n => n.to + (d.edges[n.edge].lockedBy !== null ? `🔒${d.edges[n.edge].lockedBy}` : '')).join(', ');
    const mark = r.id === d.entranceId ? ' E' : r.id === d.exitId ? ' S' : '';
    return `<div><span class="me">sala ${r.id}${mark}</span> (d=${r.dist}) → [${ns}]</div>`;
  }).join('');
  $('prog').innerHTML = d.progression.length ? d.progression.map(p =>
    `<div>🔒 puerta ${p.lock} salas ${p.doorRooms.join('–')} (prof ${p.doorDist}) ← 🔑 llave en sala ${p.keyRoom} (prof ${p.keyDist}) <span class="${p.ok ? 'ok' : 'bad'}">${p.ok ? '✓' : '✗'}</span></div>`
  ).join('') : '<div style="color:var(--mut)">Sin puertas (0 llaves).</div>';
}
function escapeHtml(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

$('btn-gen').onclick = () => regenerate(false);
$('btn-rand').onclick = () => regenerate(true);
$('seed').addEventListener('keydown', e => { if (e.key === 'Enter') regenerate(false); });
for (const id of ['in-depth', 'in-keys', 'in-loops']) $(id).oninput = () => regenerate(false);
for (const id of ['in-graph', 'in-ids', 'in-abstract']) $(id).onchange = () => { if (window._dungeon) { drawMap(window._dungeon); drawAbstract(window._dungeon); } };
regenerate(false);

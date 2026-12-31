// The spread net: one dot per DOT wallets, laid out as a spread from one launch point.
// Seeded, so a strain always looks the same. Layout is illustrative; the dot counts are real.
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const seedOf = (id) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
const r1 = (n) => Math.round(n * 10) / 10;

export function makeNet(N, G, seed) {
  // patient zero at the centre, every later wallet placed further out (dense core, thin rim), swirled arms,
  // each wallet linked to the nearest wallet closer to the centre -> reads as a spread from one point
  const rnd = mulberry32(seed), S = 4.4, R = 4.3 * Math.sqrt(N), cell = 8, grid = new Map();
  const pts = [{ x: 0, y: 0, p: -1 }];
  const k = (x, y) => Math.floor(x / cell) + ',' + Math.floor(y / cell);
  const put = (q) => { const key = k(q.x, q.y); (grid.get(key) || grid.set(key, []).get(key)).push(q); };
  const near = (x, y, rad) => { let m = 1e9, b = null; const c = Math.ceil(rad / cell), cx = Math.floor(x / cell), cy = Math.floor(y / cell); for (let i = -c; i <= c; i++) for (let j = -c; j <= c; j++) for (const q of grid.get((cx + i) + ',' + (cy + j)) || []) { const d = Math.hypot(q.x - x, q.y - y); if (d < m) { m = d; b = q; } } return [m, b]; };
  put(pts[0]);
  const arms = 3 + Math.floor(rnd() * 3), ph = rnd() * 6.283, swirl = (1.6 + rnd() * 1.2) / R;
  for (let i = 1; i < N; i++) {
    const t = Math.pow(i / N, 0.62);
    let best = null, bd = -1;
    for (let tr = 0; tr < 14; tr++) {
      const rho = Math.max(S, R * (t + (rnd() - 0.5) * 0.1));
      let th = 0, ok = false;
      for (let u = 0; u < 12 && !ok; u++) { th = rnd() * 6.283; ok = rnd() < 0.5 + 0.5 * Math.sin(arms * th + ph + rho * swirl * arms); }
      const x = rho * Math.cos(th), y = rho * Math.sin(th), [md] = near(x, y, 2 * S);
      if (md > bd) { bd = md; best = { x, y }; }
      if (md >= S) break;
    }
    const rb = Math.hypot(best.x, best.y);
    let par = 0, pd = 1e9;
    for (let j = 0; j < pts.length; j++) { const q = pts[j]; if (Math.hypot(q.x, q.y) > rb) continue; const d = Math.hypot(q.x - best.x, q.y - best.y); if (d < pd) { pd = d; par = j; } }
    best.p = par; pts.push(best); put(best);
  }
  const green = new Set(); const idx = Array.from({ length: Math.max(0, N - 1) }, (_, i) => i + 1);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  for (let i = 0; i < Math.min(G, idx.length); i++) green.add(idx[i]);
  if (N === 1 && G > 0) green.add(0);
  let ext = 0; for (const q of pts) ext = Math.max(ext, Math.hypot(q.x, q.y));
  return { pts, green, ext: ext + 4, N, G };
}

export function bigNetSvg(net, label) {
  const { pts, green } = net;
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const q of pts) { if (q.x < minX) minX = q.x; if (q.x > maxX) maxX = q.x; if (q.y < minY) minY = q.y; if (q.y > maxY) maxY = q.y; }
  const w = maxX - minX, h = maxY - minY, V = Math.max(Math.max(w, h / 0.84) * 1.04, 130), cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
  const x0 = cx - V / 2, y0 = cy - V * 0.55;
  let lines = '', gs = '', bs = '';
  for (let i = 1; i < pts.length; i++) { const q = pts[i], p = pts[q.p]; lines += `M${r1(p.x)} ${r1(p.y)}L${r1(q.x)} ${r1(q.y)}`; }
  pts.forEach((q, i) => { if (green.has(i)) bs += `<circle cx="${r1(q.x)}" cy="${r1(q.y)}" r="3.2"/>`; else gs += `<circle cx="${r1(q.x)}" cy="${r1(q.y)}" r="1.9"/>`; });
  return `<svg class="netsvg" viewBox="${r1(x0)} ${r1(y0)} ${r1(V)} ${r1(V)}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${label}"><path d="${lines}" class="e"/><g class="g">${gs}</g><g class="b">${bs}</g><circle class="o" cx="0" cy="0" r="7.5"/><circle class="z" cx="0" cy="0" r="2.6"/></svg>`;
}

export function miniNetSvg(net, k, size) {
  const c = size / 2; let gs = '', bs = '';
  net.pts.forEach((q, i) => { const x = r1(c + q.x * k), y = r1(c + q.y * k); if (net.green.has(i)) bs += `<circle cx="${x}" cy="${y}" r="1.7"/>`; else gs += `<circle cx="${x}" cy="${y}" r="1"/>`; });
  return `<svg class="mini" viewBox="0 0 ${size} ${size}" aria-hidden="true"><g class="g">${gs}</g><g class="b">${bs}</g></svg>`;
}

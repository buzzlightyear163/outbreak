// Reads SIR's public replicator-pad data (sir.computer) and boils it down to what OUTBREAK shows.
// Runs on the server (Vercel function) because sir.computer sends no CORS headers.
const BASE = 'https://sir.computer';
const UA = 'outbreak-terminal/1.0 (read-only, public data)';
export const COST_PER_INFECTION = 0.000975; // SOL, SIR's own number: set.one in every coin snapshot

async function getJson(path, ms = 9000) {
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(BASE + path, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: ac.signal });
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return await r.json();
  } finally { clearTimeout(to); }
}

async function pool(items, size, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

// row layout of /api/coins: [id, kind, mint, ticker, name, who, madeAt, state, wallets, launchedAt, quietSince,
//                            capSOL, creatorRewards, infected, agents, awake, steps]
export async function loadSnapshot() {
  const j = await getJson('/api/coins');
  const pads = (j.L || []).filter((r) => r[1] === 'pad' && String(r[3]).toUpperCase() !== 'TEST');
  const infecting = pads.filter((r) => r[13] > 0).sort((a, b) => b[13] - a[13]).slice(0, 80);
  const waiting = pads.filter((r) => !(r[13] > 0));

  const rows = await pool(infecting, 6, async (r) => {
    let bought = null, trades = null, airdrop = null;
    try {
      const s = await getJson('/api/c/' + encodeURIComponent(r[0]) + '/snap', 12000);
      bought = Number.isFinite(s.count && s.count.bought) ? s.count.bought : null;
      trades = Number.isFinite(s.count && s.count.trades) ? s.count.trades : null;
      airdrop = (s.cfg && s.cfg.airdrop) || null;
    } catch (e) { /* this strain shows without a bought number */ }
    return { mint: r[2], ticker: r[3], name: r[4] || '', launch: r[9] || r[6] || null, cap: r[11], infected: r[13], bought, trades, airdrop, state: r[7] };
  });

  return {
    v: 1, now: j.now, fetchedAt: Date.now(), cost: COST_PER_INFECTION,
    totals: { strains: pads.length, infecting: infecting.length, waiting: waiting.length },
    strains: rows,
    waiting: waiting.map((r) => ({ mint: r[2], ticker: r[3], name: r[4] || '', launch: r[9] || r[6] || null })),
  };
}

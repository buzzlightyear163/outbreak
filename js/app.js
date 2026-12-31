import { CONFIG } from './config.js';
import { makeNet, bigNetSvg, miniNetSvg, seedOf } from './net.js';
import { checkWallet, isWallet, makeRpc } from '../lib/walletcheck.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => Math.round(n).toLocaleString('en-US');
const B58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const COST = 0.000975;
const MINI = 56;

const state = { snap: null, live: false, sel: null, model: null, kMini: 1, sig: '', allEarly: false };
const EARLY_SHOWN = 12;

/* ---------- small helpers ---------- */
const labelOf = (s) => (s.ticker && s.ticker !== '***' ? s.ticker : s.mint.slice(0, 5));
const subName = (s, label) => (s.name && s.name.trim() && s.name.trim().toLowerCase() !== label.toLowerCase() ? s.name.trim() : '');
const utc = (ms) => new Date(ms).toISOString().slice(11, 16) + ' UTC';
const utcDay = (ms) => new Date(ms).toISOString().slice(5, 10).replace('-', '/') + ' ' + utc(ms);
const age = (t, now) => { if (!t) return ''; const m = Math.max(0, (now - t) / 60000); return m < 60 ? `${Math.max(1, Math.round(m))}m` : m < 2880 ? `${(m / 60).toFixed(1)}h` : `${(m / 1440).toFixed(1)}d`; };
const sol = (v) => (v == null ? '—' : v < 0.1 ? v.toFixed(4) : v < 100 ? v.toFixed(3) : fmt(v));
const rateTxt = (r) => (r == null ? '—' : r === 0 ? '0' : r < 0.1 ? r.toFixed(2) : r < 10 ? r.toFixed(1) : fmt(r));

/* ---------- model ---------- */
function prep(snap) {
  const cost = snap.cost || COST;
  const rows = snap.strains.filter((s) => B58.test(s.mint)).map((s) => {
    const label = labelOf(s);
    return { ...s, label, sub: subName(s, label), rate: s.bought == null ? null : (s.bought / s.infected) * 100, solPer: s.bought ? (s.infected * cost) / s.bought : null };
  });
  const ranked = rows.filter((r) => r.infected >= CONFIG.minRank && r.rate != null).sort((a, b) => b.rate - a.rate || b.infected - a.infected);
  ranked.forEach((r, i) => { r.rank = i + 1; });
  const early = rows.filter((r) => !r.rank).sort((a, b) => b.infected - a.infected);
  const byMint = new Map(rows.map((r) => [r.mint, r]));
  return { rows, ranked, early, byMint, cost, now: snap.now || Date.now() };
}

const netCache = new Map();
function netFor(r) {
  const N = Math.max(1, Math.round(r.infected / CONFIG.dot)), G = r.bought > 0 ? Math.max(1, Math.round(r.bought / CONFIG.dot)) : 0;
  const c = netCache.get(r.mint);
  if (c && Math.abs(c.N - N) / c.N < 0.08 && Math.abs(c.G - G) <= Math.max(1, c.G * 0.08)) return c;
  const n = makeNet(N, G, seedOf(r.mint));
  netCache.set(r.mint, n);
  return n;
}

/* ---------- render ---------- */
function renderStatus() {
  const s = state.snap;
  const t = state.live ? utc(s.fetchedAt || Date.now()) : utc(s.fetchedAt || s.now);
  $('#status').innerHTML = state.live
    ? `<i class="live on"></i>Live · ${t}<span class="hide-s"> · ${s.totals.strains} strains · ${s.totals.infecting} infecting</span>`
    : `<i class="live"></i>Snapshot · ${t}<span class="hide-s"> · live feed unreachable</span>`;
  const links = [];
  if (CONFIG.x) links.push(`<a href="${esc(CONFIG.x)}" rel="noopener">X</a>`);
  if (CONFIG.buy) links.push(`<a href="${esc(CONFIG.buy)}" rel="noopener">Coin</a>`);
  links.push('<a href="#method">Method</a>');
  $('#links').innerHTML = links.join(' ');
  $('#foot-links').innerHTML = [CONFIG.x ? `<a href="${esc(CONFIG.x)}" rel="noopener">X</a>` : '', '<a href="https://sir.computer" rel="noopener">sir.computer</a>'].filter(Boolean).join(' · ');
}

function renderCa() {
  const el = $('#ca');
  if (CONFIG.ca) {
    el.innerHTML = `<b>CA</b><span>${esc(CONFIG.ca.slice(0, 6))}…${esc(CONFIG.ca.slice(-6))}</span><button type="button" id="cacopy">Copy</button>`;
    $('#cacopy').addEventListener('click', async (e) => { try { await navigator.clipboard.writeText(CONFIG.ca); e.target.textContent = 'Copied'; setTimeout(() => (e.target.textContent = 'Copy'), 1400); } catch (err) { /* clipboard blocked */ } });
  } else el.innerHTML = '<b>CA</b><span>set at launch</span>';
}

function renderNet() {
  const m = state.model, r = m.byMint.get(state.sel);
  if (!r) return;
  const n = netFor(r);
  $('#netbox').innerHTML = bigNetSvg(n, `Spread net of ${esc(r.label)}: ${n.pts.length} dots, ${n.green.size} green`) + `<div class="tag"><b>${esc(r.label)}</b><span class="m">${esc(r.mint.slice(0, 5))}…</span></div>`;
}

function renderTop() {
  const m = state.model, r = m.byMint.get(state.sel), el = $('#top');
  if (!r) { el.innerHTML = ''; return; }
  const early = !r.rank;
  const stats = `<div><span>Infected</span><b>${fmt(r.infected)}</b></div><div><span>Bought</span><b>${r.bought == null ? '—' : fmt(r.bought)}</b></div><div><span>SOL per buyer</span><b>${sol(r.solPer)}</b></div><div><span>Rank</span><b>${r.rank ? '#' + r.rank + '<small class="m" style="font-size:12px;color:var(--dim)"> of ' + m.ranked.length + '</small>' : '—'}</b></div>`;
  el.innerHTML = `
<div class="who"><b>${esc(r.label)}</b>${r.sub ? `<span>${esc(r.sub)}</span>` : ''}<span class="m">${esc(r.mint.slice(0, 5))}… · ${age(r.launch, m.now)} old</span></div>
<div class="big"><span class="v">${rateTxt(r.rate)}</span><span class="u">bought per 100 infected${early ? '<span class="ex" title="Under ' + fmt(CONFIG.minRank) + ' infected wallets: too early to rank">early</span>' : ''}</span></div>
<p class="r0line"><b>R0</b><span class="v">—</span>not live yet: needs a read of each coin's buyers</p>
<div class="stats">${stats}</div>
<p class="formula">Bought per 100 = bought ÷ infected × 100. R0 = wallets that bought without being infected ÷ infected wallets that bought. Above 1, a strain spreads on its own.<i>SOL per buyer = infected × ${COST} SOL ÷ buyers. Ranked from ${fmt(CONFIG.minRank)} infected wallets.</i></p>`;
}

function rowHtml(r) {
  const on = r.mint === state.sel;
  return `<button class="tr${on ? ' on' : ''}" data-mint="${r.mint}" aria-pressed="${on}" aria-label="${esc(r.label)}: ${fmt(r.infected)} infected, ${r.bought == null ? 'unknown' : fmt(r.bought)} bought">`
    + `<span class="rk m">${r.rank || ''}</span>${miniNetSvg(netFor(r), state.kMini, MINI)}`
    + `<span class="nm">${esc(r.label)}<small>${esc(r.mint.slice(0, 5))}</small>${r.sub ? `<em>${esc(r.sub)}</em>` : ''}</span>`
    + `<span class="c">${fmt(r.infected)}</span><span class="c">${r.bought == null ? '—' : fmt(r.bought)}</span>`
    + `<span class="c rt${r.rank && r.rank <= 3 ? ' hot' : ''}${r.rank ? '' : ' dim'}">${rateTxt(r.rate)}</span><span class="c sol${r.rank ? '' : ' dim'}">${sol(r.solPer)}</span></button>`;
}

function renderTable() {
  const m = state.model, s = state.snap;
  let maxExt = 1;
  for (const r of m.rows) maxExt = Math.max(maxExt, netFor(r).ext);
  state.kMini = (MINI / 2 - 3) / maxExt;
  const head = '<div class="th"><span class="h-rk"></span><span></span><span>Strain</span><span>Infected</span><span>Bought</span><span>Per 100</span><span class="h-sol">SOL/buyer</span></div>';
  const waiting = [...s.waiting].sort((a, b) => (b.launch || 0) - (a.launch || 0));
  const curve = `<div class="curve"><b>On the curve</b><span>${fmt(waiting.length)} new strains, no infections yet</span>${waiting.slice(0, 5).map((w) => `<span class="m">${esc(labelOf(w))} ${esc(age(w.launch, m.now))}</span>`).join('')}</div>`;
  $('#tbl').innerHTML = head
    + `<div class="grp"><b>Ranked</b> · ${fmt(CONFIG.minRank)}+ infected wallets · by bought per 100</div>${m.ranked.map(rowHtml).join('')}`
    + (m.early.length ? `<div class="grp"><b>Too early to rank</b> · under ${fmt(CONFIG.minRank)} infected wallets</div>${(state.allEarly ? m.early : m.early.slice(0, EARLY_SHOWN)).map(rowHtml).join('')}${m.early.length > EARLY_SHOWN ? `<button class="more" type="button" id="more">${state.allEarly ? 'Show fewer' : 'Show all ' + m.early.length}</button>` : ''}` : '')
    + curve;
}

function markSelection() {
  document.querySelectorAll('#tbl .tr').forEach((b) => { const on = b.dataset.mint === state.sel; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
}

function select(mint, { scroll = false } = {}) {
  if (!state.model.byMint.has(mint)) return;
  state.sel = mint;
  history.replaceState(null, '', '#' + mint.slice(0, 8));
  renderNet(); renderTop(); markSelection();
  if (scroll && window.matchMedia('(max-width:899px)').matches) $('#net').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderAll() {
  const m = state.model;
  if (!state.sel || !m.byMint.has(state.sel)) {
    const fromHash = location.hash.length > 2 ? m.rows.find((r) => r.mint.startsWith(location.hash.slice(1))) : null;
    state.sel = (fromHash || m.ranked[0] || m.early[0] || {}).mint || null;
  }
  renderStatus(); renderCa();
  if (!state.sel) { $('#tbl').innerHTML = '<p class="m" style="color:var(--dim)">No strain is infecting yet.</p>'; return; }
  renderTable(); renderNet(); renderTop();
}

/* ---------- data ---------- */
async function loadSeed() { const r = await fetch('/data/seed.json'); return r.json(); }

async function load() {
  let snap = null;
  try {
    const ac = new AbortController(); const to = setTimeout(() => ac.abort(), 20000);
    const r = await fetch('/api/snapshot', { signal: ac.signal, headers: { accept: 'application/json' } }); clearTimeout(to);
    if (!r.ok) throw new Error('snapshot ' + r.status);
    snap = await r.json();
    if (!snap.strains || !snap.strains.length) throw new Error('empty');
    state.live = true;
  } catch (e) {
    if (state.snap) return; // keep what is on screen
    snap = await loadSeed(); state.live = false;
  }
  const sig = JSON.stringify(snap.strains.map((s) => [s.mint, s.infected, s.bought])) + snap.waiting.length + state.live;
  const fresh = sig !== state.sig;
  state.snap = snap; state.sig = sig;
  if (!fresh && state.model) { renderStatus(); return; }
  state.model = prep(snap);
  renderAll();
}

/* ---------- wallet check ---------- */
const rpc = makeRpc(CONFIG.heliusKey ? ['https://mainnet.helius-rpc.com/?api-key=' + encodeURIComponent(CONFIG.heliusKey), ...CONFIG.rpc] : CONFIG.rpc);

function hitHtml(h, m) {
  const r = m.byMint.get(h.strain.mint);
  const label = esc(h.strain.ticker), rate = r && r.rate != null ? rateTxt(r.rate) : null;
  const tag = h.kind === 'dropped' ? '<span class="tg inf">Dropped</span>' : h.kind === 'own' ? '<span class="tg">Own</span>' : '<span class="tg">Unread</span>';
  let l2;
  if (h.kind === 'dropped') {
    const d = h.dropped, hold = h.holding;
    const rel = d == null ? '' : hold > d * 1.001 ? 'holding more than it was dropped' : hold < d * 0.999 ? 'holding less than it was dropped' : 'still holding the drop';
    l2 = `${d == null ? 'Dropped' : fmt2(d) + ' dropped'}${h.at ? ' · ' + utcDay(h.at * 1000) : ''} · now ${fmt2(hold)}${rel ? ' · ' + rel : ''}`;
  } else if (h.kind === 'own') l2 = `Not dropped by this strain's airdrop wallet · holding ${fmt2(h.holding)}`;
  else l2 = `In this wallet · holding ${fmt2(h.holding)} · where it came from can't be read right now`;
  const l3 = r ? `${fmt(r.infected)} infected · ${r.bought == null ? '—' : fmt(r.bought)} bought${rate ? ' · ' + rate + ' per 100' : ''}` : '';
  return `<li class="hit"><div class="h1">${label}${tag}</div><div class="h2 m">${l2}</div><div class="h3 m">${l3}</div>${r ? `<button class="show" type="button" data-show="${r.mint}">Show strain</button>` : ''}</li>`;
}
const fmt2 = (n) => (n >= 100 ? fmt(n) : n.toLocaleString('en-US', { maximumFractionDigits: 2 }));

async function runCheck(addr) {
  const res = $('#res'), go = $('#go');
  if (!isWallet(addr)) { res.innerHTML = '<p>That is not a Solana wallet address.</p>'; return; }
  if (!state.model) return;
  const m = state.model, s = state.snap;
  const strains = [
    ...s.strains.filter((x) => B58.test(x.mint)).map((x) => ({ mint: x.mint, ticker: labelOf(x), name: x.name, airdrop: x.airdrop, infected: x.infected, bought: x.bought })),
    ...s.waiting.filter((x) => B58.test(x.mint)).map((x) => ({ mint: x.mint, ticker: labelOf(x), name: x.name, airdrop: null, infected: 0, bought: 0 })),
  ];
  go.disabled = true; res.innerHTML = '<p class="m">Reading the wallet on Solana…</p>';
  try {
    const hits = await checkWallet(addr.trim(), strains, rpc);
    const dropped = hits.filter((h) => h.kind === 'dropped').length;
    let sum;
    if (!hits.length) sum = '<p class="sum"><b>Clean.</b> No pad strain in this wallet.</p>';
    else if (dropped) sum = `<p class="sum bad"><b>Infected.</b> ${dropped} pad strain${dropped > 1 ? 's were' : ' was'} dropped into this wallet${hits.length > dropped ? `, ${hits.length - dropped} more ${hits.length - dropped > 1 ? 'are' : 'is'} in it` : ''}.</p>`;
    else sum = `<p class="sum"><b>Not infected.</b> ${hits.length} pad strain${hits.length > 1 ? 's are' : ' is'} in this wallet, none dropped by ${hits.length > 1 ? 'their' : 'its'} airdrop wallet.</p>`;
    res.innerHTML = sum + (hits.length ? `<ul class="hits">${hits.map((h) => hitHtml(h, m)).join('')}</ul>` : '') + '<p class="cav">Reads token accounts that are still open. A dropped token whose account was closed no longer shows.</p>';
  } catch (e) {
    res.innerHTML = '<p>Could not read the chain right now. Try again in a minute.</p>';
  } finally { go.disabled = false; }
}

/* ---------- wiring ---------- */
document.addEventListener('click', (e) => {
  if (e.target.closest('#more')) { state.allEarly = !state.allEarly; renderTable(); return; }
  const row = e.target.closest('#tbl .tr');
  if (row) { select(row.dataset.mint, { scroll: true }); return; }
  const show = e.target.closest('[data-show]');
  if (show) select(show.dataset.show, { scroll: true });
});
$('#chk').addEventListener('submit', (e) => { e.preventDefault(); runCheck($('#addr').value); });

load();
setInterval(() => { if (!document.hidden) load(); }, CONFIG.refreshMs);
document.addEventListener('visibilitychange', () => { if (!document.hidden && state.snap) load(); });

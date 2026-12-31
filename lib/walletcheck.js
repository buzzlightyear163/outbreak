// Reads one wallet on-chain: which SIR replicator-pad strains sit in it, and did the strain's own
// airdrop wallet put them there. Pure ES module. Runs in the browser, no keys, no dependencies.
// Free public RPCs do not serve getTokenAccountsByOwner, so the wallet's token account for each
// pad mint is derived (the standard associated-token-account address) and read in one batch.
export const ATA_PROGRAM = 'ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL';

const ALPHA = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
export function b58dec(s) {
  let n = 0n;
  for (const c of s) { const i = ALPHA.indexOf(c); if (i < 0) throw new Error('bad base58'); n = n * 58n + BigInt(i); }
  let hex = n.toString(16); if (hex.length % 2) hex = '0' + hex;
  const body = n === 0n ? [] : hex.match(/../g).map((h) => parseInt(h, 16));
  let z = 0; for (const c of s) { if (c === '1') z++; else break; }
  return Uint8Array.from([...new Array(z).fill(0), ...body]);
}
export function b58enc(b) {
  let n = 0n; for (const x of b) n = n * 256n + BigInt(x);
  let s = ''; while (n > 0n) { s = ALPHA[Number(n % 58n)] + s; n /= 58n; }
  for (const x of b) { if (x === 0) s = '1' + s; else break; }
  return s;
}
const P25519 = (1n << 255n) - 19n;
const pw = (b, e, m) => { let r = 1n; b %= m; while (e > 0n) { if (e & 1n) r = r * b % m; b = b * b % m; e >>= 1n; } return r; };
const D25519 = ((P25519 - 121665n) * pw(121666n, P25519 - 2n, P25519)) % P25519;
function onCurve(bytes) { // does this 32-byte string decompress to an ed25519 point? (then it is not a valid PDA)
  const b = Uint8Array.from(bytes); b[31] &= 0x7f;
  let y = 0n; for (let i = 31; i >= 0; i--) y = (y << 8n) | BigInt(b[i]);
  if (y >= P25519) return false;
  const y2 = y * y % P25519, u = (y2 - 1n + P25519) % P25519, v = (D25519 * y2 + 1n) % P25519;
  const x2 = u * pw(v, P25519 - 2n, P25519) % P25519;
  return x2 === 0n || pw(x2, (P25519 - 1n) / 2n, P25519) === 1n;
}
async function pda(seeds, programB58) {
  const prog = b58dec(programB58), tail = new TextEncoder().encode('ProgramDerivedAddress');
  for (let bump = 255; bump >= 0; bump--) {
    const parts = [...seeds, Uint8Array.of(bump), prog, tail], buf = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
    let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
    if (!onCurve(h)) return b58enc(h);
  }
  throw new Error('no pda');
}
export const ataFor = (wallet, mint, tokenProgram) => pda([b58dec(wallet), b58dec(tokenProgram), b58dec(mint)], ATA_PROGRAM);
export const isWallet = (s) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(String(s || '').trim());

// JSON-RPC with a list of endpoints: a failing or rate-limited endpoint hands over to the next one.
export function makeRpc(urls, fetchImpl) {
  const f = fetchImpl || ((...a) => fetch(...a));
  let start = 0;
  return async function rpc(method, params) {
    let last = new Error('rpc unavailable');
    for (let n = 0; n < urls.length * 2; n++) {
      const k = (start + n) % urls.length, ac = new AbortController(), to = setTimeout(() => ac.abort(), 14000);
      try {
        const r = await f(urls[k], { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: ac.signal });
        if (r.status === 429 || r.status >= 500) { last = new Error('rpc ' + r.status); continue; }
        const j = await r.json();
        if (j.error) { last = new Error(j.error.message || 'rpc error'); continue; }
        start = k; return j.result;
      } catch (e) { last = e; } finally { clearTimeout(to); }
    }
    throw last;
  };
}

async function pool(items, size, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

// Who put this token account here? Reads the account's oldest transaction.
async function origin(acct, airdrop, rpc) {
  let before, oldest = null, complete = false;
  for (let page = 0; page < 4; page++) {
    const sigs = await rpc('getSignaturesForAddress', [acct.pubkey, before ? { limit: 1000, before } : { limit: 1000 }]);
    if (!sigs.length) { complete = true; break; }
    oldest = sigs[sigs.length - 1];
    if (sigs.length < 1000) { complete = true; break; }
    before = oldest.signature;
  }
  if (!oldest || !complete) return { kind: 'unknown' };
  const tx = await rpc('getTransaction', [oldest.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }]);
  if (!tx) return { kind: 'unknown' };
  const ins = [...tx.transaction.message.instructions, ...(tx.meta.innerInstructions || []).flatMap((x) => x.instructions)];
  const parsed = ins.filter((i) => i.parsed && i.parsed.info);
  const create = parsed.find((i) => /^create/i.test(i.parsed.type) && i.parsed.info.account === acct.pubkey);
  const xfer = parsed.find((i) => /^transfer/i.test(i.parsed.type) && i.parsed.info.destination === acct.pubkey);
  const payer = tx.transaction.message.accountKeys[0].pubkey;
  const fromAirdrop = !!airdrop && ((create && create.parsed.info.source === airdrop) || (xfer && xfer.parsed.info.authority === airdrop) || payer === airdrop);
  let dropped = null;
  if (xfer) {
    const p = xfer.parsed.info;
    dropped = p.tokenAmount ? Number(p.tokenAmount.uiAmount) : Number(p.amount) / 10 ** acct.decimals;
  }
  return { kind: fromAirdrop ? 'dropped' : 'own', dropped: fromAirdrop ? dropped : null, sig: oldest.signature, at: oldest.blockTime || null };
}

// Free public nodes cap getMultipleAccounts at 10 keys, so ask in groups of 10, four groups at a time.
async function multi(rpc, keys, opts) {
  const groups = [];
  for (let i = 0; i < keys.length; i += 10) groups.push(keys.slice(i, i + 10));
  const res = await pool(groups, 4, (g) => rpc('getMultipleAccounts', [g, opts]));
  return res.flatMap((r) => r.value);
}

// which token program owns each mint never changes: remember it in the browser
const progCache = new Map();
try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem('ob.prog.v1') || '{}'))) progCache.set(k, v); } catch (e) { /* no storage */ }
async function mintPrograms(mints, rpc) {
  const need = mints.filter((m) => !progCache.has(m));
  if (need.length) {
    const vals = await multi(rpc, need, { encoding: 'base64', dataSlice: { offset: 0, length: 0 } });
    vals.forEach((v, k) => progCache.set(need[k], v ? v.owner : 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb'));
    try { localStorage.setItem('ob.prog.v1', JSON.stringify(Object.fromEntries(progCache))); } catch (e) { /* no storage */ }
  }
  return progCache;
}

// strains: [{ mint, ticker, name, airdrop?, infected, bought }]
export async function checkWallet(wallet, strains, rpc, onStep) {
  const byMint = new Map(strains.map((s) => [s.mint, s]));
  const mints = strains.map((s) => s.mint), accts = [];
  // 1. which token program owns each pad mint (Token or Token-2022), cached
  const progs = await mintPrograms(mints, rpc);
  // 2. the wallet's token account for each mint, all in one batch
  const atas = await Promise.all(mints.map((m) => ataFor(wallet, m, progs.get(m))));
  const vals = await multi(rpc, atas, { encoding: 'jsonParsed' });
  vals.forEach((v, k) => {
    const info = v && v.data && v.data.parsed && v.data.parsed.info;
    if (info && info.mint === mints[k]) accts.push({ pubkey: atas[k], mint: info.mint, decimals: info.tokenAmount.decimals, holding: Number(info.tokenAmount.uiAmount) || 0 });
  });
  if (onStep) onStep({ found: accts.length });
  const results = await pool(accts, 3, async (a) => {
    const s = byMint.get(a.mint);
    // a strain that has infected nobody cannot have dropped anything: the wallet got it itself
    let o;
    if (!s.infected) o = { kind: 'own', dropped: null };
    else if (!s.airdrop) o = { kind: 'unknown' };
    else { try { o = await origin(a, s.airdrop, rpc); } catch (e) { o = { kind: 'unknown' }; } }
    if (onStep) onStep({ done: s.ticker });
    return { strain: s, holding: a.holding, account: a.pubkey, ...o };
  });
  return results.sort((x, y) => (x.kind === 'dropped' ? 0 : 1) - (y.kind === 'dropped' ? 0 : 1) || (y.strain.infected - x.strain.infected));
}

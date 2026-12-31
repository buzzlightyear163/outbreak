# OUTBREAK

Every replicator, ranked by R0. A read-only terminal for the coins on SIR's replicator pad: wallets infected, how many then bought, SOL per buyer, and an "Am I infected?" wallet test that reads the chain in the browser.

- `index.html`, `css/`, `js/`: the page (no framework, no build step)
- `api/snapshot.js`, `lib/sir.js`: Vercel function that reads sir.computer and caches the answer for 90 s
- `lib/walletcheck.js`: the wallet test (derives the wallet's token accounts, reads them over public Solana RPC)
- `data/seed.json`: last saved snapshot, shown if the live feed is unreachable
- `js/config.js`: CA, X link and other launch settings
- `brand/`: pfp options, banner (3000x1200) and the code that draws them

R0 is not computed yet: SIR does not publish who bought, so it needs a read of each coin's buyers on chain. Until then the page ranks by bought per 100 infected and shows R0 as "not live yet".

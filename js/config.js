// The only file that needs editing when the coin goes live.
export const CONFIG = {
  ca: '',            // contract address, e.g. 'Abc…pump'. Empty = the page shows "set at launch".
  x: '',             // full link, e.g. 'https://x.com/outbreak'. Empty = link hidden.
  buy: '',           // full link to the coin page. Empty = link hidden.
  heliusKey: '',     // optional, domain-locked Helius key for faster wallet reads. Empty = free public nodes.
  rpc: ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com', 'https://solana-mainnet.gateway.tatum.io'],
  refreshMs: 90000,  // how often the page asks /api/snapshot again
  minRank: 1000,     // a strain needs this many infected wallets to be ranked
  dot: 20,           // wallets per dot in the net
};

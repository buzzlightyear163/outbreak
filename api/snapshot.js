import { loadSnapshot } from '../lib/sir.js';

export default async function handler(req, res) {
  try {
    const snap = await loadSnapshot();
    res.setHeader('Cache-Control', 'public, s-maxage=90, stale-while-revalidate=600');
    res.status(200).json(snap);
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'upstream', detail: String(e && e.message || e) });
  }
}

// Vercel function: mints a Bolna web-call session. The Bolna key stays here, on the server.
// Env: BOLNA_API_KEY (secret), BOLNA_AGENT_ID.
// shortcut: rate limit is in memory, per warm instance; a cold start resets it. Upgrade to Vercel KV if abused.
const hits = new Map();
const PER_IP = 3;            // starts per IP per window
const WINDOW_MS = 10 * 60e3; // 10 minutes
const GLOBAL_PER_HOUR = 30;  // all visitors, per instance
let globalHits = [];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const now = Date.now();
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  const mine = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  globalHits = globalHits.filter((t) => now - t < 3600e3);
  if (mine.length >= PER_IP || globalHits.length >= GLOBAL_PER_HOUR) {
    return res.status(429).json({ error: 'Too many calls started. Please try again in a few minutes.' });
  }
  mine.push(now); hits.set(ip, mine); globalHits.push(now);

  const r = await fetch('https://api.bolna.ai/web-call/session', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.BOLNA_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ agent_id: process.env.BOLNA_AGENT_ID, user_data: {} }),
  });
  const text = await r.text();
  if (!r.ok) {
    console.error('bolna mint failed', r.status, text.slice(0, 300));
    return res.status(502).json({ error: 'Could not start the call. Please try again.' });
  }
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(200).send(text); // the SDK expects Bolna's mint JSON unchanged
}

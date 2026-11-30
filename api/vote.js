const FIREBASE_URL = process.env.FIREBASE_URL;

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  if (!FIREBASE_URL) {
    return res.status(500).json({ error: 'FIREBASE_URL env var not set' });
  }

  try {
    if (req.method === 'GET') {
      const resp = await fetch(`${FIREBASE_URL}/votes.json`);
      const data = await resp.json();
      return res.json({
        bride: (data && data.bride) || 0,
        groom: (data && data.groom) || 0
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { side, prev } = body;

      if (!['bride', 'groom'].includes(side)) {
        return res.status(400).json({ error: 'Invalid side' });
      }

      // Atomic server-side increment via Firebase REST
      const inc = { [side]: { '.sv': { 'increment': 1 } } };
      if (prev && prev !== side && ['bride', 'groom'].includes(prev)) {
        inc[prev] = { '.sv': { 'increment': -1 } };
      }

      await fetch(`${FIREBASE_URL}/votes.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(inc)
      });

      // Return updated totals
      const resp = await fetch(`${FIREBASE_URL}/votes.json`);
      const data = await resp.json();
      return res.json({
        bride: Math.max(0, (data && data.bride) || 0),
        groom: Math.max(0, (data && data.groom) || 0)
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error', message: err.message });
  }
};

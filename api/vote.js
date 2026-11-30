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
        bride: Math.max(0, (data && data.bride) || 0),
        groom: Math.max(0, (data && data.groom) || 0)
      });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { side, prev } = body;

      if (!['bride', 'groom'].includes(side)) {
        return res.status(400).json({ error: 'Invalid side' });
      }

      // Read current values first
      const readResp = await fetch(`${FIREBASE_URL}/votes.json`);
      const current = await readResp.json();

      let bride = Math.max(0, (current && current.bride) || 0);
      let groom = Math.max(0, (current && current.groom) || 0);

      // Add vote for chosen side
      if (side === 'bride') bride += 1;
      if (side === 'groom') groom += 1;

      // Remove vote from previous side (if switching), clamped to 0
      if (prev && prev !== side && ['bride', 'groom'].includes(prev)) {
        if (prev === 'bride') bride = Math.max(0, bride - 1);
        if (prev === 'groom') groom = Math.max(0, groom - 1);
      }

      // Write back absolute values (never negative)
      await fetch(`${FIREBASE_URL}/votes.json`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bride, groom })
      });

      return res.json({ bride, groom });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Server error', message: err.message });
  }
};

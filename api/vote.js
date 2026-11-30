const { MongoClient } = require('mongodb');

const uri = process.env.MONGODB_URI;

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (!uri) {
    return res.status(500).json({ error: 'MONGODB_URI env var not set' });
  }

  let client;
  try {
    client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 10000,
      connectTimeoutMS: 10000,
      socketTimeoutMS: 10000,
    });
    await client.connect();

    const col = client.db('wedding_poll').collection('votes');

    if (req.method === 'GET') {
      let doc = await col.findOne({ _id: 'poll' });
      if (!doc) {
        doc = { _id: 'poll', bride: 0, groom: 0 };
        await col.insertOne(doc);
      }
      return res.json({ bride: doc.bride || 0, groom: doc.groom || 0 });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      const { side, prev } = body;

      if (!['bride', 'groom'].includes(side)) {
        return res.status(400).json({ error: 'Invalid side' });
      }

      const inc = { [side]: 1 };
      if (prev && prev !== side && ['bride', 'groom'].includes(prev)) {
        inc[prev] = -1;
      }

      await col.updateOne({ _id: 'poll' }, { $inc: inc }, { upsert: true });
      const doc = await col.findOne({ _id: 'poll' });
      return res.json({
        bride: Math.max(0, doc.bride || 0),
        groom: Math.max(0, doc.groom || 0)
      });
    }

    return res.status(405).json({ error: 'Method not allowed' });

  } catch (err) {
    console.error('MongoDB error:', err.message);
    return res.status(500).json({ error: 'Server error', message: err.message });
  } finally {
    if (client) await client.close();
  }
};

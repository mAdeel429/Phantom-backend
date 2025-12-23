require('dotenv').config();

const express = require('express');
const cors = require('cors');

const fetch = (...args) =>
  import('node-fetch').then(({ default: fetch }) => fetch(...args));

const app = express();

const PORT = process.env.PORT || 10000;
const COINGECKO_BASE_URL = process.env.COINGECKO_BASE_URL;
const CACHE_DURATION = Number(process.env.CACHE_DURATION);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;
const USER_AGENT = process.env.USER_AGENT;

app.use(
  cors({
    origin: ALLOWED_ORIGIN,
  })
);

let cache = {};
let lastFetch = 0;

app.get('/api/prices', async (req, res) => {
  const ids = req.query.ids;

  if (!ids) {
    return res.status(400).json({ error: 'ids query parameter missing' });
  }

  const now = Date.now();
  if (cache[ids] && now - lastFetch < CACHE_DURATION) {
    return res.json(cache[ids]);
  }

  try {
    const url = `${COINGECKO_BASE_URL}/simple/price?ids=${ids}&vs_currencies=usd`;

    const response = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('CoinGecko response:', text);
      throw new Error(`CoinGecko error ${response.status}`);
    }

    const data = await response.json();

    cache[ids] = data;
    lastFetch = now;

    res.json(data);
  } catch (err) {
    console.error('FETCH FAILED:', err.message);
    res.status(500).json({ error: 'Failed to fetch prices' });
  }
});

// health check
app.get('/', (req, res) => {
  res.send('Backend running ✅');
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

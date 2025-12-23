require('dotenv').config();

const express = require('express');
const cors = require('cors');

const fetch = (...args) =>
  import('node-fetch').then(({ default: fetch }) => fetch(...args));

const app = express();

const PORT = process.env.PORT || 10000;
const CACHE_DURATION = Number(process.env.CACHE_DURATION) || 60000;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';

app.use(
  cors({
    origin: ALLOWED_ORIGIN,
  })
);

// Simple cache
let cache = {};
let lastFetch = {};

app.get('/api/prices', async (req, res) => {
  const ids = req.query.ids;

  if (!ids) {
    return res.status(400).json({ error: 'ids query parameter missing' });
  }

  const now = Date.now();
  if (cache[ids] && now - lastFetch[ids] < CACHE_DURATION) {
    return res.json(cache[ids]);
  }

  try {
    // CoinCap API
    const url = `https://api.coincap.io/v2/assets/${ids}`;

    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      const text = await response.text();
      console.error('CoinCap response:', text);
      throw new Error(`CoinCap error ${response.status}`);
    }

    const data = await response.json();

    // Transform to same format as CoinGecko
    const formatted = {
      [ids]: {
        usd: Number(data.data.priceUsd),
      },
    };

    // Save in cache
    cache[ids] = formatted;
    lastFetch[ids] = now;

    res.json(formatted);
  } catch (err) {
    console.error('FETCH FAILED:', err.message);
    res.status(500).json({ error: 'Failed to fetch prices' });
  }
});

// Health check
app.get('/', (req, res) => {
  res.send('Backend running ✅');
});

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});

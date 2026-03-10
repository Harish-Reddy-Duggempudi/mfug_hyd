const express = require('express');
const fetch = require('node-fetch');
const app = express();

app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Replace with your Apps Script Web App URL
const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwJZ4hNj06p02ykAxHyVs93fjqpO78XcXou99Xiz2CRMqcPwTTW6bbzutoLExS3dmT6/exec';

app.post('/api/send-newsletter', async (req, res) => {
  try {
    // Log incoming request for debugging
    console.log('Incoming request:', req.body);
    // Accept both JSON and URL-encoded bodies
    let params;
    if (req.is('application/json')) {
      params = new URLSearchParams();
      for (const key in req.body) {
        params.append(key, req.body[key]);
      }
    } else {
      params = new URLSearchParams(req.body);
    }
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: params
    });
    const text = await response.text();
    try {
      const data = JSON.parse(text);
      res.json(data);
    } catch (err) {
      // Return raw response if not JSON
      res.status(500).json({ ok: false, message: 'Apps Script response not JSON', raw: text });
    }
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

app.listen(3001, () => {
  console.log('Proxy server running on port 3001');
});

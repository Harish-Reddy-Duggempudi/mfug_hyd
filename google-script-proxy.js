const express = require('express');
const fetch = require('node-fetch');
const app = express();

app.use(express.urlencoded({ extended: true }));

// Replace with your Apps Script Web App URL
const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwJZ4hNj06p02ykAxHyVs93fjqpO78XcXou99Xiz2CRMqcPwTTW6bbzutoLExS3dmT6/exec';

app.post('/api/send-newsletter', async (req, res) => {
  try {
    const params = new URLSearchParams(req.body);
    const response = await fetch(GOOGLE_SCRIPT_URL, {
      method: 'POST',
      body: params
    });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

app.listen(3001, () => {
  console.log('Proxy server running on port 3001');
});

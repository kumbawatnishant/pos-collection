const express = require('express');
const fs = require('fs');
const path = require('path');
const { createServer } = require('http');

const app = express();
app.use(express.json());

// Mount micro-style handlers for local testing
app.post('/api/record', (req, res) => {
  const handler = require('./api/record');
  // pass through the real Express req/res so body and headers exist
  handler(req, res);
});

app.get('/api/reports', (req, res) => {
  const handler = require('./api/reports');
  handler(req, res);
});

app.get('/api/init', (req, res) => {
  const handler = require('./api/init');
  handler(req, res);
});

app.use(express.static(path.join(__dirname, 'public')));

const port = process.env.PORT || 3001;
createServer(app).listen(port, () => {
  console.log(`Local server listening on http://localhost:${port}`);
});

const express = require('express');
const dotenv = require('dotenv');
const crypto = require('crypto');
const { handleSlackEvent } = require('./slack-handler');
const config = require('./config');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware to parse JSON with raw body for signature verification
app.use('/slack/events', express.raw({ type: 'application/json' }));
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Slack signature verification middleware
function verifySlackSignature(req, res, next) {
  const slackSignature = req.headers['x-slack-signature'];
  const timestamp = req.headers['x-slack-request-timestamp'];
  const body = req.body;

  if (!slackSignature || !timestamp) {
    return res.status(400).json({ error: 'Missing Slack signature or timestamp' });
  }

  // Check if timestamp is too old (more than 5 minutes)
  const time = Math.floor(new Date().getTime() / 1000);
  if (Math.abs(time - timestamp) > 300) {
    return res.status(400).json({ error: 'Request timestamp too old' });
  }

  // Compute expected signature
  const sigBasestring = 'v0:' + timestamp + ':' + body;
  const mySignature = 'v0=' + crypto
    .createHmac('sha256', config.slack.signingSecret)
    .update(sigBasestring, 'utf8')
    .digest('hex');

  // Compare signatures
  if (!crypto.timingSafeEqual(Buffer.from(mySignature, 'utf8'), Buffer.from(slackSignature, 'utf8'))) {
    return res.status(400).json({ error: 'Invalid signature' });
  }

  next();
}

// Slack Events API endpoint
app.post('/slack/events', verifySlackSignature, async (req, res) => {
  try {
    const body = JSON.parse(req.body.toString());
    
    // Handle URL verification challenge
    if (body.type === 'url_verification') {
      return res.json({ challenge: body.challenge });
    }

    // Handle actual events
    if (body.type === 'event_callback') {
      await handleSlackEvent(body.event);
      return res.json({ status: 'ok' });
    }

    res.json({ status: 'ignored' });
  } catch (error) {
    console.error('Error processing Slack event:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 OpenProject Slack Webhook server running on port ${PORT}`);
  console.log(`Health check available at: http://localhost:${PORT}/health`);
  console.log(`Webhook endpoint: http://localhost:${PORT}/slack/events`);
});
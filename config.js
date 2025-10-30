require('dotenv').config();

const config = {
  slack: {
    signingSecret: process.env.SLACK_SIGNING_SECRET,
    botToken: process.env.SLACK_BOT_TOKEN,
    channelName: 'nye_projekter'
  },
  openproject: {
    apiUrl: process.env.OPENPROJECT_API_URL,
    apiKey: process.env.OPENPROJECT_API_KEY
  },
  server: {
    port: process.env.PORT || 3000
  }
};

// Validate required environment variables
function validateConfig() {
  const required = [
    'SLACK_SIGNING_SECRET',
    'SLACK_BOT_TOKEN',
    'OPENPROJECT_API_URL',
    'OPENPROJECT_API_KEY'
  ];

  const missing = required.filter(key => !process.env[key]);
  
  if (missing.length > 0) {
    console.error('❌ Missing required environment variables:', missing.join(', '));
    console.error('Please check your .env file or environment configuration.');
    process.exit(1);
  }
}

validateConfig();

module.exports = config;
# OpenProject Slack Webhook Integration

This webhook integration automatically creates new projects in OpenProject when messages are posted to the #nye-projekter Slack channel.

## Features

- 🔗 **Slack Events API Integration** - Listens to messages in real-time
- 🛡️ **Secure Webhook Verification** - Validates Slack signatures  
- 🎯 **Smart Message Parsing** - Extracts project information from natural language
- 🚀 **Automatic Project Creation** - Creates projects in OpenProject with proper metadata
- ⚡ **Real-time Processing** - Immediate response to new project requests

## Quick Start

### 1. Clone and Install
```bash
git clone <repository-url>
cd openproject-slack-webhook
npm install
```

### 2. Environment Setup
Copy the example environment file and configure your settings:
```bash
cp .env.example .env
```

Edit `.env` with your actual credentials:
- `SLACK_SIGNING_SECRET` - From your Slack app settings
- `SLACK_BOT_TOKEN` - Bot token from Slack app  
- `OPENPROJECT_API_URL` - Your OpenProject instance URL
- `OPENPROJECT_API_KEY` - API key from OpenProject user settings

### 3. Start the Server
```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

## Webhook URL Setup

Before configuring Slack, you need a publicly accessible URL for your webhook:

### For Development/Testing
Use ngrok to expose your local server:
```bash
# Install ngrok
npm install -g ngrok

# Start your server (in one terminal)
npm run dev

# Expose it publicly (in another terminal)  
ngrok http 3000
```
Copy the HTTPS URL from ngrok (e.g., `https://abc123.ngrok.io`)

### For Production
Deploy your server to a cloud platform:
- **Heroku**: `https://your-app-name.herokuapp.com`
- **Railway**: `https://your-app.railway.app`
- **DigitalOcean**: `https://your-droplet-ip`
- **Your domain**: `https://webhook.yourcompany.com`

## Slack App Configuration

### 1. Create a Slack App
1. Go to https://api.slack.com/apps
2. Click "Create New App" → "From scratch"
3. Enter app name and select your workspace

### 2. Configure Event Subscriptions
1. Go to "Event Subscriptions" in your app settings
2. Enable Events
3. Set Request URL to your webhook endpoint:
   - **For local development**: Use ngrok (`https://abc123.ngrok.io/slack/events`)
   - **For production**: Use your server URL (`https://your-actual-domain.com/slack/events`)
4. Subscribe to bot events:
   - `message.channels` - Listen to public channel messages

### 3. Set Permissions (OAuth & Permissions)
Add these Bot Token Scopes:
- `channels:history` - Read messages from channels  
- `channels:read` - Access channel information

### 4. Install App to Workspace
1. Go to "Install App" 
2. Install to your workspace
3. Copy the "Bot User OAuth Token" to your `.env` file

### 5. Invite Bot to Channel
Invite your bot to the #nye-projekter channel:
```
/invite @your-bot-name
```

## OpenProject Setup

### 1. Create API Key
1. Log into your OpenProject instance
2. Go to "My account" → "Access tokens"  
3. Create a new token
4. Copy the token to your `.env` file

### 2. Required Permissions
Ensure your OpenProject user has:
- Project creation permissions
- Admin rights (if using custom fields/templates)

## Message Format

The webhook recognizes several message patterns for creating projects:

```
Nyt projekt: Website Redesign
This is a description of the new website project

Project: Mobile App Development  
Building a new mobile app for our customers

Opret projekt: Database Migration
```

## Project Structure

```
├── server.js              # Express server and webhook endpoint
├── slack-handler.js       # Slack event processing
├── openproject-client.js  # OpenProject API client
├── config.js             # Configuration management
├── package.json          # Dependencies and scripts
├── .env.example          # Environment template
└── README.md             # This file
```

## API Endpoints

- `GET /health` - Health check endpoint
- `POST /slack/events` - Slack Events API webhook

## Development

### Running Tests
```bash
npm test
```

### Development Mode
```bash
npm run dev
```

This starts the server with nodemon for automatic restarts on file changes.

### Debugging

Enable debug logging by setting:
```bash
DEBUG=true npm run dev
```

## Deployment

### Environment Variables Required in Production
- `SLACK_SIGNING_SECRET`
- `SLACK_BOT_TOKEN` 
- `OPENPROJECT_API_URL`
- `OPENPROJECT_API_KEY`
- `PORT` (optional, defaults to 3000)

### Docker Deployment (Optional)
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## Troubleshooting

### Common Issues

**Webhook URL Verification Fails**
- Check that your server is publicly accessible
- Verify SLACK_SIGNING_SECRET is correct
- Ensure server is running on the correct port

**Projects Not Created**
- Verify OPENPROJECT_API_KEY has correct permissions
- Check OPENPROJECT_API_URL format (no trailing slash)
- Review server logs for API errors

**Messages Not Detected**
- Ensure bot is invited to #nye-projekter channel
- Check message format matches expected patterns
- Verify Event Subscriptions are configured correctly

### Logs
Check application logs for detailed error information:
```bash
tail -f logs/app.log
```

## Security Considerations

- All Slack webhooks are verified using signature validation
- API keys should be kept secure and rotated regularly
- Consider rate limiting for production deployments
- Use HTTPS in production environments

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable  
5. Submit a pull request

## License

MIT License - see LICENSE file for details.
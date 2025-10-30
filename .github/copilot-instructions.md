# OpenProject Slack Webhook Integration

This project creates a webhook system that listens to messages in the #nye-projekter Slack channel and automatically creates corresponding projects in OpenProject.

## Architecture
- Node.js Express server for handling Slack webhook events
- Slack Events API integration for real-time message monitoring
- OpenProject REST API client for project creation
- Environment-based configuration management

## Key Components
- `server.js` - Main Express server and webhook endpoint
- `slack-handler.js` - Slack event processing and message parsing
- `openproject-client.js` - OpenProject API interaction
- `config.js` - Configuration and environment variable management

## Required Environment Variables
- `SLACK_SIGNING_SECRET` - For webhook verification
- `SLACK_BOT_TOKEN` - For Slack API access
- `OPENPROJECT_API_URL` - OpenProject instance URL
- `OPENPROJECT_API_KEY` - OpenProject API authentication
- `PORT` - Server port (default: 3000)

## Development Notes
- Uses Express.js for webhook handling
- Implements Slack signature verification for security
- Includes error handling and logging
- Supports project creation with custom templates
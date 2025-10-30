# Quick Setup Guide

## Step 1: Get Your Webhook URL

### Option A: Local Development (Recommended for testing)
1. Start your server:
   ```bash
   npm run dev
   ```

2. In a new terminal, install and run ngrok:
   ```bash
   npm install -g ngrok
   ngrok http 3000
   ```

3. Copy the HTTPS URL from ngrok output (looks like `https://abc123.ngrok.io`)
   Your webhook URL is: `https://abc123.ngrok.io/slack/events`

### Option B: Production Deployment
Deploy to your preferred platform and use that URL + `/slack/events`

## Step 2: Create Slack App
1. Go to https://api.slack.com/apps
2. Click "Create New App" → "From scratch"
3. Name your app (e.g., "OpenProject Integration")
4. Select your workspace

## Step 3: Configure Slack App
1. **Event Subscriptions**:
   - Enable Events: ON
   - Request URL: `https://abc123.ngrok.io/slack/events` (your URL from Step 1)
   - Bot Events: Add `message.channels`

2. **OAuth & Permissions**:
   - Bot Token Scopes: Add `channels:history` and `channels:read`

3. **Install App**:
   - Click "Install to Workspace"
   - Copy the "Bot User OAuth Token" (starts with `xoxb-`)

## Step 4: Configure Environment
1. Copy your credentials to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` file:
   ```
   SLACK_SIGNING_SECRET=your_signing_secret_from_slack_app
   SLACK_BOT_TOKEN=xoxb-your-bot-token-from-step-3
   OPENPROJECT_API_URL=https://your-openproject-instance.com
   OPENPROJECT_API_KEY=your_openproject_api_key
   ```

## Step 5: Get OpenProject API Key
1. Log into your OpenProject
2. Go to "My account" → "Access tokens"
3. Create new token
4. Copy to `.env` file

## Step 6: Test It!
1. Invite your bot to #nye-projekter channel:
   ```
   /invite @your-bot-name
   ```

2. Send a test message:
   ```
   Nyt projekt: Test Project
   This is a test project from Slack
   ```

3. Check your OpenProject for the new project!

## Troubleshooting
- **URL verification fails**: Make sure your server is running and ngrok URL is correct
- **Bot not responding**: Check if bot is invited to channel and has correct permissions
- **Projects not created**: Verify OpenProject credentials and permissions
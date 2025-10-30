const { createOpenProjectProject } = require('./openproject-client');
const config = require('./config');

/**
 * Handle incoming Slack events from the Events API
 * @param {Object} event - The Slack event object
 */
async function handleSlackEvent(event) {
  try {
    // Only process messages from the nye-projekter channel
    if (event.type === 'message' && event.channel_type === 'channel') {
      
      // Skip bot messages and message changes
      if (event.bot_id || event.subtype) {
        return;
      }

      console.log('📩 New message received:', {
        user: event.user,
        text: event.text,
        timestamp: event.ts
      });

      // Extract project information from the message
      const projectInfo = parseProjectFromMessage(event.text);
      
      if (projectInfo) {
        console.log('🎯 Project information detected:', projectInfo);
        
        // Create project in OpenProject
        const result = await createOpenProjectProject(projectInfo);
        
        if (result.success) {
          console.log('✅ Project created successfully:', result.project.name);
        } else {
          console.error('❌ Failed to create project:', result.error);
        }
      } else {
        console.log('ℹ️ No project information detected in message');
      }
    }
  } catch (error) {
    console.error('Error handling Slack event:', error);
  }
}

/**
 * Parse project information from a Slack message
 * Handles both simple messages and structured workflow outputs
 * @param {Object} message - The message object with text and optional ts
 * @returns {Object|null} - Project information or null if not detected
 */
function parseProjectFromMessage(message) {
  const text = typeof message === 'string' ? message : message.text;
  if (!text) return null;

  // Check if it's a Danish workflow message (current format)
  if (text.includes('*Nyt projekt indsendt af*')) {
    return parseWorkflowMessage(text);
  }

  // Handle simple project messages (fallback for other formats)
  const lowerText = text.toLowerCase();
  const projectKeywords = [
    'nyt projekt',
    'new project', 
    'projekt:',
    'project:',
    'opret projekt',
    'create project'
  ];

  const hasProjectKeyword = projectKeywords.some(keyword => 
    lowerText.includes(keyword)
  );

  if (!hasProjectKeyword) {
    return null;
  }

  let projectName = null;
  let description = '';

  // Try to extract name after colon
  const colonMatch = text.match(/(?:nyt projekt|new project|projekt|project|opret projekt):\s*([^\n\r]+)/i);
  if (colonMatch) {
    projectName = colonMatch[1].trim();
  }

  // If no colon pattern, try to extract from the first line
  if (!projectName) {
    const lines = text.split('\n');
    const firstLine = lines[0].trim();
    
    // Remove common prefixes
    projectName = firstLine
      .replace(/^(nyt projekt|new project|projekt|project|opret projekt)[\s:]*/i, '')
      .trim();
  }

  // Extract description from subsequent lines
  const lines = text.split('\n');
  if (lines.length > 1) {
    description = lines.slice(1).join('\n').trim();
  }

  if (projectName) {
    projectName = projectName
      .replace(/[^\w\s\-åæøÅÆØ]/g, '')
      .trim();
  }

  if (!projectName || projectName.length < 2) {
    return null;
  }

  return {
    name: projectName,
    description: description || `Project created from Slack message`,
    identifier: generateProjectIdentifier(projectName)
  };
}

/**
 * Parse structured workflow message from Slack (current Danish format)
 * @param {string} text - The workflow message text
 * @returns {Object|null} - Parsed project information
 */
function parseWorkflowMessage(text) {
  const data = {};
  
  // Extract submitter (who submitted the project)
  const submitterMatch = text.match(/\*Nyt projekt indsendt af\*\s*\n<@([^>]+)>/i);
  if (submitterMatch) {
    data.submitter = submitterMatch[1];
  }

  // Extract client/customer - more flexible regex to handle line breaks
  const clientMatch = text.match(/\*Kunden\/samarbejdspartneren\*\s*\n([^*]+?)(?=\*Navn på projekt\*)/is);
  if (clientMatch) {
    data.client = clientMatch[1].trim().replace(/\n/g, ' ');
  }

  // Extract project name - handle line breaks
  const projectNameMatch = text.match(/\*Navn på projekt\*\s*\n([^*]+?)(?=\*Navn på projektleder)/is);
  if (projectNameMatch) {
    data.projectName = projectNameMatch[1].trim().replace(/\n/g, ' ');
  }

  // Extract project leader - handle @ mentions and line breaks
  const leaderMatch = text.match(/\*Navn på projektleder\/ansvarlig forsker\*\s*\n([^*]+?)(?=\*Om projektet)/is);
  if (leaderMatch) {
    data.projectLeader = leaderMatch[1].trim().replace(/\n/g, ' ').replace(/<@([^>]+)>/g, '$1');
  }

  // Extract project description
  const descriptionMatch = text.match(/\*Om projektet og kompetencebehov\*\s*\n([^*]+?)(?=\*Startdato)/is);
  if (descriptionMatch) {
    data.description = descriptionMatch[1].trim();
  }

  // Extract timeline/dates
  const datesMatch = text.match(/\*Startdato, slutdato og tykkelse på projektet\*\s*\n([^*]+?)(?=\*Indtægt)/is);
  if (datesMatch) {
    data.timeline = datesMatch[1].trim().replace(/\n/g, ' ');
  }

  // Extract budget - handle HTML entities and multiple lines
  const budgetMatch = text.match(/\*Indtægt til A&(?:amp;)?T.*?(\d+)/s);
  if (budgetMatch) {
    data.budget = parseInt(budgetMatch[1]);
  }

  // If we couldn't extract a project name, return null
  if (!data.projectName) {
    console.log('⚠️  Could not extract project name from workflow message');
    return null;
  }

  // Build comprehensive description
  let fullDescription = `**Client:** ${data.client || 'N/A'}\n`;
  fullDescription += `**Project Leader:** ${data.projectLeader || data.submitter || 'N/A'}\n`;
  fullDescription += `**Timeline:** ${data.timeline || 'N/A'}\n`;
  if (data.budget) {
    fullDescription += `**Budget:** ${data.budget.toLocaleString('da-DK')} DKK\n`;
  }
  fullDescription += `\n**Description:**\n${data.description || 'No description provided'}`;

  return {
    name: data.projectName,
    description: fullDescription,
    identifier: generateProjectIdentifier(data.projectName),
    client: data.client,
    projectLeader: data.projectLeader || data.submitter,
    submitter: data.submitter,
    timeline: data.timeline,
    budget: data.budget
  };
}

/**
 * Generate a unique project identifier from the project name
 * @param {string} name - The project name
 * @returns {string} - A URL-safe identifier
 */
function generateProjectIdentifier(name) {
  return name
    .toLowerCase()
    .replace(/[åæø]/g, (match) => {
      const replacements = { 'å': 'aa', 'æ': 'ae', 'ø': 'oe' };
      return replacements[match] || match;
    })
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 50);
}

module.exports = {
  handleSlackEvent,
  parseProjectFromMessage
};
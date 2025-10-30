const axios = require('axios');
const config = require('./config');
const { parseProjectFromMessage } = require('./slack-handler');
const { createOpenProjectProject } = require('./openproject-client');

/**
 * Process all historical Danish project messages from Slack
 */
async function processHistoricalProjects() {
  try {
    console.log('🚀 Starting historical project processing...\n');

    // Get messages from channel
    const historyResponse = await axios.get('https://slack.com/api/conversations.history', {
      headers: {
        'Authorization': `Bearer ${config.slack.botToken}`,
        'Content-Type': 'application/json'
      },
      params: {
        channel: 'CV9QW34G2', // Direct channel ID for #nye_projekter
        limit: 200
      }
    });

    if (!historyResponse.data.ok) {
      throw new Error(`Slack API error: ${historyResponse.data.error}`);
    }

    // Filter for Danish project messages
    const projectMessages = historyResponse.data.messages.filter(msg => 
      msg.text && msg.text.includes('*Nyt projekt indsendt af*')
    );

    console.log(`📊 Found ${projectMessages.length} Danish project messages to process\n`);

    let processedCount = 0;
    let errorCount = 0;
    let skippedCount = 0;

    console.log('⚠️  This will create many projects in OpenProject. Continue? (Press Ctrl+C to cancel)\n');
    
    // Small delay to allow cancellation
    await new Promise(resolve => setTimeout(resolve, 3000));

    console.log('🚀 Starting project creation...\n');

    // Process each message
    for (let i = 0; i < projectMessages.length; i++) {
      const message = projectMessages[i];
      const messageDate = new Date(message.ts * 1000).toLocaleDateString();
      
      console.log(`\n🔄 Processing project ${i + 1}/${projectMessages.length} (${messageDate})...`);
      
      try {
        // Parse the project from the Slack message
        const projectData = parseProjectFromMessage(message);

        if (projectData) {
          console.log(`   📝 Project: "${projectData.name}" by ${projectData.client}`);
          
          // Create project in OpenProject
          const result = await createOpenProjectProject(projectData);
          
          if (result.success) {
            console.log(`   ✅ Created: "${result.project.name}" (ID: ${result.project.id})`);
            processedCount++;
          } else {
            console.log(`   ❌ Failed: ${result.error}`);
            errorCount++;
          }
        } else {
          console.log(`   ⚠️  Could not parse project data`);
          skippedCount++;
        }

        // Add a delay to avoid overwhelming the API and show progress clearly
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Show progress every 10 projects
        if ((i + 1) % 10 === 0) {
          console.log(`\n📊 Progress: ${i + 1}/${projectMessages.length} processed (${processedCount} created, ${errorCount} errors, ${skippedCount} skipped)\n`);
        }

      } catch (error) {
        console.log(`   ❌ Error: ${error.message}`);
        errorCount++;
      }
    }

    console.log('\n📈 Final Summary:');
    console.log(`   ✅ Successfully created: ${processedCount} projects`);
    console.log(`   ❌ Errors: ${errorCount} projects`);
    console.log(`   ⚠️  Skipped: ${skippedCount} projects`);
    console.log(`   📊 Total messages: ${projectMessages.length}`);

  } catch (error) {
    console.error('❌ Error in main process:', error.message);
    if (error.response) {
      console.error('Response:', error.response.status, error.response.data);
    }
  }
}

// Run if called directly
if (require.main === module) {
  processHistoricalProjects();
}

module.exports = { processHistoricalProjects };
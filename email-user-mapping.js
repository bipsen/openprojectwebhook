const axios = require('axios');
const config = require('./config');

/**
 * Get user email from Slack user ID
 * @param {string} slackUserId - Slack user ID (like U123456)
 * @returns {string|null} - User email or null if not found
 */
async function getSlackUserEmail(slackUserId) {
    try {
        const response = await axios.get('https://slack.com/api/users.info', {
            headers: {
                'Authorization': `Bearer ${config.slack.botToken}`,
                'Content-Type': 'application/json'
            },
            params: {
                user: slackUserId
            }
        });

        if (response.data.ok && response.data.user && response.data.user.profile) {
            return response.data.user.profile.email || null;
        }

        return null;
    } catch (error) {
        console.error(`Error getting Slack user email for ${slackUserId}:`, error.message);
        return null;
    }
}

/**
 * Get OpenProject user by email (searches by username since usernames are emails)
 * @param {string} email - User email address
 * @returns {Object|null} - OpenProject user object or null
 */
async function getOpenProjectUserByEmail(email) {
    try {
        const client = axios.create({
            baseURL: config.openproject.apiUrl,
            headers: {
                'Authorization': `Basic ${Buffer.from(`apikey:${config.openproject.apiKey}`).toString('base64')}`,
                'Content-Type': 'application/json',
                'Accept': 'application/json'
            }
        });

        // Get all users and find the one with matching username (which is the email)
        const response = await client.get('/api/v3/users');

        if (response.data._embedded && response.data._embedded.elements) {
            // Find user where login (username) matches the email
            const matchingUser = response.data._embedded.elements.find(user => 
                user.login && user.login.toLowerCase() === email.toLowerCase()
            );
            
            return matchingUser || null;
        }

        return null;
    } catch (error) {
        console.error(`Error getting OpenProject user by email ${email}:`, error.message);
        return null;
    }
}

/**
 * Map Slack user ID to OpenProject user ID using email addresses
 * @param {string} slackUserId - Slack user ID
 * @returns {number|null} - OpenProject user ID or null if not found
 */
async function mapSlackUserToOpenProjectByEmail(slackUserId) {
    try {
        // Clean the user ID (remove @ if present)
        const cleanUserId = slackUserId.replace('@', '').replace('<', '').replace('>', '');
        
        console.log(`🔍 Looking up user: ${cleanUserId}`);
        
        // Get email from Slack
        const email = await getSlackUserEmail(cleanUserId);
        if (!email) {
            console.log(`⚠️  Could not get email for Slack user ${cleanUserId}`);
            return null;
        }

        console.log(`📧 Found email: ${email}`);

        // Get OpenProject user by email
        const opUser = await getOpenProjectUserByEmail(email);
        if (!opUser) {
            console.log(`⚠️  Could not find OpenProject user with email ${email}`);
            return null;
        }

        console.log(`✅ Found OpenProject user: ${opUser.name} (ID: ${opUser.id})`);
        return opUser.id;

    } catch (error) {
        console.error(`Error mapping user ${slackUserId}:`, error.message);
        return null;
    }
}

/**
 * Parse timeline string to start and end dates
 * @param {string} timeline - Timeline string like "1.11.2025 - 31.3.2025"
 * @returns {Object} - {startDate, endDate} or null
 */
function parseTimeline(timeline) {
    if (!timeline) return null;

    // Match Danish date format: DD.MM.YYYY - DD.MM.YYYY
    const match = timeline.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})\s*-\s*(\d{1,2})\.(\d{1,2})\.(\d{4})/);

    if (match) {
        let [, startDay, startMonth, startYear, endDay, endMonth, endYear] = match;

        // Handle cross-year projects: if end date appears to be before start date, assume next year
        const startDateObj = new Date(parseInt(startYear), parseInt(startMonth) - 1, parseInt(startDay));
        let endDateObj = new Date(parseInt(endYear), parseInt(endMonth) - 1, parseInt(endDay));

        if (endDateObj < startDateObj) {
            // End date is before start date, assume it's next year
            endYear = (parseInt(endYear) + 1).toString();
            endDateObj = new Date(parseInt(endYear), parseInt(endMonth) - 1, parseInt(endDay));
        }

        // Convert to ISO format (YYYY-MM-DD)
        const startDate = `${startYear}-${startMonth.padStart(2, '0')}-${startDay.padStart(2, '0')}`;
        const endDate = `${endYear}-${endMonth.padStart(2, '0')}-${endDay.padStart(2, '0')}`;

        return { startDate, endDate };
    }

    return null;
}

// Test function
async function testEmailMapping() {
    console.log('🧪 Testing email-based user mapping...\n');
    
    // Test with a known user ID
    const testUserId = 'US4DMFJHG'; // From the Slack messages we've seen
    const result = await mapSlackUserToOpenProjectByEmail(testUserId);
    
    console.log(`\\n📊 Result: ${testUserId} -> ${result}`);
}

module.exports = {
    mapSlackUserToOpenProjectByEmail,
    parseTimeline,
    getSlackUserEmail,
    getOpenProjectUserByEmail,
    testEmailMapping
};

// Run test if called directly
if (require.main === module) {
    testEmailMapping();
}
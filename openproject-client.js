const axios = require('axios');
const config = require('./config');
const { mapSlackUserToOpenProjectByEmail, parseTimeline } = require('./email-user-mapping');

/**
 * OpenProject API client for creating and managing projects
 */
class OpenProjectClient {
  constructor() {
    this.baseURL = config.openproject.apiUrl;
    this.apiKey = config.openproject.apiKey;
    
    // Create axios instance with common configuration
    this.client = axios.create({
      baseURL: this.baseURL,
      headers: {
        'Authorization': `Basic ${Buffer.from(`apikey:${this.apiKey}`).toString('base64')}`,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      timeout: 30000 // 30 second timeout
    });
  }

  /**
   * Create a new project in OpenProject
   * @param {Object} projectData - Project information
   * @returns {Object} - Result object with success status
   */
  async createProject(projectData) {
    try {
      console.log('🔄 Creating OpenProject project:', projectData.name);

      // Check if project already exists
      const existingProject = await this.findProjectByIdentifier(projectData.identifier);
      if (existingProject) {
        return {
          success: false,
          error: `Project with identifier '${projectData.identifier}' already exists`,
          project: existingProject
        };
      }

      // Prepare project payload according to OpenProject API v3 spec
      const payload = {
        name: projectData.name,
        identifier: projectData.identifier,
        description: {
          format: 'markdown',
          raw: projectData.description
        },
        status: {
          id: 1,
          name: 'active'
        },
        public: false
      };

      // Add status explanation if we have metadata (from workflow)
      if (projectData.metadata) {
        const statusInfo = [];
        if (projectData.metadata.client) statusInfo.push(`Client: ${projectData.metadata.client}`);
        if (projectData.metadata.projectLeader) statusInfo.push(`Lead: ${projectData.metadata.projectLeader}`);
        if (projectData.metadata.budget) statusInfo.push(`Budget: ${projectData.metadata.budget.toLocaleString('da-DK')} DKK`);
        if (projectData.metadata.timeline) statusInfo.push(`Timeline: ${projectData.metadata.timeline}`);

        if (statusInfo.length > 0) {
          payload.statusExplanation = {
            format: 'plain',
            raw: statusInfo.join(' | ')
          };
        }
      }

      console.log('📤 Sending project data to OpenProject:', payload);

      const response = await this.client.post('/api/v3/projects', payload);
      
      console.log('✅ Project created successfully:', {
        id: response.data.id,
        name: response.data.name,
        identifier: response.data.identifier
      });

      const projectResult = {
        id: response.data.id,
        name: response.data.name,
        identifier: response.data.identifier,
        description: response.data.description,
        url: `${this.baseURL}/projects/${response.data.identifier}`
      };

      let membershipResult = null;
      let workPackageResult = null;

      // Add project manager if we have project leader data
      const projectLeader = projectData.projectLeader || (projectData.metadata && projectData.metadata.projectLeader);
      if (projectLeader) {
        const userId = await mapSlackUserToOpenProjectByEmail(projectLeader);
        if (userId) {
          console.log(`👤 Adding project manager: ${projectLeader} -> User ID ${userId}`);
          
          try {
            membershipResult = await this.addProjectMember(response.data.id, userId, 'Project admin');
          } catch (error) {
            console.warn('⚠️ Could not add project member:', error.message);
          }
        } else {
          console.warn(`⚠️ Could not find OpenProject user for Slack user: ${projectLeader}`);
        }
      }

      // Create timeline work package if we have timeline data
      const timeline = projectData.timeline || (projectData.metadata && projectData.metadata.timeline);
      if (timeline) {
        const timelineData = parseTimeline(timeline);
        if (timelineData) {
          console.log(`📅 Creating timeline work package: ${timelineData.startDate} - ${timelineData.endDate}`);
          
          try {
            const assigneeId = projectLeader ? await mapSlackUserToOpenProjectByEmail(projectLeader) : null;
            workPackageResult = await this.createTimelineWorkPackage(response.data.id, {
              name: `${projectData.name} - Project Timeline`,
              startDate: timelineData.startDate,
              endDate: timelineData.endDate,
              assigneeId: assigneeId
            });
          } catch (error) {
            console.warn('⚠️ Could not create timeline work package:', error.message);
          }
        }
      }

      const result = {
        success: true,
        project: projectResult
      };

      // Add membership and work package results if they were created
      if (membershipResult && membershipResult.success) {
        result.membership = membershipResult.membership;
      }

      if (workPackageResult && workPackageResult.success) {
        result.timelineWorkPackage = workPackageResult.workPackage;
      }

      return result;

    } catch (error) {
      console.error('❌ Error creating OpenProject project:', error.message);
      
      if (error.response) {
        console.error('API Response:', error.response.status, error.response.data);
        return {
          success: false,
          error: `OpenProject API error: ${error.response.status} - ${JSON.stringify(error.response.data)}`,
          statusCode: error.response.status
        };
      }

      return {
        success: false,
        error: `Network error: ${error.message}`
      };
    }
  }

  /**
   * Find a project by its identifier
   * @param {string} identifier - Project identifier
   * @returns {Object|null} - Project data or null if not found
   */
  async findProjectByIdentifier(identifier) {
    try {
      const response = await this.client.get(`/api/v3/projects/${identifier}`);
      return response.data;
    } catch (error) {
      if (error.response && error.response.status === 404) {
        return null; // Project not found
      }
      throw error; // Re-throw other errors
    }
  }

  /**
   * Add a member to a project
   * @param {number} projectId - Project ID
   * @param {number} userId - User ID
   * @param {string} roleName - Role name (default: 'Project admin')
   * @returns {Object} - Result object
   */
  async addProjectMember(projectId, userId, roleName = 'Project admin') {
    try {
      // First, get available roles to find the role ID
      const rolesResponse = await this.client.get('/api/v3/roles');
      const roles = rolesResponse.data._embedded.elements;
      const role = roles.find(r => r.name === roleName) || roles.find(r => r.name === 'Project admin') || roles.find(r => r.name === 'Member') || roles[0];
      
      if (!role) {
        throw new Error('No suitable role found');
      }

      const membershipPayload = {
        principal: { href: `/api/v3/users/${userId}` },
        project: { href: `/api/v3/projects/${projectId}` },
        roles: [{ href: `/api/v3/roles/${role.id}` }]
      };

      const response = await this.client.post('/api/v3/memberships', membershipPayload);
      
      console.log(`✅ Added user ${userId} to project ${projectId} as ${role.name}`);
      return { success: true, membership: response.data };
      
    } catch (error) {
      console.error(`❌ Error adding project member:`, error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Create a timeline work package for the project
   * @param {number} projectId - Project ID
   * @param {Object} workPackageData - Work package data
   * @returns {Object} - Result object
   */
  async createTimelineWorkPackage(projectId, workPackageData) {
    try {
      const workPackagePayload = {
        subject: workPackageData.name,
        description: {
          format: 'plain',
          raw: 'Project timeline automatically created from Slack workflow'
        },
        project: { href: `/api/v3/projects/${projectId}` },
        type: { href: `/api/v3/types/3` }, // Summary task
        status: { href: `/api/v3/statuses/1` }, // New
        startDate: workPackageData.startDate,
        dueDate: workPackageData.endDate
      };

      // Add assignee if provided
      if (workPackageData.assigneeId) {
        workPackagePayload.assignee = { href: `/api/v3/users/${workPackageData.assigneeId}` };
      }

      const response = await this.client.post('/api/v3/work_packages', workPackagePayload);
      
      console.log(`✅ Created timeline work package: ${workPackageData.name}`);
      return { success: true, workPackage: response.data };
      
    } catch (error) {
      console.error(`❌ Error creating work package:`, error.response?.data || error.message);
      return { success: false, error: error.message };
    }
  }

  /**
   * Test the connection to OpenProject
   * @returns {Object} - Connection test result
   */
  async testConnection() {
    try {
      console.log('🔍 Testing OpenProject connection...');
      const response = await this.client.get('/api/v3/projects', {
        params: { pageSize: 1 } // Just get one project to test
      });
      
      console.log('✅ OpenProject connection successful');
      return {
        success: true,
        message: 'Connection to OpenProject successful',
        totalProjects: response.data.total
      };
    } catch (error) {
      console.error('❌ OpenProject connection failed:', error.message);
      
      if (error.response) {
        return {
          success: false,
          error: `API error: ${error.response.status} - ${error.response.statusText}`,
          statusCode: error.response.status
        };
      }

      return {
        success: false,
        error: `Network error: ${error.message}`
      };
    }
  }
}

// Create singleton instance
const openProjectClient = new OpenProjectClient();

/**
 * Create a new project in OpenProject
 * @param {Object} projectInfo - Project information from Slack
 * @returns {Object} - Result object
 */
async function createOpenProjectProject(projectInfo) {
  return await openProjectClient.createProject(projectInfo);
}

/**
 * Test OpenProject connection
 * @returns {Object} - Test result
 */
async function testOpenProjectConnection() {
  return await openProjectClient.testConnection();
}

module.exports = {
  createOpenProjectProject,
  testOpenProjectConnection,
  OpenProjectClient
};
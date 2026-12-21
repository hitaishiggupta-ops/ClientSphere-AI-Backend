const env = require('./config/env');

const auth = [{ BearerAuth: [] }];

const swaggerSpec = {
  openapi: '3.0.3',
  info: {
    title: 'ClientSphere AI Backend API',
    version: '1.0.0',
    description:
      'REST API documentation for ClientSphere AI — 18 Sequelize models, JWT refresh & token_version auth, RBAC & tenant scoping, 7-factor Health Score, Attention Queue, Timezone Slot Finder, 8 Follow-up Rules, SLA Escalation, 5 IST Cron Jobs, Socket.IO Notifications, and AI Assistant.',
  },
  servers: [
    { url: `${env.appUrl}/api/v1`, description: 'Local / Configured API Server' },
  ],
  components: {
    securitySchemes: {
      BearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
  },
  paths: {
    '/health': { get: { tags: ['Health'], summary: 'Service & DB health check', responses: { 200: { description: 'Healthy' } } } },
    '/auth/register': { post: { tags: ['Auth'], summary: 'Create a user account (admin only)', security: auth, responses: { 201: { description: 'Created' } } } },
    '/auth/forgot-password': { post: { tags: ['Auth'], summary: 'Request a password reset e-mail (same reply for any address)', responses: { 200: { description: 'Accepted' } } } },
    '/auth/reset-password': { post: { tags: ['Auth'], summary: 'Set a new password with the e-mailed token', responses: { 200: { description: 'Password reset' } } } },
    '/clients/{id}/contacts': {
      get: { tags: ['Contacts'], summary: 'List contacts of one client', security: auth, responses: { 200: { description: 'Contacts' } } },
      post: { tags: ['Contacts'], summary: 'Add a contact to one client', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/scheduler/world-clock': { get: { tags: ['Scheduler'], summary: 'Local time and working-hours status of every client', security: auth, responses: { 200: { description: 'World clock' } } } },
    '/alerts/{id}/snooze': { post: { tags: ['Alerts'], summary: 'Snooze an alert for N hours (1-720)', security: auth, responses: { 200: { description: 'Snoozed' } } } },
    '/reports/weekly': { get: { tags: ['Reports'], summary: 'Last 7 days summary for the caller\'s clients', security: auth, responses: { 200: { description: 'Weekly report' } } } },
    '/reports/manager-performance': { get: { tags: ['Reports'], summary: 'Per-manager scorecard (admin sees all, manager sees self)', security: auth, responses: { 200: { description: 'Scorecard' } } } },
    '/auth/login': { post: { tags: ['Auth'], summary: 'Sign in (rate-limited: 20/15min)', responses: { 200: { description: 'JWT tokens' } } } },
    '/auth/refresh': { post: { tags: ['Auth'], summary: 'Refresh JWT access token', responses: { 200: { description: 'New token pair' } } } },
    '/auth/logout': { post: { tags: ['Auth'], summary: 'Revoke tokens via token_version', security: auth, responses: { 200: { description: 'Logged out' } } } },
    '/auth/me': { get: { tags: ['Auth'], summary: 'Get current user', security: auth, responses: { 200: { description: 'User profile' } } } },
    '/auth/change-password': { post: { tags: ['Auth'], summary: 'Change password & revoke tokens', security: auth, responses: { 200: { description: 'Updated' } } } },

    '/clients': {
      get: { tags: ['Clients'], summary: 'List scoped clients', security: auth, responses: { 200: { description: 'Client list' } } },
      post: { tags: ['Clients'], summary: 'Create client (audited)', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/clients/{id}': {
      get: { tags: ['Clients'], summary: 'Get client', security: auth, responses: { 200: { description: 'Client' } } },
      patch: { tags: ['Clients'], summary: 'Update client (audited)', security: auth, responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Clients'], summary: 'Delete client (audited)', security: auth, responses: { 200: { description: 'Deleted' } } },
    },
    '/clients/{id}/summary': { get: { tags: ['Clients'], summary: '360 client summary', security: auth, responses: { 200: { description: 'Summary' } } } },
    '/clients/{id}/recalculate-health': { post: { tags: ['Clients'], summary: 'Recalculate 7-factor health score', security: auth, responses: { 200: { description: 'Health result' } } } },

    '/contacts': {
      get: { tags: ['Contacts'], summary: 'List contacts', security: auth, responses: { 200: { description: 'Contacts' } } },
      post: { tags: ['Contacts'], summary: 'Create contact', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/contacts/{id}': {
      patch: { tags: ['Contacts'], summary: 'Update contact', security: auth, responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Contacts'], summary: 'Delete contact', security: auth, responses: { 200: { description: 'Deleted' } } },
    },

    '/projects': {
      get: { tags: ['Projects'], summary: 'List projects', security: auth, responses: { 200: { description: 'Projects' } } },
      post: { tags: ['Projects'], summary: 'Create project (audited)', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/projects/{id}': {
      get: { tags: ['Projects'], summary: 'Get project', security: auth, responses: { 200: { description: 'Project' } } },
      patch: { tags: ['Projects'], summary: 'Update project (audited)', security: auth, responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Projects'], summary: 'Delete project (audited)', security: auth, responses: { 200: { description: 'Deleted' } } },
    },
    '/projects/{id}/milestones': { post: { tags: ['Projects'], summary: 'Add milestone', security: auth, responses: { 201: { description: 'Created' } } } },
    '/projects/milestones/{milestoneId}': { patch: { tags: ['Projects'], summary: 'Update milestone', security: auth, responses: { 200: { description: 'Updated' } } } },

    '/documents': { get: { tags: ['Documents'], summary: 'List documents', security: auth, responses: { 200: { description: 'Documents' } } } },
    '/documents/upload': { post: { tags: ['Documents'], summary: 'Upload document (10MB max)', security: auth, responses: { 201: { description: 'Uploaded' } } } },
    '/documents/{id}/download': { get: { tags: ['Documents'], summary: 'Download document', security: auth, responses: { 200: { description: 'File stream' } } } },
    '/documents/{id}': { delete: { tags: ['Documents'], summary: 'Delete document', security: auth, responses: { 200: { description: 'Deleted' } } } },

    '/interactions': {
      get: { tags: ['Interactions'], summary: 'List interactions', security: auth, responses: { 200: { description: 'Interactions' } } },
      post: { tags: ['Interactions'], summary: 'Log interaction + auto sentiment', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/interactions/{id}': { delete: { tags: ['Interactions'], summary: 'Delete interaction', security: auth, responses: { 200: { description: 'Deleted' } } } },

    '/promises': {
      get: { tags: ['Promises'], summary: 'List promises', security: auth, responses: { 200: { description: 'Promises' } } },
      post: { tags: ['Promises'], summary: 'Create promise', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/promises/{id}': {
      patch: { tags: ['Promises'], summary: 'Update promise', security: auth, responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Promises'], summary: 'Delete promise', security: auth, responses: { 200: { description: 'Deleted' } } },
    },

    '/scheduler/slots': { post: { tags: ['Scheduler'], summary: 'Find 30-min IANA timezone slots (with amber fallback)', security: auth, responses: { 200: { description: 'Slots' } } } },

    '/meetings': {
      get: { tags: ['Meetings'], summary: 'List meetings', security: auth, responses: { 200: { description: 'Meetings' } } },
      post: { tags: ['Meetings'], summary: 'Schedule meeting', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/meetings/{id}': {
      patch: { tags: ['Meetings'], summary: 'Update meeting', security: auth, responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Meetings'], summary: 'Delete meeting', security: auth, responses: { 200: { description: 'Deleted' } } },
    },

    '/alerts': { get: { tags: ['Alerts'], summary: 'List alerts', security: auth, responses: { 200: { description: 'Alerts' } } } },
    '/alerts/{id}/dismiss': { post: { tags: ['Alerts'], summary: 'Dismiss alert (7-day cooldown)', security: auth, responses: { 200: { description: 'Dismissed' } } } },
    '/alerts/{id}/resolve': { post: { tags: ['Alerts'], summary: 'Resolve alert', security: auth, responses: { 200: { description: 'Resolved' } } } },
    '/alerts/scan/{clientId}': { post: { tags: ['Alerts'], summary: 'Evaluate 8 follow-up rules for client', security: auth, responses: { 200: { description: 'Sync result' } } } },

    '/dashboard': { get: { tags: ['Dashboard'], summary: 'KPIs & Attention Queue', security: auth, responses: { 200: { description: 'Dashboard' } } } },

    '/issues': {
      get: { tags: ['Issues'], summary: 'List issues with SLA escalation', security: auth, responses: { 200: { description: 'Issues' } } },
      post: { tags: ['Issues'], summary: 'Create issue', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/issues/{id}': {
      get: { tags: ['Issues'], summary: 'Get issue + comments', security: auth, responses: { 200: { description: 'Issue' } } },
      patch: { tags: ['Issues'], summary: 'Update issue', security: auth, responses: { 200: { description: 'Updated' } } },
    },
    '/issues/{id}/comments': { post: { tags: ['Issues'], summary: 'Add issue comment', security: auth, responses: { 201: { description: 'Created' } } } },

    '/invoices': {
      get: { tags: ['Invoices'], summary: 'List invoices', security: auth, responses: { 200: { description: 'Invoices' } } },
      post: { tags: ['Invoices'], summary: 'Create invoice (audited)', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/invoices/{id}': {
      patch: { tags: ['Invoices'], summary: 'Update invoice (audited)', security: auth, responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Invoices'], summary: 'Delete invoice (audited)', security: auth, responses: { 200: { description: 'Deleted' } } },
    },
    '/invoices/{id}/pay': { post: { tags: ['Invoices'], summary: 'Record invoice payment (audited)', security: auth, responses: { 200: { description: 'Paid' } } } },

    '/notifications': { get: { tags: ['Notifications'], summary: 'List user notifications', security: auth, responses: { 200: { description: 'Notifications' } } } },
    '/notifications/read-all': { patch: { tags: ['Notifications'], summary: 'Mark all read', security: auth, responses: { 200: { description: 'Updated' } } } },
    '/notifications/{id}/read': { patch: { tags: ['Notifications'], summary: 'Mark notification read', security: auth, responses: { 200: { description: 'Updated' } } } },

    '/ai/status': { get: { tags: ['AI'], summary: 'Gemini / offline fallback status', security: auth, responses: { 200: { description: 'AI status' } } } },
    '/ai/clients/{id}/summarize': { post: { tags: ['AI'], summary: 'Summarize scoped client', security: auth, responses: { 200: { description: 'Summary' } } } },
    '/ai/email-draft': { post: { tags: ['AI'], summary: 'Draft follow-up email', security: auth, responses: { 200: { description: 'Draft' } } } },
    '/ai/ask': { post: { tags: ['AI'], summary: 'Ask scoped AI assistant', security: auth, responses: { 200: { description: 'Answer' } } } },

    '/reports/health-trends': { get: { tags: ['Reports'], summary: 'Health history trends', security: auth, responses: { 200: { description: 'Trends' } } } },
    '/reports/sla-compliance': { get: { tags: ['Reports'], summary: 'SLA compliance metrics', security: auth, responses: { 200: { description: 'SLA metrics' } } } },
    '/reports/revenue': { get: { tags: ['Reports'], summary: 'MRR & invoice collection', security: auth, responses: { 200: { description: 'Revenue' } } } },

    '/portal/overview': { get: { tags: ['Portal'], summary: 'Client portal overview', security: auth, responses: { 200: { description: 'Overview' } } } },
    '/portal/projects': { get: { tags: ['Portal'], summary: 'Client portal projects', security: auth, responses: { 200: { description: 'Projects' } } } },
    '/portal/invoices': { get: { tags: ['Portal'], summary: 'Client portal invoices', security: auth, responses: { 200: { description: 'Invoices' } } } },
    '/portal/documents': { get: { tags: ['Portal'], summary: 'Client portal public documents only', security: auth, responses: { 200: { description: 'Public documents' } } } },
    '/portal/issues': { get: { tags: ['Portal'], summary: 'Client portal issues (hiding internal comments)', security: auth, responses: { 200: { description: 'Issues' } } } },
    '/portal/issues/{id}/comments': { get: { tags: ['Portal'], summary: 'Public issue comments only', security: auth, responses: { 200: { description: 'Comments' } } } },

    '/admin/users': {
      get: { tags: ['Admin'], summary: 'List users', security: auth, responses: { 200: { description: 'Users' } } },
      post: { tags: ['Admin'], summary: 'Create user', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/admin/users/{id}': {
      patch: { tags: ['Admin'], summary: 'Update user', security: auth, responses: { 200: { description: 'Updated' } } },
      delete: { tags: ['Admin'], summary: 'Deactivate a user and revoke their tokens', security: auth, responses: { 200: { description: 'Deactivated' } } },
    },
    '/admin/settings': { get: { tags: ['Admin'], summary: 'Get system settings', security: auth, responses: { 200: { description: 'Settings' } } } },
    '/admin/settings/{key}': { put: { tags: ['Admin'], summary: 'Update setting (audited)', security: auth, responses: { 200: { description: 'Updated' } } } },
    '/admin/holidays': {
      get: { tags: ['Admin'], summary: 'List holidays', security: auth, responses: { 200: { description: 'Holidays' } } },
      post: { tags: ['Admin'], summary: 'Create holiday', security: auth, responses: { 201: { description: 'Created' } } },
    },
    '/admin/holidays/{id}': { delete: { tags: ['Admin'], summary: 'Delete holiday', security: auth, responses: { 200: { description: 'Deleted' } } } },
    '/admin/audit-logs': { get: { tags: ['Admin'], summary: 'View audit logs', security: auth, responses: { 200: { description: 'Audit logs' } } } },
    '/admin/jobs': { get: { tags: ['Admin'], summary: 'List 5 IST cron jobs', security: auth, responses: { 200: { description: 'Jobs' } } } },
    '/admin/jobs/{name}/run': { post: { tags: ['Admin'], summary: 'Manually trigger a cron job', security: auth, responses: { 200: { description: 'Job result' } } } },
  },
};

module.exports = swaggerSpec;

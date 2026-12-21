const { Sequelize } = require('sequelize');
const { sequelize } = require('../config/db');

// Load all 18 Sequelize models
const User = require('./User')(sequelize);
const Client = require('./Client')(sequelize);
const Contact = require('./Contact')(sequelize);
const Project = require('./Project')(sequelize);
const Milestone = require('./Milestone')(sequelize);
const Interaction = require('./Interaction')(sequelize);
const Meeting = require('./Meeting')(sequelize);
const ClientPromise = require('./ClientPromise')(sequelize);
const Invoice = require('./Invoice')(sequelize);
const Issue = require('./Issue')(sequelize);
const IssueComment = require('./IssueComment')(sequelize);
const Alert = require('./Alert')(sequelize);
const HealthHistory = require('./HealthHistory')(sequelize);
const Notification = require('./Notification')(sequelize);
const Document = require('./Document')(sequelize);
const Setting = require('./Setting')(sequelize);
const Holiday = require('./Holiday')(sequelize);
const AuditLog = require('./AuditLog')(sequelize);

// ==================== ASSOCIATIONS & CASCADE DELETES ====================

// User <-> Client (account owner & portal user)
User.hasMany(Client, { foreignKey: 'ownerId', as: 'ownedClients', onDelete: 'SET NULL' });
Client.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });

Client.hasMany(User, { foreignKey: 'clientId', as: 'portalUsers', onDelete: 'SET NULL' });
User.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });

// Client <-> Contact (CASCADE)
Client.hasMany(Contact, { foreignKey: 'clientId', as: 'contacts', onDelete: 'CASCADE', hooks: true });
Contact.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });

// Client <-> Project <-> Milestone (CASCADE)
Client.hasMany(Project, { foreignKey: 'clientId', as: 'projects', onDelete: 'CASCADE', hooks: true });
Project.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
User.hasMany(Project, { foreignKey: 'managerId', as: 'managedProjects', onDelete: 'SET NULL' });
Project.belongsTo(User, { foreignKey: 'managerId', as: 'manager' });

Project.hasMany(Milestone, { foreignKey: 'projectId', as: 'milestones', onDelete: 'CASCADE', hooks: true });
Milestone.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });

// Client / Contact / User <-> Interaction (CASCADE on Client)
Client.hasMany(Interaction, { foreignKey: 'clientId', as: 'interactions', onDelete: 'CASCADE', hooks: true });
Interaction.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
Contact.hasMany(Interaction, { foreignKey: 'contactId', as: 'interactions', onDelete: 'SET NULL' });
Interaction.belongsTo(Contact, { foreignKey: 'contactId', as: 'contact' });
User.hasMany(Interaction, { foreignKey: 'userId', as: 'interactions', onDelete: 'CASCADE' });
Interaction.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Client / User <-> Meeting (CASCADE on Client)
Client.hasMany(Meeting, { foreignKey: 'clientId', as: 'meetings', onDelete: 'CASCADE', hooks: true });
Meeting.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
User.hasMany(Meeting, { foreignKey: 'organizerId', as: 'organizedMeetings', onDelete: 'CASCADE' });
Meeting.belongsTo(User, { foreignKey: 'organizerId', as: 'organizer' });

// Client / User <-> ClientPromise (promises table, CASCADE on Client)
Client.hasMany(ClientPromise, { foreignKey: 'clientId', as: 'promises', onDelete: 'CASCADE', hooks: true });
ClientPromise.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
User.hasMany(ClientPromise, { foreignKey: 'ownerId', as: 'promises', onDelete: 'CASCADE' });
ClientPromise.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });

// Client / Project <-> Invoice (CASCADE on Client)
Client.hasMany(Invoice, { foreignKey: 'clientId', as: 'invoices', onDelete: 'CASCADE', hooks: true });
Invoice.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
Project.hasMany(Invoice, { foreignKey: 'projectId', as: 'invoices', onDelete: 'SET NULL' });
Invoice.belongsTo(Project, { foreignKey: 'projectId', as: 'project' });

// Client / User <-> Issue <-> IssueComment (CASCADE)
Client.hasMany(Issue, { foreignKey: 'clientId', as: 'issues', onDelete: 'CASCADE', hooks: true });
Issue.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
User.hasMany(Issue, { foreignKey: 'assigneeId', as: 'assignedIssues', onDelete: 'SET NULL' });
Issue.belongsTo(User, { foreignKey: 'assigneeId', as: 'assignee' });

Issue.hasMany(IssueComment, { foreignKey: 'issueId', as: 'comments', onDelete: 'CASCADE', hooks: true });
IssueComment.belongsTo(Issue, { foreignKey: 'issueId', as: 'issue' });
User.hasMany(IssueComment, { foreignKey: 'authorId', as: 'issueComments', onDelete: 'CASCADE' });
IssueComment.belongsTo(User, { foreignKey: 'authorId', as: 'author' });

// Client <-> Alert (CASCADE)
Client.hasMany(Alert, { foreignKey: 'clientId', as: 'alerts', onDelete: 'CASCADE', hooks: true });
Alert.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });

// Client <-> HealthHistory (CASCADE)
Client.hasMany(HealthHistory, { foreignKey: 'clientId', as: 'healthHistory', onDelete: 'CASCADE', hooks: true });
HealthHistory.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });

// User <-> Notification (CASCADE)
User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications', onDelete: 'CASCADE', hooks: true });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });

// Client / User <-> Document (CASCADE on Client)
Client.hasMany(Document, { foreignKey: 'clientId', as: 'documents', onDelete: 'CASCADE', hooks: true });
Document.belongsTo(Client, { foreignKey: 'clientId', as: 'client' });
User.hasMany(Document, { foreignKey: 'uploadedById', as: 'uploadedDocuments', onDelete: 'CASCADE' });
Document.belongsTo(User, { foreignKey: 'uploadedById', as: 'uploadedBy' });

// User <-> AuditLog (SET NULL on User)
User.hasMany(AuditLog, { foreignKey: 'userId', as: 'auditLogs', onDelete: 'SET NULL' });
AuditLog.belongsTo(User, { foreignKey: 'userId', as: 'user' });

module.exports = {
  sequelize,
  Sequelize,
  User,
  Client,
  Contact,
  Project,
  Milestone,
  Interaction,
  Meeting,
  ClientPromise,
  Invoice,
  Issue,
  IssueComment,
  Alert,
  HealthHistory,
  Notification,
  Document,
  Setting,
  Holiday,
  AuditLog,
};

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Issue = sequelize.define(
    'Issue',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      issueNumber: { type: DataTypes.STRING(40), allowNull: false, unique: true, field: 'issue_number' },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      assigneeId: { type: DataTypes.INTEGER, allowNull: true, field: 'assignee_id' },
      title: { type: DataTypes.STRING(220), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: false },
      priority: { type: DataTypes.ENUM('low', 'medium', 'high', 'critical'), allowNull: false, defaultValue: 'medium' },
      status: {
        type: DataTypes.ENUM('open', 'in_progress', 'waiting_client', 'resolved', 'closed'),
        allowNull: false,
        defaultValue: 'open',
      },
      slaDueAt: { type: DataTypes.DATE, allowNull: false, field: 'sla_due_at' },
      slaBreached: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'sla_breached' },
      resolvedAt: { type: DataTypes.DATE, allowNull: true, field: 'resolved_at' },
    },
    {
      tableName: 'issues',
      underscored: true,
      indexes: [
        { unique: true, fields: ['issue_number'] },
        { fields: ['client_id'] },
        { fields: ['assignee_id'] },
        { fields: ['status'] },
        { fields: ['priority'] },
        { fields: ['sla_due_at'] },
      ],
    }
  );

  return Issue;
};

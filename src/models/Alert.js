const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Alert = sequelize.define(
    'Alert',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      ruleKey: { type: DataTypes.STRING(64), allowNull: true, field: 'rule_key' },
      type: {
        type: DataTypes.ENUM('health_drop', 'churn_risk', 'sla_breach', 'invoice_overdue', 'promise_overdue', 'sentiment_drop', 'interaction_gap', 'milestone_delay'),
        allowNull: false,
      },
      severity: { type: DataTypes.ENUM('low', 'medium', 'high', 'critical'), allowNull: false, defaultValue: 'medium' },
      status: { type: DataTypes.ENUM('open', 'snoozed', 'dismissed', 'resolved'), allowNull: false, defaultValue: 'open' },
      title: { type: DataTypes.STRING(220), allowNull: false },
      message: { type: DataTypes.TEXT, allowNull: false },
      isResolved: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_resolved' },
      dismissedAt: { type: DataTypes.DATE, allowNull: true, field: 'dismissed_at' },
      snoozedUntil: { type: DataTypes.DATE, allowNull: true, field: 'snoozed_until' },
      resolvedAt: { type: DataTypes.DATE, allowNull: true, field: 'resolved_at' },
    },
    {
      tableName: 'alerts',
      underscored: true,
      indexes: [
        { fields: ['client_id'] },
        { fields: ['type'] },
        { fields: ['severity'] },
        { fields: ['is_resolved'] },
      ],
    }
  );

  return Alert;
};

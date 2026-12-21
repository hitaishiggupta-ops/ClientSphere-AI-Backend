const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const AuditLog = sequelize.define(
    'AuditLog',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      userId: { type: DataTypes.INTEGER, allowNull: true, field: 'user_id' },
      action: { type: DataTypes.STRING(100), allowNull: false },
      entityType: { type: DataTypes.STRING(60), allowNull: false, field: 'entity_type' },
      entityId: { type: DataTypes.INTEGER, allowNull: true, field: 'entity_id' },
      details: { type: DataTypes.JSON, allowNull: true, defaultValue: {} },
      ipAddress: { type: DataTypes.STRING(64), allowNull: true, field: 'ip_address' },
    },
    {
      tableName: 'audit_log',
      underscored: true,
      updatedAt: false,
      indexes: [
        { fields: ['user_id'] },
        { fields: ['entity_type', 'entity_id'] },
        { fields: ['action'] },
        { fields: ['created_at'] },
      ],
    }
  );

  return AuditLog;
};

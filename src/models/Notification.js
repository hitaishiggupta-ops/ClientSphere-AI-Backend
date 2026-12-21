const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Notification = sequelize.define(
    'Notification',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      userId: { type: DataTypes.INTEGER, allowNull: false, field: 'user_id' },
      type: { type: DataTypes.STRING(60), allowNull: false, defaultValue: 'system' },
      title: { type: DataTypes.STRING(200), allowNull: false },
      message: { type: DataTypes.TEXT, allowNull: false },
      entityType: { type: DataTypes.STRING(60), allowNull: true, field: 'entity_type' },
      entityId: { type: DataTypes.INTEGER, allowNull: true, field: 'entity_id' },
      isRead: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_read' },
      readAt: { type: DataTypes.DATE, allowNull: true, field: 'read_at' },
    },
    {
      tableName: 'notifications',
      underscored: true,
      indexes: [
        { fields: ['user_id'] },
        { fields: ['is_read'] },
        { fields: ['created_at'] },
      ],
    }
  );

  return Notification;
};

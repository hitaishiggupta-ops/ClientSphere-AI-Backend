const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const ClientPromise = sequelize.define(
    'ClientPromise',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      ownerId: { type: DataTypes.INTEGER, allowNull: false, field: 'owner_id' },
      title: { type: DataTypes.STRING(220), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      dueDateUtc: { type: DataTypes.DATE, allowNull: false, field: 'due_date_utc' },
      status: {
        type: DataTypes.ENUM('open', 'fulfilled', 'overdue', 'cancelled'),
        allowNull: false,
        defaultValue: 'open',
      },
      fulfilledAt: { type: DataTypes.DATE, allowNull: true, field: 'fulfilled_at' },
    },
    {
      tableName: 'promises',
      underscored: true,
      indexes: [
        { fields: ['client_id'] },
        { fields: ['owner_id'] },
        { fields: ['status'] },
        { fields: ['due_date_utc'] },
      ],
    }
  );

  return ClientPromise;
};

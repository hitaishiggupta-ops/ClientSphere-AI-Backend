const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Project = sequelize.define(
    'Project',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      managerId: { type: DataTypes.INTEGER, allowNull: true, field: 'manager_id' },
      name: { type: DataTypes.STRING(180), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      status: {
        type: DataTypes.ENUM('planning', 'active', 'on_hold', 'completed', 'cancelled'),
        allowNull: false,
        defaultValue: 'active',
      },
      priority: { type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'), allowNull: false, defaultValue: 'medium' },
      budget: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        get() {
          const v = this.getDataValue('budget');
          return v === null || v === undefined ? 0 : Number(v);
        },
      },
      progress: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      startDate: { type: DataTypes.DATE, allowNull: true, field: 'start_date' },
      dueDate: { type: DataTypes.DATE, allowNull: true, field: 'due_date' },
    },
    {
      tableName: 'projects',
      underscored: true,
      indexes: [
        { fields: ['client_id'] },
        { fields: ['manager_id'] },
        { fields: ['status'] },
        { fields: ['due_date'] },
      ],
    }
  );

  return Project;
};

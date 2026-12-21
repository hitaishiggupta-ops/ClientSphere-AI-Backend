const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Milestone = sequelize.define(
    'Milestone',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      projectId: { type: DataTypes.INTEGER, allowNull: false, field: 'project_id' },
      title: { type: DataTypes.STRING(200), allowNull: false },
      description: { type: DataTypes.TEXT, allowNull: true },
      status: {
        type: DataTypes.ENUM('pending', 'in_progress', 'completed', 'delayed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      dueDate: { type: DataTypes.DATE, allowNull: true, field: 'due_date' },
      completedAt: { type: DataTypes.DATE, allowNull: true, field: 'completed_at' },
      weight: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 25 },
    },
    {
      tableName: 'milestones',
      underscored: true,
      indexes: [
        { fields: ['project_id'] },
        { fields: ['status'] },
        { fields: ['due_date'] },
      ],
    }
  );

  return Milestone;
};

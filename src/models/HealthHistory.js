const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const HealthHistory = sequelize.define(
    'HealthHistory',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      healthScore: { type: DataTypes.INTEGER, allowNull: false, field: 'health_score' },
      churnRiskScore: { type: DataTypes.INTEGER, allowNull: false, field: 'churn_risk_score' },
      breakdown: { type: DataTypes.JSON, allowNull: true, defaultValue: {} },
      recordedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: 'recorded_at' },
    },
    {
      tableName: 'health_history',
      underscored: true,
      indexes: [
        { fields: ['client_id'] },
        { fields: ['recorded_at'] },
      ],
    }
  );

  return HealthHistory;
};

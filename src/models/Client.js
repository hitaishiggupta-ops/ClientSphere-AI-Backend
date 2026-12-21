const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Client = sequelize.define(
    'Client',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      companyName: { type: DataTypes.STRING(180), allowNull: false, field: 'company_name' },
      country: { type: DataTypes.STRING(80), allowNull: false },
      countryCode: { type: DataTypes.STRING(8), allowNull: false, field: 'country_code' },
      timezone: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'UTC' },
      industry: { type: DataTypes.STRING(100), allowNull: true },
      tier: { type: DataTypes.ENUM('enterprise', 'growth', 'starter'), allowNull: false, defaultValue: 'growth' },
      status: {
        type: DataTypes.ENUM('active', 'onboarding', 'at_risk', 'churned', 'inactive'),
        allowNull: false,
        defaultValue: 'active',
      },
      email: { type: DataTypes.STRING(160), allowNull: true, validate: { isEmail: true } },
      phone: { type: DataTypes.STRING(40), allowNull: true },
      currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'USD' },
      mrr: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        get() {
          const v = this.getDataValue('mrr');
          return v === null || v === undefined ? 0 : Number(v);
        },
      },
      healthScore: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 75, field: 'health_score' },
      churnRiskScore: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 20, field: 'churn_risk_score' },
      ownerId: { type: DataTypes.INTEGER, allowNull: true, field: 'owner_id' },
      onboardingDate: { type: DataTypes.DATE, allowNull: true, field: 'onboarding_date' },
      lastInteractionAt: { type: DataTypes.DATE, allowNull: true, field: 'last_interaction_at' },
      notes: { type: DataTypes.TEXT, allowNull: true },
    },
    {
      tableName: 'clients',
      underscored: true,
      indexes: [
        { fields: ['company_name'] },
        { fields: ['country_code'] },
        { fields: ['timezone'] },
        { fields: ['status'] },
        { fields: ['owner_id'] },
        { fields: ['health_score'] },
      ],
    }
  );

  return Client;
};

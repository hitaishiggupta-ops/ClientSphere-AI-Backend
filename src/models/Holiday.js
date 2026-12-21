const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Holiday = sequelize.define(
    'Holiday',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      countryCode: { type: DataTypes.STRING(8), allowNull: false, field: 'country_code' },
      countryName: { type: DataTypes.STRING(80), allowNull: false, field: 'country_name' },
      timezone: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'UTC' },
      name: { type: DataTypes.STRING(160), allowNull: false },
      holidayDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'holiday_date' },
      isNational: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_national' },
    },
    {
      tableName: 'holidays',
      underscored: true,
      indexes: [
        { fields: ['country_code'] },
        { fields: ['holiday_date'] },
        { unique: true, fields: ['country_code', 'holiday_date', 'name'] },
      ],
    }
  );

  return Holiday;
};

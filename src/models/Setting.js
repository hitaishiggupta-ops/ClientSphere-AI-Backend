const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Setting = sequelize.define(
    'Setting',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      key: { type: DataTypes.STRING(120), allowNull: false, unique: true },
      value: { type: DataTypes.TEXT, allowNull: false },
      description: { type: DataTypes.STRING(300), allowNull: true },
    },
    {
      tableName: 'settings',
      underscored: true,
      indexes: [{ unique: true, fields: ['key'] }],
    }
  );

  return Setting;
};

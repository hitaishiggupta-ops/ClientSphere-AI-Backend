const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Contact = sequelize.define(
    'Contact',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      name: { type: DataTypes.STRING(150), allowNull: false },
      email: { type: DataTypes.STRING(160), allowNull: false, validate: { isEmail: true } },
      phone: { type: DataTypes.STRING(40), allowNull: true },
      designation: { type: DataTypes.STRING(120), allowNull: true },
      timezone: { type: DataTypes.STRING(64), allowNull: true },
      isPrimary: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_primary' },
    },
    {
      tableName: 'contacts',
      underscored: true,
      indexes: [
        { fields: ['client_id'] },
        { fields: ['email'] },
        { fields: ['is_primary'] },
      ],
    }
  );

  return Contact;
};

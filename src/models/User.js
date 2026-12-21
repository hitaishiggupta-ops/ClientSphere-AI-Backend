const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const User = sequelize.define(
    'User',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      email: {
        type: DataTypes.STRING(160),
        allowNull: false,
        unique: true,
        validate: { isEmail: true },
        set(val) {
          this.setDataValue('email', String(val).trim().toLowerCase());
        },
      },
      passwordHash: { type: DataTypes.STRING(255), allowNull: false, field: 'password_hash' },
      role: {
        type: DataTypes.ENUM('admin', 'manager', 'client'),
        allowNull: false,
        defaultValue: 'manager',
      },
      clientId: { type: DataTypes.INTEGER, allowNull: true, field: 'client_id' },
      timezone: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'Asia/Kolkata' },
      phone: { type: DataTypes.STRING(40), allowNull: true },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
      lastLoginAt: { type: DataTypes.DATE, allowNull: true, field: 'last_login_at' },
      tokenVersion: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'token_version' },
      refreshTokenHash: { type: DataTypes.STRING(255), allowNull: true, field: 'refresh_token_hash' },
      resetTokenHash: { type: DataTypes.STRING(255), allowNull: true, field: 'reset_token_hash' },
      resetTokenExpiresAt: { type: DataTypes.DATE, allowNull: true, field: 'reset_token_expires_at' },
    },
    {
      tableName: 'users',
      underscored: true,
      defaultScope: {
        attributes: { exclude: ['passwordHash', 'refreshTokenHash', 'resetTokenHash', 'resetTokenExpiresAt'] },
      },
      scopes: {
        withPassword: { attributes: {} },
      },
      indexes: [
        { unique: true, fields: ['email'] },
        { fields: ['role'] },
        { fields: ['client_id'] },
      ],
    }
  );

  User.prototype.toJSON = function toJSON() {
    const values = { ...this.get() };
    delete values.passwordHash;
    delete values.refreshTokenHash;
    delete values.resetTokenHash;
    delete values.resetTokenExpiresAt;
    return values;
  };

  return User;
};

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Interaction = sequelize.define(
    'Interaction',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      contactId: { type: DataTypes.INTEGER, allowNull: true, field: 'contact_id' },
      userId: { type: DataTypes.INTEGER, allowNull: false, field: 'user_id' },
      channel: {
        type: DataTypes.ENUM('email', 'call', 'meeting', 'slack', 'whatsapp', 'note'),
        allowNull: false,
        defaultValue: 'email',
      },
      subject: { type: DataTypes.STRING(220), allowNull: false },
      summary: { type: DataTypes.TEXT, allowNull: false },
      sentimentScore: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0, field: 'sentiment_score' },
      sentimentLabel: {
        type: DataTypes.ENUM('positive', 'neutral', 'negative'),
        allowNull: false,
        defaultValue: 'neutral',
        field: 'sentiment_label',
      },
      occurredAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: 'occurred_at' },
    },
    {
      tableName: 'interactions',
      underscored: true,
      indexes: [
        { fields: ['client_id'] },
        { fields: ['user_id'] },
        { fields: ['channel'] },
        { fields: ['occurred_at'] },
      ],
    }
  );

  return Interaction;
};

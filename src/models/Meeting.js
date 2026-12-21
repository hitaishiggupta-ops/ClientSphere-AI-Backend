const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Meeting = sequelize.define(
    'Meeting',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      organizerId: { type: DataTypes.INTEGER, allowNull: false, field: 'organizer_id' },
      title: { type: DataTypes.STRING(200), allowNull: false },
      agenda: { type: DataTypes.TEXT, allowNull: true },
      meetingLink: { type: DataTypes.STRING(400), allowNull: true, field: 'meeting_link' },
      timezone: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'UTC' },
      startTimeUtc: { type: DataTypes.DATE, allowNull: false, field: 'start_time_utc' },
      endTimeUtc: { type: DataTypes.DATE, allowNull: false, field: 'end_time_utc' },
      status: {
        type: DataTypes.ENUM('scheduled', 'completed', 'cancelled', 'no_show'),
        allowNull: false,
        defaultValue: 'scheduled',
      },
      reminderSent: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'reminder_sent' },
    },
    {
      tableName: 'meetings',
      underscored: true,
      indexes: [
        { fields: ['client_id'] },
        { fields: ['organizer_id'] },
        { fields: ['start_time_utc'] },
        { fields: ['status'] },
      ],
    }
  );

  return Meeting;
};

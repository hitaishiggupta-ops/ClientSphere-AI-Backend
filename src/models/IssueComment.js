const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const IssueComment = sequelize.define(
    'IssueComment',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      issueId: { type: DataTypes.INTEGER, allowNull: false, field: 'issue_id' },
      authorId: { type: DataTypes.INTEGER, allowNull: false, field: 'author_id' },
      body: { type: DataTypes.TEXT, allowNull: false },
      isInternal: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_internal' },
    },
    {
      tableName: 'issue_comments',
      underscored: true,
      indexes: [
        { fields: ['issue_id'] },
        { fields: ['author_id'] },
      ],
    }
  );

  return IssueComment;
};

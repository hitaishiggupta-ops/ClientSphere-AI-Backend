const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Document = sequelize.define(
    'Document',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      uploadedById: { type: DataTypes.INTEGER, allowNull: false, field: 'uploaded_by_id' },
      title: { type: DataTypes.STRING(200), allowNull: false },
      originalFilename: { type: DataTypes.STRING(255), allowNull: false, field: 'original_filename' },
      storedFilename: { type: DataTypes.STRING(255), allowNull: false, field: 'stored_filename' },
      mimeType: { type: DataTypes.STRING(150), allowNull: false, field: 'mime_type' },
      fileSize: { type: DataTypes.INTEGER, allowNull: false, field: 'file_size' },
      category: {
        type: DataTypes.ENUM('contract', 'proposal', 'invoice', 'report', 'deliverable', 'other'),
        allowNull: false,
        defaultValue: 'other',
      },
      isPublic: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_public' },
    },
    {
      tableName: 'documents',
      underscored: true,
      indexes: [
        { fields: ['client_id'] },
        { fields: ['uploaded_by_id'] },
        { fields: ['category'] },
      ],
    }
  );

  return Document;
};

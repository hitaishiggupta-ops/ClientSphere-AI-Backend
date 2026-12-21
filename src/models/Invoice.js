const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Invoice = sequelize.define(
    'Invoice',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      invoiceNumber: { type: DataTypes.STRING(50), allowNull: false, unique: true, field: 'invoice_number' },
      clientId: { type: DataTypes.INTEGER, allowNull: false, field: 'client_id' },
      projectId: { type: DataTypes.INTEGER, allowNull: true, field: 'project_id' },
      currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'USD' },
      amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        get() {
          const v = this.getDataValue('amount');
          return v === null || v === undefined ? 0 : Number(v);
        },
      },
      amountPaid: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
        field: 'amount_paid',
        get() {
          const v = this.getDataValue('amountPaid');
          return v === null || v === undefined ? 0 : Number(v);
        },
      },
      status: {
        type: DataTypes.ENUM('draft', 'sent', 'partial', 'paid', 'overdue', 'void'),
        allowNull: false,
        defaultValue: 'sent',
      },
      issueDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: 'issue_date' },
      dueDate: { type: DataTypes.DATE, allowNull: false, field: 'due_date' },
      paidAt: { type: DataTypes.DATE, allowNull: true, field: 'paid_at' },
      notes: { type: DataTypes.TEXT, allowNull: true },
    },
    {
      tableName: 'invoices',
      underscored: true,
      indexes: [
        { unique: true, fields: ['invoice_number'] },
        { fields: ['client_id'] },
        { fields: ['status'] },
        { fields: ['due_date'] },
      ],
    }
  );

  return Invoice;
};

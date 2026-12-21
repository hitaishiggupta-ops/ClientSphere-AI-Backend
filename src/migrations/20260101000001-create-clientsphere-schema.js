'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const ts = {
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    };

    // 1. users
    await queryInterface.createTable('users', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      name: { type: Sequelize.STRING(150), allowNull: false },
      email: { type: Sequelize.STRING(160), allowNull: false, unique: true },
      password_hash: { type: Sequelize.STRING(255), allowNull: false },
      role: { type: Sequelize.ENUM('admin', 'manager', 'account_manager', 'client'), allowNull: false, defaultValue: 'account_manager' },
      client_id: { type: Sequelize.INTEGER, allowNull: true },
      timezone: { type: Sequelize.STRING(64), allowNull: false, defaultValue: 'Asia/Kolkata' },
      phone: { type: Sequelize.STRING(40), allowNull: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      last_login_at: { type: Sequelize.DATE, allowNull: true },
      token_version: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      refresh_token_hash: { type: Sequelize.STRING(255), allowNull: true },
      ...ts,
    });
    await queryInterface.addIndex('users', ['email'], { unique: true, name: 'users_email_idx' });
    await queryInterface.addIndex('users', ['role'], { name: 'users_role_idx' });
    await queryInterface.addIndex('users', ['client_id'], { name: 'users_client_id_idx' });

    // 2. clients
    await queryInterface.createTable('clients', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      company_name: { type: Sequelize.STRING(180), allowNull: false },
      country: { type: Sequelize.STRING(80), allowNull: false },
      country_code: { type: Sequelize.STRING(8), allowNull: false },
      timezone: { type: Sequelize.STRING(64), allowNull: false, defaultValue: 'UTC' },
      industry: { type: Sequelize.STRING(100), allowNull: true },
      tier: { type: Sequelize.ENUM('enterprise', 'growth', 'starter'), allowNull: false, defaultValue: 'growth' },
      status: { type: Sequelize.ENUM('active', 'onboarding', 'at_risk', 'churned', 'inactive'), allowNull: false, defaultValue: 'active' },
      email: { type: Sequelize.STRING(160), allowNull: true },
      phone: { type: Sequelize.STRING(40), allowNull: true },
      currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'USD' },
      mrr: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      health_score: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 75 },
      churn_risk_score: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 20 },
      owner_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      onboarding_date: { type: Sequelize.DATE, allowNull: true },
      last_interaction_at: { type: Sequelize.DATE, allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      ...ts,
    });
    await queryInterface.addIndex('clients', ['company_name'], { name: 'clients_company_name_idx' });
    await queryInterface.addIndex('clients', ['country_code'], { name: 'clients_country_code_idx' });
    await queryInterface.addIndex('clients', ['timezone'], { name: 'clients_timezone_idx' });
    await queryInterface.addIndex('clients', ['status'], { name: 'clients_status_idx' });
    await queryInterface.addIndex('clients', ['owner_id'], { name: 'clients_owner_idx' });
    await queryInterface.addIndex('clients', ['health_score'], { name: 'clients_health_idx' });

    // 3. contacts
    await queryInterface.createTable('contacts', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      name: { type: Sequelize.STRING(150), allowNull: false },
      email: { type: Sequelize.STRING(160), allowNull: false },
      phone: { type: Sequelize.STRING(40), allowNull: true },
      designation: { type: Sequelize.STRING(120), allowNull: true },
      timezone: { type: Sequelize.STRING(64), allowNull: true },
      is_primary: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      ...ts,
    });
    await queryInterface.addIndex('contacts', ['client_id'], { name: 'contacts_client_idx' });
    await queryInterface.addIndex('contacts', ['email'], { name: 'contacts_email_idx' });

    // 4. projects
    await queryInterface.createTable('projects', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      manager_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      name: { type: Sequelize.STRING(180), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      status: { type: Sequelize.ENUM('planning', 'active', 'on_hold', 'completed', 'cancelled'), allowNull: false, defaultValue: 'active' },
      priority: { type: Sequelize.ENUM('low', 'medium', 'high', 'urgent'), allowNull: false, defaultValue: 'medium' },
      budget: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      progress: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      start_date: { type: Sequelize.DATE, allowNull: true },
      due_date: { type: Sequelize.DATE, allowNull: true },
      ...ts,
    });
    await queryInterface.addIndex('projects', ['client_id'], { name: 'projects_client_idx' });
    await queryInterface.addIndex('projects', ['status'], { name: 'projects_status_idx' });

    // 5. milestones
    await queryInterface.createTable('milestones', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      project_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      status: { type: Sequelize.ENUM('pending', 'in_progress', 'completed', 'delayed'), allowNull: false, defaultValue: 'pending' },
      due_date: { type: Sequelize.DATE, allowNull: true },
      completed_at: { type: Sequelize.DATE, allowNull: true },
      weight: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 25 },
      ...ts,
    });
    await queryInterface.addIndex('milestones', ['project_id'], { name: 'milestones_project_idx' });
    await queryInterface.addIndex('milestones', ['status'], { name: 'milestones_status_idx' });

    // 6. interactions
    await queryInterface.createTable('interactions', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      contact_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'contacts', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      channel: { type: Sequelize.ENUM('email', 'call', 'meeting', 'slack', 'whatsapp', 'note'), allowNull: false, defaultValue: 'email' },
      subject: { type: Sequelize.STRING(220), allowNull: false },
      summary: { type: Sequelize.TEXT, allowNull: false },
      sentiment_score: { type: Sequelize.FLOAT, allowNull: false, defaultValue: 0 },
      sentiment_label: { type: Sequelize.ENUM('positive', 'neutral', 'negative'), allowNull: false, defaultValue: 'neutral' },
      occurred_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      ...ts,
    });
    await queryInterface.addIndex('interactions', ['client_id'], { name: 'interactions_client_idx' });
    await queryInterface.addIndex('interactions', ['occurred_at'], { name: 'interactions_occurred_idx' });

    // 7. meetings
    await queryInterface.createTable('meetings', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      organizer_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      agenda: { type: Sequelize.TEXT, allowNull: true },
      meeting_link: { type: Sequelize.STRING(400), allowNull: true },
      timezone: { type: Sequelize.STRING(64), allowNull: false, defaultValue: 'UTC' },
      start_time_utc: { type: Sequelize.DATE, allowNull: false },
      end_time_utc: { type: Sequelize.DATE, allowNull: false },
      status: { type: Sequelize.ENUM('scheduled', 'completed', 'cancelled', 'no_show'), allowNull: false, defaultValue: 'scheduled' },
      reminder_sent: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      ...ts,
    });
    await queryInterface.addIndex('meetings', ['client_id'], { name: 'meetings_client_idx' });
    await queryInterface.addIndex('meetings', ['start_time_utc'], { name: 'meetings_start_idx' });

    // 8. promises
    await queryInterface.createTable('promises', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      owner_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING(220), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: true },
      due_date_utc: { type: Sequelize.DATE, allowNull: false },
      status: { type: Sequelize.ENUM('open', 'fulfilled', 'overdue', 'cancelled'), allowNull: false, defaultValue: 'open' },
      fulfilled_at: { type: Sequelize.DATE, allowNull: true },
      ...ts,
    });
    await queryInterface.addIndex('promises', ['client_id'], { name: 'promises_client_idx' });
    await queryInterface.addIndex('promises', ['status'], { name: 'promises_status_idx' });

    // 9. invoices
    await queryInterface.createTable('invoices', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      invoice_number: { type: Sequelize.STRING(50), allowNull: false, unique: true },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      project_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'projects', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'USD' },
      amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      amount_paid: { type: Sequelize.DECIMAL(12, 2), allowNull: false, defaultValue: 0 },
      status: { type: Sequelize.ENUM('draft', 'sent', 'partial', 'paid', 'overdue', 'void'), allowNull: false, defaultValue: 'sent' },
      issue_date: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      due_date: { type: Sequelize.DATE, allowNull: false },
      paid_at: { type: Sequelize.DATE, allowNull: true },
      notes: { type: Sequelize.TEXT, allowNull: true },
      ...ts,
    });
    await queryInterface.addIndex('invoices', ['invoice_number'], { unique: true, name: 'invoices_number_idx' });
    await queryInterface.addIndex('invoices', ['client_id'], { name: 'invoices_client_idx' });
    await queryInterface.addIndex('invoices', ['status'], { name: 'invoices_status_idx' });

    // 10. issues
    await queryInterface.createTable('issues', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      issue_number: { type: Sequelize.STRING(40), allowNull: false, unique: true },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      assignee_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      title: { type: Sequelize.STRING(220), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: false },
      priority: { type: Sequelize.ENUM('low', 'medium', 'high', 'critical'), allowNull: false, defaultValue: 'medium' },
      status: { type: Sequelize.ENUM('open', 'in_progress', 'waiting_client', 'resolved', 'closed'), allowNull: false, defaultValue: 'open' },
      sla_due_at: { type: Sequelize.DATE, allowNull: false },
      sla_breached: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      resolved_at: { type: Sequelize.DATE, allowNull: true },
      ...ts,
    });
    await queryInterface.addIndex('issues', ['issue_number'], { unique: true, name: 'issues_number_idx' });
    await queryInterface.addIndex('issues', ['client_id'], { name: 'issues_client_idx' });
    await queryInterface.addIndex('issues', ['status'], { name: 'issues_status_idx' });

    // 11. issue_comments
    await queryInterface.createTable('issue_comments', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      issue_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'issues', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      author_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      body: { type: Sequelize.TEXT, allowNull: false },
      is_internal: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      ...ts,
    });
    await queryInterface.addIndex('issue_comments', ['issue_id'], { name: 'issue_comments_issue_idx' });

    // 12. alerts
    await queryInterface.createTable('alerts', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      rule_key: { type: Sequelize.STRING(64), allowNull: true },
      type: {
        type: Sequelize.ENUM('health_drop', 'churn_risk', 'sla_breach', 'invoice_overdue', 'promise_overdue', 'sentiment_drop', 'interaction_gap', 'milestone_delay'),
        allowNull: false,
      },
      severity: { type: Sequelize.ENUM('low', 'medium', 'high', 'critical'), allowNull: false, defaultValue: 'medium' },
      status: { type: Sequelize.ENUM('open', 'dismissed', 'resolved'), allowNull: false, defaultValue: 'open' },
      title: { type: Sequelize.STRING(220), allowNull: false },
      message: { type: Sequelize.TEXT, allowNull: false },
      is_resolved: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      dismissed_at: { type: Sequelize.DATE, allowNull: true },
      resolved_at: { type: Sequelize.DATE, allowNull: true },
      ...ts,
    });
    await queryInterface.addIndex('alerts', ['client_id'], { name: 'alerts_client_idx' });
    await queryInterface.addIndex('alerts', ['is_resolved'], { name: 'alerts_resolved_idx' });

    // 13. health_history
    await queryInterface.createTable('health_history', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      health_score: { type: Sequelize.INTEGER, allowNull: false },
      churn_risk_score: { type: Sequelize.INTEGER, allowNull: false },
      breakdown: { type: Sequelize.JSON, allowNull: true, defaultValue: {} },
      recorded_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      ...ts,
    });
    await queryInterface.addIndex('health_history', ['client_id'], { name: 'health_history_client_idx' });
    await queryInterface.addIndex('health_history', ['recorded_at'], { name: 'health_history_recorded_idx' });

    // 14. notifications
    await queryInterface.createTable('notifications', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      type: { type: Sequelize.STRING(60), allowNull: false, defaultValue: 'system' },
      title: { type: Sequelize.STRING(200), allowNull: false },
      message: { type: Sequelize.TEXT, allowNull: false },
      entity_type: { type: Sequelize.STRING(60), allowNull: true },
      entity_id: { type: Sequelize.INTEGER, allowNull: true },
      is_read: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      read_at: { type: Sequelize.DATE, allowNull: true },
      ...ts,
    });
    await queryInterface.addIndex('notifications', ['user_id'], { name: 'notifications_user_idx' });
    await queryInterface.addIndex('notifications', ['is_read'], { name: 'notifications_read_idx' });

    // 15. documents
    await queryInterface.createTable('documents', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      client_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'clients', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      uploaded_by_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      title: { type: Sequelize.STRING(200), allowNull: false },
      original_filename: { type: Sequelize.STRING(255), allowNull: false },
      stored_filename: { type: Sequelize.STRING(255), allowNull: false },
      mime_type: { type: Sequelize.STRING(150), allowNull: false },
      file_size: { type: Sequelize.INTEGER, allowNull: false },
      category: { type: Sequelize.ENUM('contract', 'proposal', 'invoice', 'report', 'deliverable', 'other'), allowNull: false, defaultValue: 'other' },
      is_public: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      ...ts,
    });
    await queryInterface.addIndex('documents', ['client_id'], { name: 'documents_client_idx' });

    // 16. settings
    await queryInterface.createTable('settings', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      key: { type: Sequelize.STRING(120), allowNull: false, unique: true },
      value: { type: Sequelize.TEXT, allowNull: false },
      description: { type: Sequelize.STRING(300), allowNull: true },
      ...ts,
    });
    await queryInterface.addIndex('settings', ['key'], { unique: true, name: 'settings_key_idx' });

    // 17. holidays
    await queryInterface.createTable('holidays', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      country_code: { type: Sequelize.STRING(8), allowNull: false },
      country_name: { type: Sequelize.STRING(80), allowNull: false },
      timezone: { type: Sequelize.STRING(64), allowNull: false, defaultValue: 'UTC' },
      name: { type: Sequelize.STRING(160), allowNull: false },
      holiday_date: { type: Sequelize.DATEONLY, allowNull: false },
      is_national: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      ...ts,
    });
    await queryInterface.addIndex('holidays', ['country_code'], { name: 'holidays_country_idx' });
    await queryInterface.addIndex('holidays', ['holiday_date'], { name: 'holidays_date_idx' });

    // 18. audit_log
    await queryInterface.createTable('audit_log', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true, allowNull: false },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      action: { type: Sequelize.STRING(100), allowNull: false },
      entity_type: { type: Sequelize.STRING(60), allowNull: false },
      entity_id: { type: Sequelize.INTEGER, allowNull: true },
      details: { type: Sequelize.JSON, allowNull: true, defaultValue: {} },
      ip_address: { type: Sequelize.STRING(64), allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    });
    await queryInterface.addIndex('audit_log', ['user_id'], { name: 'audit_log_user_idx' });
    await queryInterface.addIndex('audit_log', ['entity_type', 'entity_id'], { name: 'audit_log_entity_idx' });
    await queryInterface.addIndex('audit_log', ['created_at'], { name: 'audit_log_created_idx' });
  },

  async down(queryInterface) {
    const tables = [
      'audit_log',
      'holidays',
      'settings',
      'documents',
      'notifications',
      'health_history',
      'alerts',
      'issue_comments',
      'issues',
      'invoices',
      'promises',
      'meetings',
      'interactions',
      'milestones',
      'projects',
      'contacts',
      'clients',
      'users',
    ];
    for (const t of tables) {
      await queryInterface.dropTable(t);
    }
  },
};

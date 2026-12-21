process.env.NODE_ENV = 'test';
process.env.CRON_ENABLED = 'false';

const { sequelize } = require('../src/models');

afterAll(async () => {
  await sequelize.close();
});


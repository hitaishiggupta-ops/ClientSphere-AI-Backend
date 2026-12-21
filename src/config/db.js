const fs = require('fs');
const path = require('path');
const { Sequelize } = require('sequelize');
const env = require('./env');

const buildDialectConfig = (targetEnv = env.nodeEnv) => {
  const isTest = targetEnv === 'test';
  const dialect = isTest ? 'sqlite' : env.db.dialect;

  if (dialect === 'mysql') {
    return {
      dialect: 'mysql',
      host: env.db.host,
      port: env.db.port,
      database: env.db.name,
      username: env.db.user,
      password: env.db.password,
      logging: env.db.logging ? console.log : false,
      timezone: '+00:00',
      dialectOptions: {
        dateStrings: false,
        typeCast: true,
      },
      pool: {
        max: 10,
        min: 0,
        acquire: 30000,
        idle: 10000,
      },
      define: {
        timestamps: true,
        underscored: true,
      },
    };
  }

  const storage = isTest ? ':memory:' : env.db.storage;
  if (!isTest) {
    const dir = path.dirname(storage);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  return {
    dialect: 'sqlite',
    storage,
    logging: env.db.logging ? console.log : false,
    define: {
      timestamps: true,
      underscored: true,
    },
  };
};

const development = buildDialectConfig('development');
const test = buildDialectConfig('test');
const production = buildDialectConfig('production');

const activeConfig = buildDialectConfig(env.nodeEnv);
const sequelize = new Sequelize(activeConfig);

module.exports = {
  development,
  test,
  production,
  sequelize,
  buildDialectConfig,
};

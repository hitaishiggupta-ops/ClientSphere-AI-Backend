const { Setting } = require('../models');

const DEFAULT_SETTINGS = {
  'sla.critical.hours': '4',
  'sla.high.hours': '24',
  'sla.medium.hours': '48',
  'sla.low.hours': '72',
  'health.at_risk.threshold': '50',
  'health.healthy.threshold': '75',
  'alerts.dismiss_cooldown_days': '7',
};

async function getSetting(key, fallback = null) {
  const row = await Setting.findOne({ where: { key } });
  if (row) return row.value;
  if (Object.prototype.hasOwnProperty.call(DEFAULT_SETTINGS, key)) {
    return DEFAULT_SETTINGS[key];
  }
  return fallback;
}

async function setSetting(key, value, description = null) {
  const strVal = String(value);
  const existing = await Setting.findOne({ where: { key } });
  if (existing) {
    const oldVal = existing.value;
    await existing.update({ value: strVal, ...(description ? { description } : {}) });
    return { setting: existing, oldValue: oldVal, newValue: strVal };
  }
  const created = await Setting.create({ key, value: strVal, description });
  return { setting: created, oldValue: null, newValue: strVal };
}

async function getAllSettings() {
  const rows = await Setting.findAll({ order: [['key', 'ASC']] });
  const merged = { ...DEFAULT_SETTINGS };
  rows.forEach((r) => {
    merged[r.key] = r.value;
  });
  return { settings: merged, records: rows };
}

module.exports = {
  DEFAULT_SETTINGS,
  getSetting,
  setSetting,
  getAllSettings,
};

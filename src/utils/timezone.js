const { DateTime } = require('luxon');

/**
 * Validate whether a string is a valid IANA timezone identifier (e.g., 'Asia/Kolkata', 'America/New_York').
 */
function isValidTimezone(tz) {
  if (!tz || typeof tz !== 'string') return false;
  return DateTime.now().setZone(tz).isValid;
}

/**
 * Convert a UTC Date/ISO string into a formatted object in the target IANA timezone.
 */
function toClientTimezone(utcDate, timezone = 'UTC') {
  const zone = isValidTimezone(timezone) ? timezone : 'UTC';
  const dt = DateTime.fromJSDate(new Date(utcDate), { zone: 'utc' }).setZone(zone);
  return {
    iso: dt.toISO(),
    formatted: dt.toFormat('yyyy-LL-dd HH:mm:ss ZZZZ'),
    date: dt.toISODate(),
    time: dt.toFormat('HH:mm'),
    timezone: zone,
    offsetMinutes: dt.offset,
  };
}

/**
 * Convert a local date/ISO string in an IANA timezone to a UTC JS Date.
 */
function toUtc(localIsoOrDate, timezone = 'UTC') {
  const zone = isValidTimezone(timezone) ? timezone : 'UTC';
  const dt =
    localIsoOrDate instanceof Date
      ? DateTime.fromJSDate(localIsoOrDate, { zone })
      : DateTime.fromISO(String(localIsoOrDate), { zone });

  if (!dt.isValid) {
    throw new Error(`Invalid datetime or timezone: ${localIsoOrDate} (${timezone})`);
  }
  return dt.toUTC().toJSDate();
}

/**
 * Check if a UTC date falls within business hours (default 09:00-18:00 Mon-Fri) in the target IANA timezone.
 */
function isWithinBusinessHours(utcDate = new Date(), timezone = 'UTC', startHour = 9, endHour = 18) {
  const zone = isValidTimezone(timezone) ? timezone : 'UTC';
  const dt = DateTime.fromJSDate(new Date(utcDate), { zone: 'utc' }).setZone(zone);
  const isWeekday = dt.weekday >= 1 && dt.weekday <= 5;
  return isWeekday && dt.hour >= startHour && dt.hour < endHour;
}

/**
 * Get current UTC offset string (e.g., '+05:30') for an IANA timezone.
 */
function getTimezoneOffset(timezone = 'UTC') {
  const zone = isValidTimezone(timezone) ? timezone : 'UTC';
  return DateTime.now().setZone(zone).toFormat('ZZ');
}

module.exports = {
  isValidTimezone,
  toClientTimezone,
  toUtc,
  isWithinBusinessHours,
  getTimezoneOffset,
};
